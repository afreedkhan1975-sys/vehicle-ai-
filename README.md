# AeroTwin AI — Enterprise Vehicle Telemetry & Digital Twin Platform

[![AeroTwin Enterprise QA](https://github.com/afreedkhan1975-sys/vehicle-ai-/actions/workflows/qa-enterprise.yml/badge.svg)](https://github.com/afreedkhan1975-sys/vehicle-ai-/actions/workflows/qa-enterprise.yml)

**Full-stack React Native (Expo Web + Android/iOS) & Node/Express/MongoDB Automotive Intelligence Cockpit.**

---

## Live Automated QA Results on GitHub

All automated verification runs inside GitHub Actions on every push to `main` and publishes live tables + Excel reports directly under the **[GitHub Actions → Enterprise QA Runs](https://github.com/afreedkhan1975-sys/vehicle-ai-/actions/workflows/qa-enterprise.yml)** tab:

| Suite | Scope | Command | Target |
| :--- | :--- | :--- | :--- |
| **Core Automated QA** | 90 Unit + 90 Validation + 85 Functional API Tests | `node tests/coreTestSuite.js` | `265` Cases |
| **Selenium Headless Chrome** | 14 Responsive UI/UX + 20 Full End-to-End Web Flows | `node tests/selenium/seleniumE2E.js` | `34` Cases |
| **Baseline / Load Test** | 100 Virtual Users continuously for 60 seconds | `node tests/load/baselineLoadTest.js` | `100 VUs · 60s` |
| **Appium Mobile E2E Audit** | Syntax + 18/18 Live Screen Selector Sync Audit | `npm --prefix tests/appium-mobile-e2e run verify` | `18` Mobile Specs |
| **Excel Report Generator** | Multi-sheet Executive Workbook Artifact | `node tests/runAllQa.js` | `.xlsx` Artifact |

---

## Key Features
- **Obsidian Carbon Cockpit UI:** Multi-column responsive command dashboard, calibrated SVG gauges, `⌘K` spotlight command palette, remote vehicle commands, interactive `Nodes` / `Powerflow` chassis schematic, and 1Hz drive-dynamics telemetry strip.
- **Enterprise Authentication:** JWT access + hashed rotating refresh tokens, active session audit & global revocation, 2FA OTP login challenge, account lockout enforcement, and password reset tokens.
- **Real Web Bluetooth & Serial OBD-II:** Live GATT & Classic SPP adapter discovery, ELM327 PID polling (`voltage`, `coolant`, `RPM`, `DTC`), incompatible device notices, and persistent scan reporting.
- **Live Station Radar & Location Engine:** Native device GPS + OpenStreetMap Nominatim reverse/forward geocoding with EV charger reservation and interactive proximity sonar radar.
