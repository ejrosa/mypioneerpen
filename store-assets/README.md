# PioneerPen store assets

These files are ready to upload. Nothing here has been submitted to Apple or Google.

The shipped app keeps the warm parchment theme. The dark, navy, and sage pictures under `mockups/` are previews only. They are not the default theme and they are not store screenshots.

## Icons

| File | Pixels | Alpha | Where it goes |
| --- | --- | --- | --- |
| `app-store-icon-1024.png` | 1024×1024 | No | Do not upload this in App Store Connect. The App Store icon comes from the iOS build (`ios/App/App/Assets.xcassets/AppIcon.appiconset`). This PNG is the same artwork, with square corners and no transparency, so you can confirm it before you archive. |
| `play-store-icon-512.png` | 512×512 | Opaque 32-bit | Play Console → Grow → Store presence → Main store listing → App icon. |

Home-screen and splash artwork in the iOS and Android projects was regenerated from `assets/icon.svg` so it matches this icon.

## Banner

| File | Pixels | Alpha | Where it goes |
| --- | --- | --- | --- |
| `play-feature-graphic-1024x500.png` | 1024×500 | No | Play Console → Main store listing → Feature graphic. |
| `promo-banner-1920x1080.png` | 1920×1080 | No | Not an App Store or Play listing slot. The App Store has no banner field. Use this on the website, social posts, or other promo. |

## Search-result mockups

These are mockups of a store search result. They are not official Apple or Google graphics, and they do not use Apple or Google logos. Do not upload them.

| File | What it shows |
| --- | --- |
| `mockups/light-search.png` | Parchment theme: icon, PioneerPen, subtitle “Ministry letters, made simple”, category Productivity, English · Tagalog, and three screenshot thumbnails. |
| `mockups/dark-search.png` | Same layout in the dark preview treatment. |

## Phone screenshots to upload

Captured from the polished app. No caption overlays, so the real UI is what a reviewer sees.

iPhone 6.9-inch, 1320×2868. App Store Connect → the version → App Previews and Screenshots → iPhone 6.9" Display. Upload in this order:

1. `screenshots/ios/01-splash.png`
2. `screenshots/ios/02-write.png`
3. `screenshots/ios/03-drafts.png`
4. `screenshots/ios/04-tickets.png`
5. `screenshots/ios/05-ideas.png`
6. `screenshots/ios/06-reviews.png`

If Connect also asks for a smaller iPhone size, take that set from a device or simulator. These six do not replace that slot.

Android phone, 1080×2400. Play Console → Main store listing → Phone screenshots. Upload in this order:

1. `screenshots/android/01-splash.png`
2. `screenshots/android/02-write.png`
3. `screenshots/android/03-drafts.png`
4. `screenshots/android/04-tickets.png`
5. `screenshots/android/05-ideas.png`
6. `screenshots/android/06-reviews.png`

## UI mockups (not for the stores)

Rendered from the real app at 430×932 points, @3x (1290×2796). Alternate palettes were applied only while capturing. The committed theme is still parchment.

| File | Treatment |
| --- | --- |
| `mockups/light-write.png` | Polished parchment. Write / letter types. |
| `mockups/light-preview.png` | Polished parchment. Finished draft. |
| `mockups/light-search.png` | Polished parchment search-result mockup. |
| `mockups/navy-write.png` | Deep navy and gold. Write. |
| `mockups/navy-preview.png` | Deep navy and gold. Draft. |
| `mockups/sage-write.png` | Soft sage. Write. |
| `mockups/sage-preview.png` | Soft sage. Draft. |
| `mockups/dark-write.png` | Near-black, large rounded cards, bold sans, red accent `#E31937` on the primary button and the active tab. Write. |
| `mockups/dark-preview.png` | Same dark treatment. Draft. |
| `mockups/dark-search.png` | Same dark treatment. Search-result mockup. |

The dark pictures are a proposal. They are not wired up as an in-app theme. Color tokens in the app are CSS variables with the parchment values as the fallback, so a real light/dark choice could be added later without another visual rewrite.
