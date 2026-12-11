# AeroTwin AI — Appium Mobile End-to-End Suite (Node.js)

Standalone Appium 2 + WebdriverIO end-to-end test suite for Android & iOS builds of AeroTwin AI (`com.patta.vehicleaiapp`).

## Setup & Local Verification
```bash
cd tests/appium-mobile-e2e
npm install
npm run verify:syntax
npm run verify
```

## Live Execution on Android Emulator (`medium_phone`) or Device
1. Boot your Android emulator (`emulator -avd medium_phone`) or connect a phone with USB debugging (`adb devices`), and ensure the `.apk` is built (or `EXPO_GO=1` for Expo Go).
2. Install the UiAutomator2 driver once:
   ```bash
   npx appium driver install uiautomator2
   ```
3. Start the bundled local Appium server in one terminal:
   ```bash
   npm run appium:start
   ```
4. Run the full 18-case Mobile E2E suite in another terminal:
   ```bash
   npm run test:android
   ```
