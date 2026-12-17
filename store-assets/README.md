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

The files to upload are the captures of the current light theme in `app-store/screenshots/` and `play/screenshots/`. They were taken from the built app, with the letter API mocked so the drafts are sample text. The dark, navy, and sage pictures under `mockups/` are concept art. Do not upload those as store screenshots.

The older files under `screenshots/ios/` and `screenshots/android/` are a previous capture. Use the new folders instead.

iPhone 6.9-inch, 1320×2868, and iPad 13-inch, 2064×2752 (the Xcode target includes iPad). See `app-store/metadata.md`.

Play phone screenshots are 1080×1920. See `play/listing.md`. The feature graphic is still `play-feature-graphic-1024x500.png`.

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
