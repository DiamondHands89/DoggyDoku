// One attempt at a board: dogs and blank marks, lives, mistakes and the four
// power-ups (Fetch: place a dog, Sniff: a hint, Dig: free blank squares,
// Rewind: take back the last mistake). Pure logic, no DOM, unit-tested.

import { BLANK, DOG, UNKNOWN, claimedBy, findClash, geometry, nextStep, applyStep } from './solver.js';

export const EMPTY = 0;
export const MARK = 1; // the player's "no dog here" blank
export const PUP = 2; //  a dog

export const START_LIVES = 3;

export class Game {
  constructor(puzzle, { lives = START_LIVES } = {}) {
    this.puzzle = puzzle;
    this.n = puzzle.n;
    this.regions = puzzle.regions;
    this.geo = geometry(this.n, this.regions);
    this.answer = new Set(puzzle.solution.map((c, r) => r * this.n + c));
    this.cells = new Uint8Array(this.n * this.n);
    this.lives = lives;
    this.mistakes = 0;
    this.history = []; // undoable moves: { cell, before, after }
    this.wrong = []; //   mistakes that can be rewound: { cell, before }
    this.used = { dogs: 0, hints: 0, blanks: 0, rewinds: 0 };
  }

  get dogCount() {
    let k = 0;
    for (const v of this.cells) if (v === PUP) k++;
    return k;
  }

  get solved() {
    return this.dogCount === this.n;
  }

  get over() {
    return this.lives <= 0;
  }

  dogs() {
    const out = [];
    this.cells.forEach((v, c) => { if (v === PUP) out.push(c); });
    return out;
  }

  isAnswer(cell) {
    return this.answer.has(cell);
  }

  /** Tap: empty → blank → dog → empty. Returns what happened (see place()). */
  tap(cell) {
    if (this.over || this.solved) return { type: 'none' };
    const v = this.cells[cell];
    if (v === EMPTY) return this.mark(cell, MARK);
    if (v === MARK) return this.placeDog(cell);
    return this.mark(cell, EMPTY);
  }

  /** Set a blank / clear a square (dragging paints blanks). Never costs a life. */
  mark(cell, to) {
    const before = this.cells[cell];
    if (before === to || this.solved || this.over) return { type: 'none' };
    this.cells[cell] = to;
    this.history.push({ cell, before, after: to });
    return { type: to === MARK ? 'mark' : 'clear', cell };
  }

  /**
   * Put a dog down. Right: it stays. Wrong: a life is lost, the square is
   * marked blank, and the clash with a dog already down (if any) is reported.
   */
  placeDog(cell, { free = false } = {}) {
    if (this.over || this.solved || this.cells[cell] === PUP) return { type: 'none' };
    const before = this.cells[cell];
    if (this.answer.has(cell)) {
      this.cells[cell] = PUP;
      if (!free) this.history.push({ cell, before, after: PUP });
      return { type: 'dog', cell, solved: this.solved };
    }
    this.lives--;
    this.mistakes++;
    this.cells[cell] = MARK;
    this.wrong.push({ cell, before });
    const clash = findClash(this.geo, [...this.dogs(), cell]);
    return { type: 'mistake', cell, clash, over: this.over };
  }

  /** Undo the last ordinary move (mistakes need a Rewind). */
  undo() {
    const m = this.history.pop();
    if (!m) return null;
    if (m.batch) { // auto-blanks undo together
      for (const b of m.batch) this.cells[b.cell] = b.before;
      return m;
    }
    this.cells[m.cell] = m.before;
    return m;
  }

  get canRewind() {
    return this.wrong.length > 0 && this.lives < START_LIVES;
  }

  /** Rewind: take back the last mistake and get the life back. */
  rewind() {
    const m = this.wrong.pop();
    if (!m) return null;
    this.lives = Math.min(START_LIVES, this.lives + 1);
    this.mistakes = Math.max(0, this.mistakes - 1);
    if (this.cells[m.cell] === MARK) this.cells[m.cell] = m.before;
    this.used.rewinds++;
    return m.cell;
  }

