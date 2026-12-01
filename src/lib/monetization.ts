// Ads (AdMob) + Google Play Billing v8 bridge.
// Native: @capacitor-community/admob and the custom VibeBilling plugin (android-config/).
// Web preview: ads are skipped and purchases run in a local test mode.
import { Capacitor, registerPlugin } from "@capacitor/core";

export const PRODUCT_ID = "vibescan_pro_lifetime";
// Google test ad unit IDs — replace with your AdMob IDs before release.
const AD_UNITS = {
  banner: "ca-app-pub-3940256099942544/9214589741",
  interstitial: "ca-app-pub-3940256099942544/1033173712",
  rewarded: "ca-app-pub-3940256099942544/5224354917",
};

type BillingPlugin = {
  getProduct(o: { productId: string }): Promise<{ price: string }>;
  purchase(o: { productId: string }): Promise<{ owned: boolean }>;
  restore(o: { productId: string }): Promise<{ owned: boolean }>;
};
const VibeBilling = registerPlugin<BillingPlugin>("VibeBilling");

const native = () => Capacitor.isNativePlatform();
const PRO_KEY = "vs_pro";
export const isProCached = () => typeof localStorage !== "undefined" && localStorage.getItem(PRO_KEY) === "1";
const setProCached = (v: boolean) => localStorage.setItem(PRO_KEY, v ? "1" : "0");

let proListener: ((p: boolean) => void) | null = null;

export async function initMonetization(onPro: (p: boolean) => void) {
  proListener = onPro;
  if (!native()) return;
  try {
    const { AdMob } = await import("@capacitor-community/admob");
    await AdMob.initialize({ initializeForTesting: false });
    const r = await VibeBilling.restore({ productId: PRODUCT_ID });
    setProCached(r.owned); onPro(r.owned);
  } catch (e) { console.warn("monetization init", e); }
}

export async function getPrice(): Promise<string> {
  if (!native()) return "$1.99";
  try { return (await VibeBilling.getProduct({ productId: PRODUCT_ID })).price; } catch { return "$1.99"; }
}

export async function buyPro(): Promise<{ owned: boolean; testMode: boolean }> {
  if (!native()) { setProCached(true); proListener?.(true); return { owned: true, testMode: true }; }
  const r = await VibeBilling.purchase({ productId: PRODUCT_ID });
  setProCached(r.owned); proListener?.(r.owned);
  if (r.owned) await hideBanner();
  return { owned: r.owned, testMode: false };
}

export async function restorePro(): Promise<boolean> {
  if (!native()) { const o = isProCached(); return o; }
  const r = await VibeBilling.restore({ productId: PRODUCT_ID });
  setProCached(r.owned); proListener?.(r.owned);
  return r.owned;
}

export async function showBanner() {
  if (!native() || isProCached()) return;
  try {
    const { AdMob, BannerAdSize, BannerAdPosition } = await import("@capacitor-community/admob");
    await AdMob.showBanner({ adId: AD_UNITS.banner, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: 64 });
  } catch (e) { console.warn(e); }
}
export async function hideBanner() {
  if (!native()) return;
  try { const { AdMob } = await import("@capacitor-community/admob"); await AdMob.removeBanner(); } catch { /* none shown */ }
}

// Frequency cap: at most one interstitial every 3 exports and 3 minutes.
export function shouldShowInterstitial(count: number, lastShown: number, now: number) {
  return count > 0 && count % 3 === 0 && now - lastShown >= 180_000;
}
export async function afterExport() {
  if (isProCached()) return;
  const count = Number(localStorage.getItem("vs_exports") ?? "0") + 1;
  localStorage.setItem("vs_exports", String(count));
  const last = Number(localStorage.getItem("vs_last_inter") ?? "0");
  if (!native() || !shouldShowInterstitial(count, last, Date.now())) return;
  try {
    const { AdMob } = await import("@capacitor-community/admob");
    await AdMob.prepareInterstitial({ adId: AD_UNITS.interstitial });
    await AdMob.showInterstitial();
    localStorage.setItem("vs_last_inter", String(Date.now()));
  } catch (e) { console.warn(e); }
}

export async function showRewarded(): Promise<boolean> {
  if (!native()) return true; // web preview: unlock directly
  try {
    const { AdMob } = await import("@capacitor-community/admob");
    await AdMob.prepareRewardVideoAd({ adId: AD_UNITS.rewarded });
    const r = await AdMob.showRewardVideoAd();
    return !!r && r.amount > 0;
  } catch { return false; }
}
