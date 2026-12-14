# Leaflog: houseplant care in the browser

A private, offline-capable plant-care app that runs in any modern browser (Chrome, Edge, Firefox, Safari), on desktop or phone. It has no account, no server and no tracking. Your data stays in your browser's storage.

## Run it
- **Easiest:** open `index.html` directly. Everything works except offline caching.
- **Installable / offline:** serve the folder over http(s), e.g. `python3 -m http.server` in this folder and then visit `http://localhost:8000`, or enable GitHub Pages for the repo and open `/plants/`. Then use the browser's "Install app" / "Add to Home Screen".

## Features
| Area | What it does |
|---|---|
| Today | Due and overdue tasks, one-tap complete, *Complete all*, snooze (1/2/3/7 days), undo, a 7-day look-ahead, and stats (plants, due, overdue, care streak) |
| Plants | Photo, nickname, species, room, light, acquired date and notes; search, filter by room, sort by next due/name/room; archive |
| Care schedule | Seven task types (water, fertilise, mist, rotate, dust leaves, prune, repot), each with its own every-N-days interval |
| Seasons | Winter mode (north or south hemisphere): water and mist ×1.5 less often, fertilising paused |
| Smart watering | Once a plant has 3+ waterings, shows your real average interval and offers to adopt it |
| Journal | Dated notes, care entries, growth and problem entries, photos; back-dated entries recompute the schedule |
| Calendar | Month view of past care plus projected tasks; tap a day for details |
| Library | 28 common houseplants with starting intervals, light, humidity, pet safety and a tip; "Add to my plants" pre-fills the schedule |
| Reminders | Browser notification (when open or installed), plus an **.ics export** so your phone or desktop calendar reminds you even when the app is closed |
| Data | JSON backup export/import (merge or replace), journal CSV export, erase; syncs across open tabs |
| Look | Light/dark/auto theme, mobile-first, keyboard accessible |

## Limits
- Data lives in one browser. Export a backup to move it to another device.
- Web pages can't schedule notifications while closed, so use the .ics export for reliable reminders.
- Library care values are general starting points, not expert advice for your exact conditions.