  /**
   * The solver's view of the board, built only from what is true: the player's
   * dogs (always right) and the blanks that really hold no dog.
   */
  truthState() {
    const s = new Uint8Array(this.n * this.n);
    this.cells.forEach((v, c) => {
      if (v === PUP) s[c] = DOG;
      else if (v === MARK && !this.answer.has(c)) s[c] = BLANK;
    });
    return s;
  }

  /** A blank the player put where a dog belongs, if any. */
  wrongBlank() {
    for (let c = 0; c < this.cells.length; c++) if (this.cells[c] === MARK && this.answer.has(c)) return c;
    return -1;
  }

  /**
   * Sniff (hint): the next logical step, for the game to explain. Points out a
   * wrongly blanked dog square first, since no logic works around that.
   */
  hint() {
    const wrong = this.wrongBlank();
    if (wrong >= 0) return { tech: 'wrong-blank', cell: wrong, blanks: [] };
    const state = this.truthState();
    for (let guard = 0; guard < 400; guard++) {
      const step = nextStep(this.geo, state);
      if (!step || step.tech < 0) break;
      // Skip steps whose blanks the player already has (they're not news).
      const news = step.blanks.filter((c) => this.cells[c] === EMPTY);
      if (step.place != null || news.length) return { ...step, blanks: news };
      applyStep(state, step);
    }
    // The solver is never stuck on our boards, but fall back to a free dog.
    const cell = this.nextAnswer();
    return cell < 0 ? null : { tech: 'reveal', place: cell, blanks: [] };
  }

  /** Apply a hint the player accepted ("Do it"). */
  applyHint(step) {
    if (!step) return [];
    if (step.tech === 'wrong-blank') { this.mark(step.cell, EMPTY); return [step.cell]; }
    const changed = [];
    for (const c of step.blanks) if (this.cells[c] === EMPTY) { this.mark(c, MARK); changed.push(c); }
    if (step.place != null) { this.placeDog(step.place); changed.push(step.place); }
    return changed;
  }

  /** The square the logic solver would fill next (or any missing dog). */
  nextAnswer() {
    const state = this.truthState();
    for (let guard = 0; guard < 400; guard++) {
      const step = nextStep(this.geo, state);
      if (!step || step.tech < 0) break;
      if (step.place != null && this.cells[step.place] !== PUP) return step.place;
      applyStep(state, step);
    }
    for (const c of this.answer) if (this.cells[c] !== PUP) return c;
    return -1;
  }

  /** Fetch: a dog lands on a right square. */
  freeDog() {
    const cell = this.nextAnswer();
    if (cell < 0) return null;
    if (this.cells[cell] === MARK) this.cells[cell] = EMPTY; // a wrong blank under it
    this.placeDog(cell, { free: true });
    this.used.dogs++;
    return cell;
  }

  /**
   * Dig: blank every square the dogs already rule out, plus at least `extra`
   * more that logic can rule out. Returns the squares marked.
   */
  freeBlanks(extra = Math.max(4, this.n)) {
    const marked = [];
    const put = (c) => {
      if (this.cells[c] === EMPTY && !this.answer.has(c)) { this.cells[c] = MARK; marked.push(c); }
    };
    for (const d of this.dogs()) for (const c of claimedBy(this.geo, d)) put(c);
    const state = this.truthState();
    for (const c of marked) state[c] = BLANK;
    let more = 0;
    for (let guard = 0; guard < 400 && more < extra; guard++) {
      const step = nextStep(this.geo, state);
      if (!step || step.tech < 0) break;
      for (const c of step.blanks) {
        if (this.cells[c] === EMPTY) { put(c); more++; }
      }
      applyStep(state, step);
      if (state.every((v) => v !== UNKNOWN)) break;
    }
    if (marked.length) this.used.blanks++;
    return marked;
  }

  /** Auto-blank (a setting): after a dog lands, blank the squares it claims. */
  claimAround(cell) {
    const out = [];
    for (const c of claimedBy(this.geo, cell)) if (this.cells[c] === EMPTY) { this.cells[c] = MARK; out.push(c); }
    if (out.length) this.history.push({ batch: out.map((c) => ({ cell: c, before: EMPTY, after: MARK })) });
    return out;
  }
}

