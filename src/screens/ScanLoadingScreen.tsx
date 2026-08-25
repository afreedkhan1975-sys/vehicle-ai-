import React, { useEffect, useRef } from 'react';

import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import Background from '../components/Background';

export default function ScanLoadingScreen({ navigation }: any) {

  const rotateAnim = useRef(
    new Animated.Value(0)
  ).current;

  useEffect(() => {

    Animated.loop(

      Animated.timing(rotateAnim, {

        toValue: 1,
        duration: 2500,
        easing: Easing.linear,
        useNativeDriver: true,

      })

    ).start();

    // AUTO NAVIGATE
    setTimeout(() => {

      navigation.replace('Result');

    }, 4000);

  }, []);

  const rotate = rotateAnim.interpolate({

    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],

  });

  return (

    <Background>

      <View style={styles.container}>

        {/* SCAN ANIMATION */}
        <Animated.View
          style={[
            styles.scanCircle,
            {
              transform: [{ rotate }],
            },
          ]}
        >

          <Ionicons
            name="scan-circle"
            size={120}
            color="#f59e0b"
          />

        </Animated.View>

        {/* TITLE */}
        <Text style={styles.title}>
          AI Vehicle Analysis
        </Text>

        <Text style={styles.subtitle}>
          Scanning engine health, brake condition,
          battery efficiency and AI diagnostics...
        </Text>

        {/* LOADING BOXES */}
        <View style={styles.loadingBox}>
          <Text style={styles.loadingText}>
            ✔ Engine Analysis Complete
          </Text>
        </View>

        <View style={styles.loadingBox}>
          <Text style={styles.loadingText}>
            ✔ Battery Health Processing
          </Text>
        </View>

        <View style={styles.loadingBox}>
          <Text style={styles.loadingText}>
            ✔ AI Risk Prediction Running
          </Text>
        </View>

      </View>

    </Background>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },

  scanCircle: {
    marginBottom: 40,
  },

  title: {
    color: 'white',
    fontSize: 34,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },

  subtitle: {
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
    fontSize: 15,
  },

  loadingBox: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: 18,
    borderRadius: 20,
    marginBottom: 15,
  },

  loadingText: {
    color: 'white',
    fontSize: 15,
  },

});