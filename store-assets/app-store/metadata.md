# App Store metadata — PioneerPen 1.0.0 (2)

Paste these into App Store Connect. Do not submit from this file.

## Listing

| Field | Value |
| --- | --- |
| Name | PioneerPen |
| Subtitle | Ministry letters, made simple |
| Promotional text | Draft a personal ministry letter in English or Tagalog. Three starting points, a time tracker, and a PDF you can share. You edit every letter before it goes out. |
| Primary category | Productivity |
| Secondary category | Lifestyle |
| Support URL | https://mypioneerpen.vercel.app/support.html |
| Marketing URL | https://mypioneerpen.vercel.app |
| Privacy Policy URL | https://mypioneerpen.vercel.app/privacy.html |
| Copyright | 2026 Eunice Joy Dela Rosa |
| Bundle ID | com.ejrosamedia.pioneerpen |
| SKU suggestion | pioneerpen-ios |

Promotional text is 161 characters (limit 170). Subtitle is 29 characters (limit 30).

### Keywords

```
ministry,letter,writing,pioneer,publisher,tagalog,witnessing,time tracker,field service
```

87 characters, including commas and the space in “time tracker” and “field service”. The limit is 100. Do not add spaces after the commas.

### Description

PioneerPen helps you get past a blank page when you are writing a personal letter for the ministry.

Pick a letter type: an initial letter, a follow-up, a Memorial invitation, a special campaign, or a note of comfort. Add a first name if you know it, describe the situation in your own words, and choose a tone and a length. PioneerPen returns three drafts — Warm, Brief, and Thoughtful. Edit the one you want so it sounds like you, then print it or share a PDF from the share sheet.

Write in English or Tagalog. The language you pick on the start screen is remembered on this device.

A timer on the Write screen logs time spent on letters. Those sessions stay on the device, with your language, paper size, and font. Tickets and Ideas open your email app if you want to report a problem or suggest a change. Reviews are emailed for approval. They are not posted by themselves.

There is no account to create. When you ask for drafts, the letter type, optional name, situation, topic, tone, length, and language are sent to the developer’s server so a writing model can reply. PioneerPen does not save those letters in a database. If a draft is offensive or wrong, tap Report this draft. That opens your email with the draft and what you entered. Nothing is sent until you tap Send.

PioneerPen isn't affiliated with or endorsed by any religious organization.

## Age rating questionnaire

Answer the content categories from what the app shows on its own, not from what a person might type.

| Question | Answer |
| --- | --- |
| Cartoon or fantasy violence | None |
| Realistic violence | None |
| Sexual content or nudity | None |
| Profanity or crude humor | None |
| Horror or fear themes | None |
| Mature or suggestive themes in the app’s own content | None |
| Alcohol, tobacco, or drug use | None |
| Gambling or contests | None |
| Medical or treatment information | None |
| Unrestricted web access | No. The app does not contain a browser. It loads its own screens and calls its own API. |
| User-generated content visible to other people | No. Reviews and reports go out through the person’s own email app for the developer to read. There is no public feed. |
| Made for Kids | No |
| Messaging between users | No |

Expected result: **4+**. The app’s own screens are a letter form, three editable drafts, a timer, and email links. Nothing in that UI is frequent or intense violence, sex, profanity, horror, or gambling.

Why it might not stay 4+: the writing step accepts any situation the publisher types, and a generative model writes the drafts. Apple’s calculator sometimes treats open-ended AI text as a reason to rate higher (often 12+ or 13+ in some regions) even when the app does not feature mature content. If the questionnaire returns a rating above 4+, use that result. Do not override it to force 4+.

## App Privacy nutrition labels

Tracking: **No.** No advertising identifier, no tracking SDK, no data used to track the person across other companies’ apps.

Data linked to identity: **None.** There is no account.

Data collected, not linked to identity:

| Data type | Used for | Notes |
| --- | --- | --- |
| User Content — Other User Content | App Functionality | Sent when the person taps Write the drafts: letter type, optional recipient first name, situation text, topic, tone, length, and language (English or Tagalog). The app posts that to `https://mypioneerpen.vercel.app`, which forwards it to Anthropic to write the three drafts. PioneerPen does not store it in a database. |

Do not declare these as collected by PioneerPen:

- Contact info and the draft text in Report this draft, Tickets, Ideas, or Reviews. Those open the person’s email app. The message is sent only if they tap Send there.
- Audio. Speak instead uses the system speech recognizer. PioneerPen does not upload the recording.
- Identifiers, location, health, financial info, browsing history, search history, diagnostics, or product interaction. The app has no analytics SDK.

## App Review notes

No login and no demo account. The app is usable as soon as it opens.

1. Tap Skip or Begin on the start screen. English is the default language. Tagalog is the other choice on that screen.
2. Write is the first tab. Leave Initial letter selected, tap Next, enter a first name such as Rosa, tap Next, type a short situation such as “New to the neighborhood,” tap Next, leave the tone as it is, tap Next, then tap Write the drafts.
3. Drafting needs a network connection. The letter is written on the server. Three drafts should appear. Edit one, then tap Print letter (or Share letter on a device) to open printing or the share sheet.
4. Report this draft, under the letter, opens Mail with that draft and the fields above. Do not send it unless you are checking the report path.
5. The timer button logs time on this device only. Ideas, Tickets, and Reviews are the other tabs.
6. Microphone and speech-recognition prompts appear only if Speak instead is tapped on the situation step. They are not required to review the app.

Signing and the App Store Connect record are not in this repository. Create the app with bundle id `com.ejrosamedia.pioneerpen`, upload a build of 1.0.0 (2) from Xcode, and attach the screenshots in `store-assets/app-store/screenshots/`.
