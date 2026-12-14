# Parity checklist v1 (genre baseline, unsigned)

Status from automated Chromium review (Playwright), run twice in a row; all 22 passed both times.
Tend's real feature list is **unverified**. Items marked *?* are guesses about what Tend may have, and the owner should confirm them.

| id | Behaviour | Verified by | Result |
|---|---|---|---|
| M1 | Empty state on first run | DOM | pass |
| M2 | Add plant (custom and from library) | state | pass |
| M3 | Due tasks listed on Today | DOM count | pass |
| M4 | Overdue tasks labelled | DOM | pass |
| M5 | One-tap "watered" sets last = today | state | pass |
| M6 | Undo restores previous state | state | pass |
| M7 | Snooze moves due date | dueDate() | pass |
| M8 | Data persists across reload | reload | pass |
| M9 | Journal entry added | DOM | pass |
| M10 | Species care facts on plant | DOM | pass |
| M11 | Search filters plants | DOM count | pass |
| M12 | Calendar shows tasks | DOM | pass |
| M13 | Winter interval adjustment | unit | pass |
| M14 | JSON backup export | download parse | pass |
| M15 | ICS repeating reminders | download regex | pass |
| M16 | CSV journal export | download | pass |
| M17 | Erase + import round-trip | state | pass |
| M18 | User text is HTML-escaped (no XSS) | injected payload | pass |
| M19 | Auto dark theme | media emulation | pass |
| M20 | Service worker (offline) | registration | pass |
| M21 | No console errors | listener | pass |

Not built, needs a decision: *?* camera plant identification (would need a third-party ID API and a key), *?* cloud sync across devices, *?* light-meter, *?* plant-problem diagnosis.
