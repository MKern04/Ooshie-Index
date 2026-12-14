# Design notes

## Provenance (clean-room)
The user asked for a private browser version of the iOS app "Tend – Houseplant Care" (App Store id6835188238) because their device can't run it.
- The App Store page could not be reached from the build environment (DNS blocked), and a web search found no listing for it.
- v1 was built from a genre baseline. For v2 the owner supplied screenshots of the App Store description and captions, and its features (see PARITY.md) were rebuilt **as behaviour only**.
- Nothing was decompiled, downloaded or copied: no code, wording, artwork, screenshots, icons, name or mascot. The look (sans-serif, Leaflog palette) and all copy are this project's own.
- Name ("Leaflog"), icon, copy and the species library are original to this project.

## Choices
- **A single-file HTML app with no dependencies or build step**, so it runs anywhere, including from `file://`.
- **IndexedDB** (v2): `kv/state` holds the JSON state, `kv/schedule` a precomputed due list for the service worker, and `photos/<id>` holds JPEG blobs (max 1280 px). localStorage was dropped because a photo timeline outgrows ~5 MB, and service workers can't read localStorage. v1 data is upgraded automatically, and a copy is kept under `leaflog.v1.backup`.
- **Watering guidance** (own model): interval = species base × √(pot cm ÷ 15) clamped to 0.7–1.6 × material (terracotta 0.8 … self-watering 1.6) × spot (sill 0.85 … far 1.3), with winter ×1.5. Amount ≈ 12% / 20% / 25% (dry / average / moisture-loving) of the soil volume, taking a pot ~0.9× as tall as it is wide and 80% filled. These are starting points, and the user's own numbers always win.
- **Today swipe**: Pointer Events on one card. A vertical drag past 32% of the card height waters; a horizontal drag past 80 px moves to the next or previous plant. Buttons and the keyboard (Enter/↑, ←/→) do the same, for accessibility.
- **Photo dates**: a small EXIF reader (DateTimeOriginal, then DateTime), else the file's modified time, else today. The date can be edited.
- **Due date** = last done + interval (adjusted for season on today's date). If a task has never been done, it is due today. A snooze pushes the due date to the snooze date.
- **Undo** restores a full state snapshot, which is simple and correct at this data size.
- **Reminders**: the page notifies once a day after the chosen hour. Where the browser offers Periodic Background Sync (Chromium, installed app), the service worker checks `kv/schedule` while the app is closed. The *Watered it* action writes to IndexedDB from the service worker and tells open tabs to reload. `.ics` export stays as the reliable path everywhere else.
- **Service worker** is network-first with cache fallback, so updates arrive immediately and the app still works offline.
