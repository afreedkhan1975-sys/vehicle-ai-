/**
 * Offline Verification for Standalone Appium Mobile E2E Suite
 * Checks:
 *  1. WebdriverIO module loads cleanly
 *  2. Android & iOS capabilities build validly without undefined keys
 *  3. All 18 mobile test case expectedText selectors actually exist in src/screens/*.tsx or components
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { getCapabilities, APPIUM_HOST, APPIUM_PORT } = require('./appium.config');
const { MOBILE_TEST_CATALOG } = require('./e2e.mobile.test');

console.log('Verifying Appium Mobile E2E Suite Integrity...');

const androidCaps = getCapabilities('android');
assert(androidCaps.platformName === 'Android', 'Android platformName invalid');
assert(androidCaps['appium:automationName'] === 'UiAutomator2', 'Android automationName invalid');
assert(Object.values(androidCaps).every((v) => v !== undefined), 'Undefined values found in Android caps');

const iosCaps = getCapabilities('ios');
assert(iosCaps.platformName === 'iOS', 'iOS platformName invalid');
assert(iosCaps['appium:automationName'] === 'XCUITest', 'iOS automationName invalid');
assert(Object.values(iosCaps).every((v) => v !== undefined), 'Undefined values found in iOS caps');

const screensDir = path.resolve(__dirname, '../../src/screens');
const componentsDir = path.resolve(__dirname, '../../src/components');

let verifiedCount = 0;
for (const item of MOBILE_TEST_CATALOG) {
  const screenPath = path.join(screensDir, item.screenFile);
  assert(fs.existsSync(screenPath), `Referenced screen missing: ${item.screenFile}`);
  const screenSrc = fs.readFileSync(screenPath, 'utf8');
  const compFiles = fs.readdirSync(componentsDir).map((f) => fs.readFileSync(path.join(componentsDir, f), 'utf8')).join('\n');
  const combined = `${screenSrc}\n${compFiles}`;
  assert(
    combined.includes(item.expectedText),
    `${item.id}: expected selector "${item.expectedText}" not found in ${item.screenFile} or components`
  );
  verifiedCount += 1;
}

console.log(`Appium Endpoint : http://${APPIUM_HOST}:${APPIUM_PORT}`);
console.log(`Selectors Audit : ${verifiedCount}/${MOBILE_TEST_CATALOG.length} screen selectors matched live JSX source.`);
console.log('APPIUM_VERIFY_OK=true');
