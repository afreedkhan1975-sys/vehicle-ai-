const fs = require('fs');
const path = require('path');

/**
 * Appium Server & Mobile Capabilities Configuration (Android & iOS)
 * Target App: AeroTwin AI (com.patta.vehicleaiapp)
 */
const APPIUM_HOST = process.env.APPIUM_HOST || '127.0.0.1';
const APPIUM_PORT = Number(process.env.APPIUM_PORT || 4723);

function resolveAndroidApkPath() {
  if (process.env.ANDROID_APP_PATH) return process.env.ANDROID_APP_PATH;
  const candidates = [
    path.resolve(__dirname, '../../android/app/build/outputs/apk/release/app-release.apk'),
    path.resolve(__dirname, '../../android/app/build/outputs/apk/debug/app-debug.apk'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

const useExpoGo = process.env.EXPO_GO === '1';

const ANDROID_CAPABILITIES = {
  platformName: 'Android',
  'appium:automationName': 'UiAutomator2',
  'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'medium_phone',
  'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION || '14',
  'appium:appPackage': useExpoGo
    ? 'host.exp.exponent'
    : (process.env.ANDROID_APP_PACKAGE || 'com.patta.vehicleaiapp'),
  'appium:appActivity': useExpoGo
    ? 'host.exp.exponent.experience.HomeActivity'
    : (process.env.ANDROID_APP_ACTIVITY || '.MainActivity'),
  'appium:app': useExpoGo ? undefined : resolveAndroidApkPath(),
  'appium:autoGrantPermissions': true,
  'appium:noReset': false,
  'appium:newCommandTimeout': 180,
};

const IOS_CAPABILITIES = {
  platformName: 'iOS',
  'appium:automationName': 'XCUITest',
  'appium:deviceName': process.env.IOS_DEVICE_NAME || 'iPhone 15',
  'appium:platformVersion': process.env.IOS_PLATFORM_VERSION || '17.4',
  'appium:bundleId': process.env.IOS_BUNDLE_ID || 'com.patta.vehicleaiapp',
  'appium:app': process.env.IOS_APP_PATH || undefined,
  'appium:autoAcceptAlerts': true,
  'appium:newCommandTimeout': 180,
};

module.exports = {
  APPIUM_HOST,
  APPIUM_PORT,
  ANDROID_CAPABILITIES,
  IOS_CAPABILITIES,
  resolveAndroidApkPath,
  getCapabilities(platform = 'android') {
    const clean = String(platform).toLowerCase();
    const caps = clean === 'ios' ? { ...IOS_CAPABILITIES } : { ...ANDROID_CAPABILITIES };
    Object.keys(caps).forEach((k) => caps[k] === undefined && delete caps[k]);
    return caps;
  },
};
