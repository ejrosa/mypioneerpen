# PioneerPen

PioneerPen helps JW publishers draft ministry letters. The website is a Vite + React PWA on Vercel (`https://mypioneerpen.vercel.app`). The iOS and Android apps are the same React code inside a [Capacitor](https://capacitorjs.com/) shell. Letter generation still goes through the Vercel functions, so the Anthropic API key never ships in the app.

Capacitor is the native path on purpose. The UI is one large React screen, and an Expo rewrite would throw that away. An Expo token is not required for these projects. The shell bundles the Vite build locally. It does not load the website in a web view. Only `/api/*` calls use the production URL, because a relative `/api` path has no server inside the app.

## Website on Vercel

The `/api` folder has to stay at the project root. Vercel serves `api/generate-letter.js`, `api/current-topics.js`, and the Premium unlock functions (`api/premium-issue.js`, `api/premium-redeem.js`, `api/premium-status.js`).

1. Import this repo in Vercel, or deploy the folder with the Vercel CLI (`npx vercel`).
2. In the project settings, add `ANTHROPIC_API_KEY` for Production, Preview, and Development.
3. Redeploy so the key and the current model id are picked up.

The model id lives in one place: `api/_lib/model.js` (`claude-sonnet-5-5`). Do not hardcode a model name in a handler. `claude-sonnet-4-5` was retired on November 30, 2026.

Generation returns “Something went wrong” when the key is missing or the project was not redeployed after the key was saved. A 404 on `/api/generate-letter` means the `api` folder is not at the repo root.

The privacy policy is `public/privacy.html`. After deploy it is available at `https://mypioneerpen.vercel.app/privacy.html`. App Store Connect needs that URL.

## As You Go Premium

Non-Premium users get 3 free letters on the device or browser. Write the drafts, Refresh all three, and refresh one draft each count as one letter. Editing, printing, and sharing a PDF do not. A paid As You Go Premium subscription is unlimited. There is no purchase inside PioneerPen.

The website unlocks from `/?unlock=<signed token>` or from a backup code. `POST /api/premium-issue` accepts only a verifiable store proof: an Apple signed transaction, an Apple transaction id, or a Google Play purchase token. The As You Go app does not send `PIONEERPEN_ISSUE_SECRET`. The 90-day on-device trial has no store receipt, so it cannot mint a website unlock or backup code. A backup code expires 30 minutes after issue, works on the first browser that redeems it, and cannot be reused on a different browser. The unlocked session lasts until the Premium end date already granted. A new browser needs a fresh code, and the server re-checks the store proof before issuing it. Wrong redeem attempts are limited to 5 per IP per 15 minutes.

Trial users:
- iPhone PioneerPen: unlimited letters while As You Go has written an active App Group flag, including the trial.
- Android PioneerPen: the App Group does not exist. Until As You Go publishes a signature-protected provider, the native app cannot see the trial. A trial user can still use the 3 free letters. A paid Play subscription can unlock the website or a backup code.
- Website: trial users without a store receipt stay on the 3 free letters. A store introductory trial, if Apple or Google reports it as the yearly product, is treated as a normal subscription.

Names of the environment variables are in `.env.example`. Production fails closed when signing secrets are missing. Backup codes also need a Redis REST store in production so one code cannot unlock unlimited browsers.

iOS reads App Group `group.com.ejrosa.asyougo`. Add App ID `com.ejrosamedia.pioneerpen` to that group in the Apple Developer portal.

Android looks for a signature-protected content provider from As You Go. That provider is not in As You Go yet. Until it is, Android Premium users are not recognized from the other app. Paid subscribers can still enter a backup code. Do not ship an Android build that caps paid Premium users without that path.

## Run on your iPhone

You need Node 22, Xcode 27.2, and a cable to the iPhone 17 Pro Max. These projects use Capacitor 8, which supports Node 22. Capacitor 9’s CLI requires Node 24, so stay on the versions pinned in `package.json` unless you upgrade Node first.

The iOS project uses Swift Package Manager. You do not install CocoaPods.

```bash
cd pioneerpen
npm install
npm run build
npx cap sync
npx cap open ios
```

`npm run ios` does the build, sync, and open in one step.

In Xcode:

1. In the project navigator, select the **App** project, then the **App** target.
2. Open **Signing & Capabilities**.
3. Check **Automatically manage signing**.
4. Choose your Apple Developer team. The bundle id is `com.ejrosamedia.pioneerpen`. Automatic signing registers it on your team. If the id is already taken, change it here and keep the same id in `capacitor.config.json` (`appId`) and in Play Console later.
5. Plug in the iPhone and tap **Trust** on the phone.
6. If the phone asks, turn on **Developer Mode** (Settings → Privacy & Security → Developer Mode) and restart.
7. In the Xcode toolbar, set the run destination to the iPhone 17 Pro Max, not a simulator.
8. Press **Run** (the play button).

The first install uses a development certificate. If the phone says the developer is untrusted, open Settings → General → VPN & Device Management, trust the certificate, and launch PioneerPen again.

A paid Apple Developer Program membership (EJ Rosa Media, LLC) is required before you can upload to App Store Connect. Xcode can install a development build on your own phone with a free Apple ID, but store distribution cannot.

## Run on Android

Install [Android Studio](https://developer.android.com/studio) (a current stable release with Android SDK 36). Then, in this folder:

```bash
npm install
npm run build
npx cap sync
npx cap open android
```

`npm run android` does the build, sync, and open in one step.

In Android Studio, wait for Gradle to finish, then press **Run**. Pick an emulator or a phone with USB debugging on. The application id is `com.ejrosamedia.pioneerpen`.

Play Console listing, a release keystore, and screenshots are still manual. Do not commit a keystore. Android Studio’s **Build → Generate Signed App Bundle** creates the `.aab` Play expects.

## After you change the React code

The native projects do not watch the Vite source. Ship a UI change into the shells with:

```bash
npm run build
npx cap sync
```

Then run again from Xcode or Android Studio. `server.url` in `capacitor.config.json` must stay unset. Setting it would turn the app into a remote website wrapper.

## What the native shell changes

- Letter and topic requests go to `https://mypioneerpen.vercel.app`. Reviews, the changelog, and the privacy page are bundled with the app.
- The serverless functions allow the native origins `capacitor://localhost`, `https://localhost`, and `http://localhost`. Letter generation reflects only that list, so other websites cannot spend the API key. The public topics response uses `Access-Control-Allow-Origin: *` so Vercel’s cache stays usable. It contains no user text.
- **Print letter** on the website is unchanged, including Save as PDF in the print dialog. In the app the buttons are **Share letter** and **Share envelope**. They build a PDF on the device and open the system share sheet (Save to Files, AirPrint, Mail, Messages).
- Tab changes, the splash **Begin** button, a finished draft, and the ministry timer use haptic feedback.
- The status bar uses dark text over the parchment background. Safe areas cover the notch and the home indicator, including Android’s edge-to-edge insets.
- The Add to Home Screen hint is hidden inside the app.
- Android’s system back button leaves a side tab, closes drafts, or steps back through the wizard before it exits.

Icons and splash screens are generated from `assets/icon.svg` (the PWA pen on a square parchment field, without a pre-rounded corner, because iOS masks the icon). Regenerate them, after `npm run build` and `npx cap sync` at least once, with:

```bash
npx @capacitor/assets generate --ios --android \
  --iconBackgroundColor '#F4EFE4' \
  --iconBackgroundColorDark '#F4EFE4' \
  --splashBackgroundColor '#F4EFE4' \
  --splashBackgroundColorDark '#F4EFE4' \
  --logoSplashScale 0.42
```

That command does not rewrite the existing PWA icons in `public/icons`.

## App Store checklist

Still manual, after a device build looks right:

1. Enroll EJ Rosa Media, LLC in the Apple Developer Program and accept the latest agreements in App Store Connect.
2. Create the app record with bundle id `com.ejrosamedia.pioneerpen`.
3. Privacy policy URL: `https://mypioneerpen.vercel.app/privacy.html`. Deploy this repo first so the page is live. A reviewer will open it.
4. Privacy nutrition labels. PioneerPen has no account and no tracking SDK. Declare:
   - **User Content**, not linked to identity, used for app functionality. This is the letter type, optional recipient first name, situation text, topic, tone, length, and language. The app sends them to `mypioneerpen.vercel.app`, which forwards them to Anthropic to write the drafts. They are not stored in a PioneerPen database.
   - **Product Interaction** is not collected by the app.
   - Microphone / speech data is not sent to PioneerPen. It is used only if the publisher taps **Speak instead**, and the system speech service turns it into text. Mention this in the App Privacy questionnaire if Apple asks about audio.
   - Timer sessions, language, and paper or font choices stay in local storage on the device.
5. Screenshots from the iPhone 17 Pro Max (6.9-inch) and a smaller phone size App Store Connect currently requires. Capture the splash screen, the letter steps, three drafts, and the share sheet.
6. Age rating: no unrestricted web access, no user-generated public feed. Reviews are sent as email for you to approve.
7. Export compliance: the app only uses standard HTTPS. `ITSAppUsesNonExemptEncryption` is already `false` in `Info.plist`, so the upload question can be answered as no non-exempt encryption.
8. Guideline 4.2 (minimum functionality). The binary contains the app UI, not a link to the website. Native pieces a reviewer can see: home-screen icon and splash, status bar, haptics, and the system share sheet with a generated PDF. Describe that in the review notes. Also say that drafting needs a network connection because the writing model runs on the server, and that letters are not stored.
9. Google Play, after the iOS release: create the app with the same application id, complete the Data safety form with the same answers as the Apple labels, and upload an app bundle signed with your upload key.

## Project layout

- `src/pioneer-letter-wizard.jsx` — the app
- `src/platform.js` — native detection, API origin, haptics, status bar, share
- `src/letter-pdf.js` — on-device letter and envelope PDFs
- `api/generate-letter.js`, `api/current-topics.js` — Vercel functions
- `api/premium-issue.js`, `api/premium-redeem.js`, `api/premium-status.js` — As You Go Premium unlock
- `src/letter-quota.js` — three free letters on this device or browser
- `api/_lib/model.js` — Claude model id
- `api/_lib/cors.js` — native-origin CORS
- `ios/`, `android/` — Capacitor projects, committed
- `public/privacy.html` — privacy policy
