# Leaflog: houseplant care in the browser

A private, offline-capable plant-care app that runs in any modern browser (Chrome, Edge, Firefox, Safari), on desktop or phone. It has no account, no server and no tracking. Your data stays in your browser's storage.

## Run it
- **Easiest:** open `index.html` directly. Everything works except offline caching.
- **Installable / offline:** serve the folder over http(s), e.g. `python3 -m http.server` in this folder and then visit `http://localhost:8000`, or enable GitHub Pages for the repo and open `/plants/`. Then use the browser's "Install app" / "Add to Home Screen".

## Features
| Area | What it does |
|---|---|
| Today | One thirsty plant at a time: full photo, exactly how much water, how overdue. **Swipe up to water, sideways for the next** (or use the buttons/keyboard). Progress bar, undo, an "all watered" screen, a list view if you prefer it, and other care tasks |
| Watering that fits each plant | Pick the species, pot size, pot material and distance from a window, and Leaflog works out **how often and how much** (cups, ml or fl oz). It eases off in winter |
| Your schedule wins | Change the interval or amount and your numbers are kept. "Reset to suggested" is one tap away. "Why every N days?" shows each factor |
| Notifications | One a day when plants need water, with a **Watered it** button. Calendar (.ics) export for reminders that always fire |
| Growth | Photo timeline per plant, a **before/after slider**, and photos from your gallery keep the date they were taken |
| Plants | A wall of your own photos with each plant's next watering; search, rooms, archive |
| Also | Calendar view, journal, 55-species library with pet safety, care streak, dark mode, backup/restore *with photos*, CSV history, works offline, syncs across open tabs |

## Limits
- Data lives on one device and browser. Use *Back up* and *Restore* to move it; there's no cloud sync without a server.
- Background reminders depend on the browser: installed Chrome/Edge can check a few times a day, while others only check while Leaflog is open. The .ics export always works.
- Library care values are general starting points, not expert advice for your exact conditions.
