# VibeScan PDF Studio

Build an ultra-modern, colorful, world-class Android mobile app & Capacitor hybrid project named "VibeScan AI: Pro PDF Scanner" (Package ID: com.vibecore.vibescanpro) for VibeCore Studio.



1. GLOBAL MULTILINGUAL SUPPORT (6 WORLD LANGUAGES + AUTO RTL/LTR):

- Build a seamless, instant language switcher (accessible from the Home top bar & Settings) supporting 6 major global languages with full UI translation and automatic layout direction:

  1. Arabic (العربية - Full RTL)

  2. English (Global Default - LTR)

  3. Hindi (हिन्दी - LTR)

  4. Urdu (اردو - Full RTL)

  5. French (Français - LTR)

  6. Spanish (Español - LTR)

- Auto-detect the device's system language on first launch, while allowing 1-tap switching anytime.



2. VISUAL IDENTITY & VIBRANT COLORFUL UI:

- Design a stunning, vibrant, colorful modern UI (NOT plain white or boring). Use rich Emerald Green (#10B981) & Mint gradients paired with colorful interactive tool cards (Royal Blue for Scan, Purple for AI OCR, Sunset Orange for Merge/Split, Teal for E-Signature, Gold for Pro VIP).

- Support instant Dark Mode & Vibrant Light Mode toggle.

- Generate a custom high-resolution App Icon asset (512x512) featuring an Emerald Green glowing document scanner lens with golden laser scan beam on a sleek dark-emerald background.



3. COMPLETE ALL-IN-ONE SCANNER & PDF TOOLKIT (NO WATERMARK):

- Smart Document Camera Scanner: Auto-edge detection, perspective crop, multi-page batch scanning, and professional filters (Magic Color, Crisp B&W, Grayscale, Shadow Remover). Exports clean PDFs with ZERO watermarks even on the free tier!

- AI OCR Text Extractor: Extract editable text from any scanned image or PDF (supports Arabic, English, Hindi, Urdu, French, Spanish) with 1-tap copy, translate, or export to TXT/DOCX.

- Digital E-Signature & Stamp: Smooth touch-pad to draw, save, resize, and place handwritten signatures or custom date/approved stamps anywhere on PDF pages.

- Full PDF Power Tools: Merge multiple PDFs, Split/Extract pages, Compress PDF size (Low/Medium/High quality), Image-to-PDF converter, and Password-Protect/Unlock PDFs.

- Smart ID Card & Passport Mode: Dedicated dual-side ID/Passport template that places front and back neatly onto a single A4 PDF page.

- QR & Barcode Studio: Instant QR scanner + custom colorful QR code generator (Wi-Fi, URL, WhatsApp, vCard).

- Local Document Vault: Fast search, custom color-coded folders, favorites, and instant share via WhatsApp/Email using Android SAF (Scoped Storage).



4. MONETIZATION (ADMOB + $1.99 LIFETIME PRO SUBSCRIPTION):

- Integrate Google AdMob SDK cleanly with policy-compliant placements:

  * Adaptive Banner Ad at the bottom of the Home Vault screen.

  * Interstitial Ad shown naturally AFTER saving/exporting a PDF (with frequency cap so it never annoys users).

  * Rewarded Video Ad option to unlock batch OCR or ultra-compression for free users.

- Integrate Google Play Billing Library v8.0.0 (`com.android.billingclient:billing:8.0.0`):

  * Create a sleek, high-converting "VibeScan Pro Lifetime VIP" screen offering a one-time Lifetime unlock for **$1.99** (Product ID: `vibescan_pro_lifetime`).

  * Pro benefits: 100% Ad-Free experience, Unlimited AI OCR, Cloud Backup Ready, Unlimited E-Signatures, and VIP Gold Badge. Include a working "Restore Purchases" button.



5. ANDROID PRODUCTION & GOOGLE PLAY READY CONFIGURATION:

- Configure Capacitor / Android Gradle (`build.gradle`) to strictly meet Google Play 2026 requirements:

  * `compileSdk 36`, `targetSdk 36`, `minSdk 24`.

  * Proper AndroidManifest permissions (`CAMERA`, `READ_MEDIA_IMAGES` with Android 14+ Photo Picker / SAF support so no broad storage permission rejection occurs).

  * Include an in-app Privacy Policy viewer & clear onboarding flow.

- Ensure zero TypeScript/build errors so the project is immediately ready to sync with GitHub and compile into a signed `.aab` bundle.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/41b9de8b-5b9c-422f-bd04-39390042eb6e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
