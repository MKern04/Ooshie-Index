# Parity checklist v2

**Source of truth:** App Store listing for "Tend – Houseplant Care" (id6835188238), from the owner's screenshots of the description and screenshot captions (14 Dec 2026). Only behaviour was taken from these. No code, text, artwork, name or mascot was reused.
**Sign-off:** pending (owner).
**Result:** 41/41 automated checks passed in two consecutive runs (`node review-test.cjs`).

## Must-have: observed behaviour
| id | Behaviour (observed) | Leaflog | Check |
|---|---|---|---|
| O1 | Today shows one thirsty plant at a time with a full-bleed photo and how much to give; swipe up to water, sideways for the next; "N to water today · X of Y done" progress; a finished screen | Focus card, swipe/drag + keyboard + buttons, segment bar, "All watered" screen | O1a–f pass |
| O2 | Interval **and amount** from species, pot size, pot material and distance from a window; eases off in winter | `guidance()`: species base × pot × material × spot, amount ≈ share of soil volume; winter ×1.5 | O2a–e pass |
| O3 | Your own interval/amount is kept; one tap resets to the suggestion; "why every N days?" | Adjust form, "Your own schedule", "Reset to suggested", factor-by-factor explanation | O3a–c pass |
| O4 | One notification when due; "Watered it" from the banner logs it | Daily notification with a *Watered it* action handled in the service worker, deep-link fallback, background check where the browser allows | O4a–c pass (real banner tap not automatable; same code path tested) |
| O5 | Growth photo timeline; slider across two photos; gallery photos keep the date taken | Timeline strip, before/after slider, EXIF DateTimeOriginal → file date → today | O5a–c pass |
| O6 | All plants as a wall of photos with next watering | Photo wall, "N TO WATER" badge | O6 pass |
| O7 | Plant page: history, care details, status, next water, amount, interval, care note | Watering card + Care + Growth + History | O7 pass |
| O9 | Watering history, undo, dark mode, no account / private | All present; data stays on the device | O9a–c, X9, X11 pass |

## Should-have
| id | Behaviour | Status |
|---|---|---|
| O8 | About 200 species | **55**. Each entry is written and checked by hand; more can be added |
| O9b | Sync through the user's cloud | **Not possible in a browser without a server.** Use backup/restore with photos (X4, X7) instead |
| O10 | Mascot that celebrates you | Own take: the streak sprout grows 🌱→🌿→🪴→🌳 (their mascot is not reproduced) |

## Leaflog extras (beyond the original)
Calendar view, other care tasks (fertilise/mist/rotate/dust/prune/repot), species library with pet-safety, journal notes, a watering-pattern suggestion, .ics calendar export, CSV history, cups/ml/fl oz, rooms, search/filter/archive, cross-tab sync, works offline, v1 data upgrade.

## Run ledger
- **Iteration 1.** No access to the listing, so it was built from a genre baseline: 22/22 of those checks.
- **Iteration 2.** The owner supplied screenshots. Gap report: O1, O2 and O5 missing; O3, O4 and O6 partial. All were built, and storage moved to IndexedDB (photos, background access). Score 41/41 ×2. Test fixes during the run: a selector waited for an element that isn't on that page, and one check (O1d) passed no matter what; it now measures the water fill. Residual: O8 (library size) and cloud sync.
