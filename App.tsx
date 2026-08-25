import React from 'react';
import { Platform } from 'react-native';
import AppNavigator from './src/navigation/AppNavigator';

if (Platform.OS === 'web') {
  const fontLink = document.createElement('link');
  fontLink.rel = 'stylesheet';
  fontLink.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap';
  document.head.appendChild(fontLink);
}

export default function App() {
  return <AppNavigator />;
}