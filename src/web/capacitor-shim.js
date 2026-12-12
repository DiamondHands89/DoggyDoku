// Stand-ins for the Capacitor plugins, used only when the game is opened
// straight from the source files (GitHub Pages serving the repo as-is, with
// no build step). index.html points every '@capacitor/…' import here with an
// import map. Vite builds (npm run build / the native apps) ignore the map
// and bundle the real plugins from node_modules.
//
// On the web the game never calls the native-only parts: ads run in
// simulated mode, purchases are simulated and saves use localStorage.

const noop = async () => {};
const handle = { remove: noop };

export const Capacitor = {
  isNativePlatform: () => false,
  getPlatform: () => 'web',
};

export const Preferences = { get: async () => ({ value: null }), set: noop, remove: noop };

export const ImpactStyle = { Heavy: 'HEAVY', Medium: 'MEDIUM', Light: 'LIGHT' };
export const NotificationType = { Success: 'SUCCESS', Warning: 'WARNING', Error: 'ERROR' };
export const Haptics = { impact: noop, notification: noop, vibrate: noop };

export const App = { addListener: async () => handle, minimizeApp: noop, exitApp: noop };
export const Style = { Dark: 'DARK', Light: 'LIGHT', Default: 'DEFAULT' };
export const StatusBar = { setStyle: noop, setOverlaysWebView: noop, setBackgroundColor: noop };
export const SplashScreen = { hide: noop, show: noop };

export const BannerAdPosition = { BOTTOM_CENTER: 'BOTTOM_CENTER', TOP_CENTER: 'TOP_CENTER' };
export const BannerAdSize = { ADAPTIVE_BANNER: 'ADAPTIVE_BANNER', BANNER: 'BANNER' };
export const BannerAdPluginEvents = { SizeChanged: 'bannerAdSizeChanged' };
export const RewardAdPluginEvents = { Rewarded: 'onRewardedVideoAdReward', Dismissed: 'onRewardedVideoAdDismissed', FailedToShow: 'onRewardedVideoAdFailedToShow', FailedToLoad: 'onRewardedVideoAdFailedToLoad' };
export const InterstitialAdPluginEvents = { Dismissed: 'interstitialAdDismissed', FailedToLoad: 'interstitialAdFailedToLoad' };
export const AdmobConsentStatus = { REQUIRED: 'REQUIRED', NOT_REQUIRED: 'NOT_REQUIRED', OBTAINED: 'OBTAINED', UNKNOWN: 'UNKNOWN' };
export const AdMob = new Proxy({}, { get: (_, k) => (k === 'addListener' ? async () => handle : noop) });
