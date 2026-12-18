# Cruiseport (iPhone / Android app)

Published by **ClubBooks** · Expo project **@clubbooks-inc/cruiseport** · bundle id `com.clubbooks.cruiseport`
"Where couples get cruised." / "Honeymoon cruising or just practicing."

## What's built (first session)
- Signup in the Shipyard2 order: Intro → Start → Continue with Facebook (links your profile) or email →
  **real email verification** (6-digit code) → face photo (camera or library) → 5-second dance video
  (trimmed to 6 s and compressed on the phone) → **voice greeting with the real microphone** → profile
  (name, age, woman/man, city, about, job, education, interests, Instagram / Facebook / TikTok / Snapchat).
- Main game: woman + man couple card (faces, dance videos, ▶ Voice), swipe right Cruise em / left Port em,
  "X of Y agree", cruise at 3+ votes and 60%+ Cruise em, couples suggested by others shown first.
- Settings (filter icon): public profile, age range, contact & FAQ, log out, delete account.
- Coming next: Top cruises + private chat, Make a cruise (Type in the Cruisemates / Dancing CruiseMates Game),
  edit profile, push notifications, welcome emails.

## Backend: Supabase
1. Create a free project at supabase.com (organization: ClubBooks).
2. SQL Editor → paste `supabase/schema.sql` → Run (tables, private votes, private chat, storage, security rules).
3. Authentication → Providers → Email: keep enabled; set the email OTP length to 6.
4. Project Settings → API: copy the Project URL and the anon public key.
5. Expo dashboard → @clubbooks-inc/cruiseport → Environment variables: add
   `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (for development, preview and production).

## Build
- `npm install` then `npx expo start` for local development (needs a development build, not Expo Go).
- `npx eas-cli build --platform ios --profile simulator` – iPhone simulator, no Apple account needed.
- `npx eas-cli build --platform ios --profile production` then `npx eas-cli submit -p ios` – TestFlight / App Store
  (first run asks you to sign in with the ClubBooks Apple Developer account).

## Apple Watch app (`targets/watch`)

A SwiftUI watchOS app that ships inside the iPhone app (via `@bacons/apple-targets`). Swipe up/down between:

- **Cruises**: vote Port em / Cruise em on couples; play each person's voice greeting on the watch speaker.
- **Dancing Cruises**: pick a woman and a man, watch their dance videos, then "Cruise us up!".
- **Chats**: Top Cruises; send text (dictation, Scribble or keyboard) and **voice messages** recorded with the watch microphone and played on the watch speaker.

Sign in on the watch with the same email code as the iPhone app. Before using voice messages, run
`supabase/watch-voice-messages.sql` once in the Supabase SQL Editor.
