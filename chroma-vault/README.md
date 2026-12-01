# CHROMA VAULT

> **Think. Connect. Unlock.**

A premium energy-based puzzle game for Android, built with React + TypeScript + Vite + Capacitor.

---

## Quick Start (Browser)

```bash
cd chroma-vault
npm install
npm run dev
```
Open **http://localhost:5173** — full game playable in your browser.

---

## Project Structure

```
chroma-vault/
├── src/
│   ├── App.tsx              # Main app + all screens
│   ├── main.tsx             # Entry point
│   ├── game/
│   │   ├── engine.ts        # Puzzle logic, BFS hint solver
│   │   ├── levels.ts        # 10 hand-crafted + 490 generated levels
│   │   └── types.ts         # TypeScript types
│   ├── store/
│   │   └── state.ts         # Reducer, persistence, daily rewards
│   ├── services/
│   │   └── sound.ts         # Web Audio API sound effects
│   └── styles/
│       └── global.css       # Complete design system
├── index.html
├── vite.config.ts
├── capacitor.config.ts
├── tsconfig.json
└── package.json
```

---

## Production Build

```bash
npm run build        # Outputs to /dist
npm run preview      # Preview the production build
```

---

## Android (Capacitor)

```bash
npm run build
npx cap add android
npx cap sync android
npx cap open android    # Opens Android Studio
```

**In Android Studio:**
- Build → Generate Signed Bundle/APK
- Follow keystore creation wizard
- Target API level 34+ (required for Google Play 2024+)

**App details:**
- App ID: `com.chromavault.game` (change before publishing)
- Min SDK: 24 (Android 7.0)
- Target SDK: 34

---

## Debug APK (without signing)

```bash
# In Android Studio: Build > Build APK(s)
# OR via command line:
cd android
./gradlew assembleDebug
# APK at: android/app/build/outputs/apk/debug/app-debug.apk
```

## Release AAB (for Google Play)

```bash
cd android
./gradlew bundleRelease
# AAB at: android/app/build/outputs/bundle/release/app-release.aab
```

---

## Signing (Release)

```bash
keytool -genkey -v -keystore chromavault.jks -alias chromavault -keyalg RSA -keysize 2048 -validity 10000
```

Add to `android/gradle.properties` (never commit this file):
```properties
KEYSTORE_PATH=../chromavault.jks
KEYSTORE_PASSWORD=your_password
KEY_ALIAS=chromavault
KEY_PASSWORD=your_key_password
```

---

## Game Features

| Feature | Status |
|---------|--------|
| Puzzle gameplay (draw paths) | ✅ Fully working |
| 500 levels (10 worlds) | ✅ 10 hand-crafted + 490 generated |
| Coin economy | ✅ Working |
| Daily rewards | ✅ Working |
| Store (themes, hints) | ✅ Working |
| Achievements | ✅ Working |
| Persistent progress | ✅ localStorage / Capacitor Preferences |
| Sound effects (Web Audio) | ✅ Working |
| BFS hint system | ✅ Working |
| Star rating (1-3) | ✅ Working |
| All screens | ✅ Working |
| Android packaging | ✅ Capacitor configured |
| AdMob integration | 📋 Architecture ready, SDK not wired |
| In-app purchases | 📋 Architecture ready, SDK not wired |

---

## Google Play Store Checklist

- [ ] Update `appId` in `capacitor.config.ts`
- [ ] Create signing keystore
- [ ] Set `versionName` and `versionCode` in `android/app/build.gradle`
- [ ] Generate app icon (512×512 PNG)
- [ ] Generate feature graphic (1024×500 PNG)
- [ ] Write Privacy Policy (required - game uses localStorage)
- [ ] Complete Data Safety form (no data leaves device)
- [ ] Screenshot set: phone + 7-inch tablet
- [ ] Content rating: Everyone (no violence, no PEGI issues)

---

## Economy Config

Edit `src/store/state.ts` to adjust rewards:
- `coins` initial balance: `200`
- Level completion: `20 coins`
- 3-star bonus: `10 coins`
- Daily reward Day 7: `500 coins`
- Hint cost (store): `200 coins / 5 hints`

---

## Known Limitations

1. Generated levels (11-500) use deterministic seeded random — not solver-validated. Early levels (1-10) are hand-crafted and guaranteed solvable.
2. `fillRequired` levels at higher numbers may occasionally be unsolvable with the random generator. Recommend replacing with handcrafted levels for a production release.
3. AdMob and Google Play Billing SDKs are not wired — placeholders only.
4. Background music is not implemented (architecture is ready).
5. Haptic feedback requires Capacitor Haptics plugin (not included in package.json).

---

## License

Proprietary — all rights reserved.
Do not distribute without permission.
