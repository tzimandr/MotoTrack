# Serpantina

Record, share and discover motorcycle routes — Strava for motorbike rides.
Solo iPhone app built with React Native + Expo (TypeScript).

Design: direction B "Alpine Pass" — light ground, forest-green accent, Space Grotesk + Inter,
with Light / Dark / System themes.

## Run it on your iPhone (Windows, no Mac needed)

1. Install **Node.js LTS** and **Git**, and the **Expo Go** app on the iPhone.
2. In this folder:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with the iPhone camera. Phone and PC must be on the same Wi-Fi
   (if they can't see each other, use `npx expo start --tunnel`).

## Project layout

```
src/
  app/                 routes only (Expo Router)
    _layout.tsx        fonts, theme, root stack
    (tabs)/            Feed · Discover · Rides · Profile + custom tab bar
    record.tsx         recording screen (full-screen modal)
    ride/[id].tsx      ride summary
    settings.tsx       appearance settings
  screens/             screen bodies
  components/          shared UI: Txt, Card, Chip, RouteMap, charts, tab bar, icons
  theme/               colours (light/dark), fonts, settings context (saved on device)
  data/                sample riders (feed/discover) + my-rides.ts (your recorded rides)
  recording/           ride tracker + recorder hook
  db/                  SQLite storage on the phone
  utils/               formatting, geo maths
```

## Status

- [x] Step 1–2: project, theme, Light/Dark/System, navigation, all screens with sample data
- [x] Step 3a: real GPS recording (expo-location), Apple Maps (react-native-maps), rides saved on the phone (expo-sqlite)
- [ ] Step 3b: development build via EAS + background recording
- [ ] Step 4: Supabase accounts + cloud
- [ ] Step 5: social + Discover
- [ ] Step 6: profile stats, polish, testing
- [ ] Step 7: TestFlight

Recording uses real GPS. In Expo Go, iOS only sends location while the app is open on
screen, so keep Serpantina open (with "Keep screen on") while riding. Background recording
comes with the development build. Feed and Discover still show sample riders until Supabase
(step 4); your own rides, the weekly card and the profile stats are real.

Where things live:
- `src/recording/tracker.ts` — GPS filtering and ride stats (pure, testable)
- `src/recording/use-recorder.ts` — permission, live GPS, saving while riding
- `src/db/rides-db.ts` — the on-phone database (rides + GPS points)

## Commands

```bash
npx expo start        # dev server
npx tsc --noEmit      # type-check
npx expo install <pkg># add a package (keeps versions SDK-compatible)
```
