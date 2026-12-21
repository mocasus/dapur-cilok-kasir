# Design: Kasir Dapur Cilok Android APK (Capacitor + Native Bluetooth SPP)

## Intent & Why
Huawei Tab (HarmonyOS / Android without Google Play) cannot easily install Google Chrome, and Huawei Browser blocks Web Bluetooth and often blocks custom `rawbt:` schemes. Wrapping the existing Vite + React + Supabase POS app into a native Android `.apk` lets the warung install a single standalone app and print 1-tap straight to cheap Bluetooth Classic (SPP) thermal printers (58mm/76mm/80mm) with the dithered Dapur Cilok logo and WiFi QR.

## Goals
- Single standalone Android `.apk` (`Kasir Dapur Cilok`) built from the existing Vite + React `dist/` bundle.
- Native Bluetooth Classic (SPP RFCOMM) printing via a lightweight in-repo Capacitor Java plugin (`ThermalPrinterPlugin.java`), supporting Android 8–14 / HarmonyOS 2–4 runtime permissions.
- Reuse the exact existing ESC/POS byte generator (`buildEscposPayloadAsync`) for customer receipts (with dithered logo + QR), kitchen tickets, and both.
- Remember the last selected paired printer in `localStorage` for 1-tap printing.
- Automated APK build via GitHub Actions (`.github/workflows/build-android.yml`) so the user can download `KasirDapurCilok.apk` directly on their Huawei Tab without installing Android Studio.

## Non-Goals
- HarmonyOS NEXT (pure non-Android OS) support — Android APKs only run on Android / HarmonyOS 2–4.
- Play Store submission or Google Mobile Services (GMS) dependency.
- Removing web/PWA support — desktop, iPhone, and web users keep all existing print modes.

## Approaches Considered
1. **Microsoft Edge / Aurora Store** — fast if Edge is available in AppGallery, still limited to BLE Web Bluetooth (fails on Bluetooth Classic SPP printers).
2. **Thermal PNG export + AppGallery printer app** — already shipped; works everywhere, requires extra share-sheet taps.
3. **Capacitor Android APK + custom native Bluetooth SPP plugin (Selected)** — zero browser/Google Play dependency, works with cheap Bluetooth Classic thermal printers in 1 tap, shares Supabase live sync with web & iPhone.

## Implementation Plan (High Level)
1. Install `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, configure `capacitor.config.json` (`id.dapurcilok.kasir`, `webDir: dist`, `androidScheme: https`).
2. Run `npx cap add android` and configure app icon/name from existing assets.
3. Add `ThermalPrinterPlugin.java` + register in `MainActivity.java` + declare Bluetooth permissions in `AndroidManifest.xml` (no GMS needed).
4. Add native bridge in `src/utils/nativePrint.js` and surface **`Printer Bluetooth (App)`** + paired-printer selector at the top of `PrintModal.jsx` when running inside Capacitor.
5. Add `.github/workflows/build-android.yml` to build `KasirDapurCilok.apk` and upload artifact + release `latest`.
6. Verify `npm run build` + `npx cap sync android`, commit & push, wait/verify GitHub Actions APK build succeeds, and share exact install steps for Huawei Tab.
