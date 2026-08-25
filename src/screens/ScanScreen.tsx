import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator
} from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

export default function ScanScreen({ navigation, route }: any) {

  const { oilDate, mileage, brakes, engine, battery } = route?.params || {};

  const [loading, setLoading] = useState(false);

  const BASE_URL = "http://10.135.159.241:8000";

  const recordVideo = async () => {

    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert("Permission required", "Camera access is needed");
      return;
    }

    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      videoMaxDuration: 30,
      quality: 1,
    });

    if (!result.canceled) {

      const uri = result.assets[0].uri;

      try {

        setLoading(true);

        const formData = new FormData();

        formData.append('file', {
          uri: uri,
          name: 'video.mp4',
          type: 'video/mp4',
        } as any);

        // ✅ Upload video
        await axios.post(`${BASE_URL}/upload/`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        // ✅ GET prediction (correct method)
        const response = await axios.get(`${BASE_URL}/predict/`);

        // ✅ GET LOGGED-IN EMAIL
        const email = await AsyncStorage.getItem("email");

        // ✅ SAVE REPORT
        await axios.post(`${BASE_URL}/save-report/`, {
          email: email,
          score: response.data.score,
          status: response.data.status,
          recommendation: response.data.recommendation,
          date: new Date(),
        });

        setLoading(false);

        navigation.navigate('Result', response.data);

      } catch (error: any) {

        setLoading(false);

        console.log("FULL ERROR:", error);

        Alert.alert(
          "Error",
          error.response?.data?.message || "Upload failed"
        );
      }
    }
  };

  return (
    <View style={styles.container}>

      <Text style={styles.title}>
        📹 Scan Your Vehicle
      </Text>

      <Text style={styles.subtitle}>
        Record a short video of your vehicle
      </Text>

      {loading ? (
        <>
          <ActivityIndicator size="large" color="#22c55e" />
          <Text style={{ color: 'white', marginTop: 10 }}>
            Uploading & Analyzing...
          </Text>
        </>
      ) : (
        <TouchableOpacity
          style={styles.button}
          onPress={recordVideo}
        >
          <Text style={styles.buttonText}>
            Record Video
          </Text>
        </TouchableOpacity>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },

  title: {
    fontSize: 24,
    color: 'white',
    fontWeight: 'bold',
  },

  subtitle: {
    color: '#94a3b8',
    marginTop: 10,
  },

  button: {
    marginTop: 30,
    backgroundColor: '#22c55e',
    padding: 15,
    borderRadius: 10,
  },

  buttonText: {
    color: 'white',
    fontSize: 16,
  },
});