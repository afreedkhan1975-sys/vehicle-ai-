import React from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import Background from '../components/Background';

export default function ResultScreen({ navigation }: any) {

  return (

    <Background>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >

        {/* HEADER */}
        <Text style={styles.title}>
          AI Vehicle Report
        </Text>

        <Text style={styles.subtitle}>
          Smart diagnostics generated successfully
        </Text>

        {/* HEALTH CARD */}
        <View style={styles.healthCard}>

          <Text style={styles.healthTitle}>
            Vehicle Health Score
          </Text>

          <Text style={styles.healthScore}>
            82%
          </Text>

          <Text style={styles.safeText}>
            SAFE TO DRIVE 🟢
          </Text>

        </View>

        {/* STATUS ROW 1 */}
        <View style={styles.row}>

          <View style={styles.card}>

            <Ionicons
              name="car-sport"
              size={28}
              color="#f59e0b"
            />

            <Text style={styles.cardTitle}>
              Engine
            </Text>

            <Text style={styles.cardValue}>
              Good
            </Text>

          </View>

          <View style={styles.card}>

            <Ionicons
              name="construct"
              size={28}
              color="#ef4444"
            />

            <Text style={styles.cardTitle}>
              Brakes
            </Text>

            <Text style={styles.cardValue}>
              Medium
            </Text>

          </View>

        </View>

        {/* STATUS ROW 2 */}
        <View style={styles.row}>

          <View style={styles.card}>

            <Ionicons
              name="battery-half"
              size={28}
              color="#3b82f6"
            />

            <Text style={styles.cardTitle}>
              Battery
            </Text>

            <Text style={styles.cardValue}>
              92%
            </Text>

          </View>

          <View style={styles.card}>

            <Ionicons
              name="speedometer"
              size={28}
              color="#22c55e"
            />

            <Text style={styles.cardTitle}>
              Mileage
            </Text>

            <Text style={styles.cardValue}>
              12k km
            </Text>

          </View>

        </View>

        {/* AI RECOMMENDATION */}
        <View style={styles.alertCard}>

          <Text style={styles.alertTitle}>
            AI Recommendation
          </Text>

          <Text style={styles.alertText}>
            Brake wear is gradually increasing.
            Schedule maintenance within 7 days
            for optimal safety and performance.
          </Text>

        </View>

        {/* RISK ANALYSIS */}
        <View style={styles.riskCard}>

          <Text style={styles.riskTitle}>
            AI Risk Prediction
          </Text>

          <Text style={styles.riskValue}>
            LOW RISK
          </Text>

          <Text style={styles.riskDesc}>
            Vehicle condition is currently stable.
            No critical issues detected.
          </Text>

        </View>

        {/* BUTTONS */}
        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('Home')}
        >

          <Ionicons
            name="home"
            size={24}
            color="white"
          />

          <Text style={styles.buttonText}>
            Back To Dashboard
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
    paddingBottom: 40,
  },

  title: {
    color: 'white',
    fontSize: 34,
    fontWeight: 'bold',
  },

  subtitle: {
    color: '#9ca3af',
    marginTop: 8,
    marginBottom: 30,
  },

  healthCard: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    padding: 35,
    borderRadius: 30,
    alignItems: 'center',
    marginBottom: 20,
  },

  healthTitle: {
    color: '#9ca3af',
    fontSize: 16,
  },

  healthScore: {
    color: 'white',
    fontSize: 64,
    fontWeight: 'bold',
    marginVertical: 10,
  },

  safeText: {
    color: '#22c55e',
    fontWeight: 'bold',
    fontSize: 16,
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },

  card: {
    width: '48%',
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 22,
    borderRadius: 24,
  },

  cardTitle: {
    color: '#9ca3af',
    marginTop: 12,
    marginBottom: 6,
  },

  cardValue: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },

  alertCard: {
    backgroundColor: 'rgba(245,158,11,0.15)',
    padding: 22,
    borderRadius: 24,
    marginTop: 10,
    marginBottom: 20,
  },

  alertTitle: {
    color: '#f59e0b',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },

  alertText: {
    color: 'white',
    lineHeight: 24,
  },

  riskCard: {
    backgroundColor: 'rgba(34,197,94,0.15)',
    padding: 24,
    borderRadius: 24,
    marginBottom: 30,
  },

  riskTitle: {
    color: '#22c55e',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },

  riskValue: {
    color: 'white',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 10,
  },

  riskDesc: {
    color: '#d1d5db',
    lineHeight: 24,
  },

  button: {
    backgroundColor: '#f59e0b',
    padding: 20,
    borderRadius: 24,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },

  buttonText: {
    color: 'white',
    fontSize: 17,
    fontWeight: 'bold',
    marginLeft: 10,
  },

});