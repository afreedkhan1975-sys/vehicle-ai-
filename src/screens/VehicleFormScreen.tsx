import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import Background from '../components/Background';

export default function VehicleFormScreen({ navigation }: any) {

  const [vehicleName, setVehicleName] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [fuelType, setFuelType] = useState('');

  const startScan = () => {

    if (
      !vehicleName ||
      !model ||
      !year ||
      !fuelType
    ) {
      Alert.alert(
        "Missing Details",
        "Please fill all fields"
      );
      return;
    }

   navigation.navigate('ScanLoading');
  };

  return (

    <Background>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >

        {/* HEADER */}
        <View style={styles.header}>

          <Text style={styles.title}>
            Smart Vehicle Scan
          </Text>

          <Text style={styles.subtitle}>
            Enter vehicle details for AI analysis
          </Text>

        </View>

        {/* VEHICLE CARD */}
        <View style={styles.card}>

          {/* VEHICLE NAME */}
          <Text style={styles.label}>
            Vehicle Name
          </Text>

          <View style={styles.inputBox}>

            <Ionicons
              name="car-sport"
              size={22}
              color="#f59e0b"
            />

            <TextInput
              placeholder="BMW"
              placeholderTextColor="#6b7280"
              style={styles.input}
              value={vehicleName}
              onChangeText={setVehicleName}
            />

          </View>

          {/* MODEL */}
          <Text style={styles.label}>
            Vehicle Model
          </Text>

          <View style={styles.inputBox}>

            <Ionicons
              name="hardware-chip"
              size={22}
              color="#22c55e"
            />

            <TextInput
              placeholder="M4 Competition"
              placeholderTextColor="#6b7280"
              style={styles.input}
              value={model}
              onChangeText={setModel}
            />

          </View>

          {/* YEAR */}
          <Text style={styles.label}>
            Manufacturing Year
          </Text>

          <View style={styles.inputBox}>

            <Ionicons
              name="calendar"
              size={22}
              color="#3b82f6"
            />

            <TextInput
              placeholder="2024"
              placeholderTextColor="#6b7280"
              style={styles.input}
              keyboardType="numeric"
              value={year}
              onChangeText={setYear}
            />

          </View>

          {/* FUEL TYPE */}
          <Text style={styles.label}>
            Fuel Type
          </Text>

          <View style={styles.inputBox}>

            <Ionicons
              name="flash"
              size={22}
              color="#ef4444"
            />

            <TextInput
              placeholder="Petrol / Diesel / EV"
              placeholderTextColor="#6b7280"
              style={styles.input}
              value={fuelType}
              onChangeText={setFuelType}
            />

          </View>

        </View>

        {/* AI BUTTON */}
        <TouchableOpacity
          style={styles.scanButton}
          onPress={startScan}
        >

          <Ionicons
            name="scan"
            size={26}
            color="white"
          />

          <Text style={styles.scanText}>
            Start AI Scan
          </Text>

        </TouchableOpacity>

      </ScrollView>

    </Background>
  );
}

const styles = StyleSheet.create({

  container: {
    padding: 20,
    paddingTop: 60,
  },

  header: {
    marginBottom: 30,
  },

  title: {
    color: 'white',
    fontSize: 34,
    fontWeight: 'bold',
  },

  subtitle: {
    color: '#9ca3af',
    marginTop: 8,
    fontSize: 15,
  },

  card: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 28,
    padding: 22,
  },

  label: {
    color: '#d1d5db',
    marginBottom: 10,
    marginTop: 15,
    fontSize: 15,
  },

  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 18,
    paddingHorizontal: 15,
    marginBottom: 10,
  },

  input: {
    flex: 1,
    color: 'white',
    paddingVertical: 16,
    marginLeft: 12,
    fontSize: 15,
  },

  scanButton: {
    backgroundColor: '#f59e0b',
    marginTop: 30,
    borderRadius: 22,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },

  scanText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 10,
  },

});