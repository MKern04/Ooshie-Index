# Design notes

## Provenance (clean-room)
The user asked for a private browser version of the iOS app "Tend – Houseplant Care" (App Store id6835188238) because their device can't run it.
- The App Store page could not be reached from the build environment (DNS blocked), and a web search found no listing for it.
- **No feature of the original was observed.** Nothing was decompiled, downloaded or copied: no code, text, artwork, icons or name.
- The feature set is a **genre baseline** (what houseplant-care apps commonly offer), plus extra features the user asked for.
- Name ("Leaflog"), icon, copy and the species library are original to this project.

## Choices
- **A single-file HTML app with no dependencies or build step**, so it runs anywhere, including from `file://`.
- **localStorage + JSON**: simple and synchronous. Photos are downscaled to 640 px JPEG (~30–60 KB) to fit the ~5 MB quota, and save failures surface a toast. If photo-heavy use outgrows it, the next step is IndexedDB.
- **Due date** = last done + interval (adjusted for season on today's date). If a task has never been done, it is due today. A snooze pushes the due date to the snooze date.
- **Undo** restores a full state snapshot, which is simple and correct at this data size.
- **Reminders**: the Notification API only fires while a page or service worker is alive, so `.ics` RRULE export is the reliable cross-platform path.
- **Service worker** is network-first with cache fallback, so updates arrive immediately and the app still works offline.
