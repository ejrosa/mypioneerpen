# Google Play listing — PioneerPen 1.0.0 (versionCode 2)

Paste these into Play Console. Do not submit, and do not upload an app bundle from this repository.

## Store listing

| Field | Value |
| --- | --- |
| App name | PioneerPen |
| Short description | Draft ministry letters in English or Tagalog, then share a PDF. |
| Default language | English (United States) — en-US |
| App category | Productivity |
| Tags if offered | Writing, Productivity |
| Application id | com.ejrosamedia.pioneerpen |
| Privacy policy URL | https://mypioneerpen.vercel.app/privacy.html |
| Email | eunice@ejrosa.com |
| Website | https://mypioneerpen.vercel.app |
| Feature graphic | `store-assets/play-feature-graphic-1024x500.png` (1024×500) |
| App icon | `store-assets/play-store-icon-512.png` (512×512, 32-bit, fully opaque) |
| Phone screenshots | `store-assets/play/screenshots/` (1080×1920) |

App name is 10 characters (limit 30). Short description is 63 characters (limit 80).

### Full description

PioneerPen helps you get past a blank page when you are writing a personal letter for the ministry.

Pick a letter type: an initial letter, a follow-up, a Memorial invitation, a special campaign, or a note of comfort. Add a first name if you know it, describe the situation in your own words, and choose a tone and a length. PioneerPen returns three drafts — Warm, Brief, and Thoughtful. Edit the one you want so it sounds like you, then print it or share a PDF.

Write in English or Tagalog. The language you pick on the start screen is remembered on this device.

A timer on the Write screen logs time spent on letters. Those sessions stay on the device, with your language, paper size, and font. Tickets and Ideas open your email app if you want to report a problem or suggest a change.

There is no account to create. When you ask for drafts, the letter type, optional name, situation, topic, tone, length, and language are sent to the developer’s server so a writing model can reply. PioneerPen does not save those letters in a database.

If a draft is offensive or wrong, tap Report this draft under the letter. That opens your email with the draft and what you entered. Nothing is sent until you tap Send.

PioneerPen isn't affiliated with or endorsed by any religious organization.

## Content rating questionnaire

Use the IARC / Play content-rating form. Answers below match the app that ships.

| Question | Answer |
| --- | --- |
| Violence | None |
| Sexual content | None |
| Language / profanity in the app’s own content | None |
| Controlled substances | None |
| Fear, horror | None |
| Gambling | None |
| User-generated content shared with other users | No |
| User-to-user communication | No |
| Shares the user’s physical location with other users | No |
| Digital purchases, loot boxes, or other random items | No |
| Unrestricted internet (a browser or open web view) | No |
| The app generates content with AI | Yes |
| Users can report or flag offensive AI output inside the app | Yes. Report this draft opens an email to eunice@ejrosa.com with the draft and the fields used to generate it. |

Expected rating: **Everyone** or **PEGI 3**, the same band as Apple’s 4+, because the app’s own screens are a writing form and editable letters. If the questionnaire treats open-ended AI writing as a reason to rate higher, accept the rating it returns.

## Data safety

| Question | Answer |
| --- | --- |
| Does the app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by the app encrypted in transit? | Yes (HTTPS to mypioneerpen.vercel.app, then to Anthropic) |
| Do you provide a way for users to request that their data be deleted? | Data is not stored in a PioneerPen database. Say that deletion requests can be sent to eunice@ejrosa.com, and that there is no account to delete. |
| Data sold | No |
| Data used for advertising or tracking | No |

Collected data:

| Type | Collected | Shared | Purpose | Optional |
| --- | --- | --- | --- | --- |
| App activity / User-generated content (letter type, optional name, situation, topic, tone, length, language, and the returned drafts while they are on screen) | Yes, sent off the device to generate the letter | Processed by Anthropic on the developer’s behalf to produce the drafts. Not sold. Not used for ads. | App functionality | Required for drafting. The rest of the app works without it. |

Not collected by the app: account identifiers, precise location, photos, contacts, financial info, device IDs for ads, crash diagnostics, and microphone audio. Speak instead uses the system speech recognizer and does not upload audio to PioneerPen. Email reports leave through the user’s email app.

## What is still manual

Create the Play Console app for `com.ejrosamedia.pioneerpen`, complete the declarations above, upload the feature graphic and the screenshots in `store-assets/play/screenshots/`, and upload a signed app bundle built in Android Studio from versionName 1.0.0, versionCode 2. Do not commit the upload keystore.
