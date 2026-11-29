# MicroEarn Android app (Expo + Mobile Wallet Adapter)

Run these on your **Windows PC** (PowerShell), inside the repo's `mobile/` folder. Needs Node 20+, Android Studio (SDK installed), and an Android phone with USB debugging on and Phantom (devnet) installed.

```powershell
cd mobile
npx create-expo-app@latest _tmp --template blank-typescript --no-install
Copy-Item _tmp\package.json, _tmp\tsconfig.json . ; Remove-Item -Recurse -Force _tmp
npm install
npx expo install expo-camera expo-location expo-image-manipulator expo-crypto expo-audio expo-status-bar expo-dev-client react-native-get-random-values
npm install @solana-mobile/mobile-wallet-adapter-protocol-web3js @solana-mobile/mobile-wallet-adapter-protocol @solana/web3.js@1 @supabase/supabase-js react-native-url-polyfill buffer bs58 tweetnacl
```
Then open `package.json` and set `"main": "index.ts"`.

Put the `MINT` value in `config.ts`, plug in the phone, and run:
```powershell
npx expo run:android
```
This builds and installs the app straight onto the phone (first build takes 5–15 min).

APK to share (after it works): `cd android; .\gradlew assembleRelease` → `android\app\build\outputs\apk\release\app-release.apk`, or `eas build -p android --profile preview`.
