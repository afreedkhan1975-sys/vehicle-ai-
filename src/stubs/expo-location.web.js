// Stub for expo-location on web platform.
// Web uses navigator.geolocation directly — this stub is never called at runtime.
module.exports = {
  requestForegroundPermissionsAsync: async () => ({ status: 'denied' }),
  getCurrentPositionAsync: async () => { throw new Error('Use navigator.geolocation on web'); },
  Accuracy: { Balanced: 3, High: 4, Highest: 5, Low: 2, Lowest: 1 },
};
