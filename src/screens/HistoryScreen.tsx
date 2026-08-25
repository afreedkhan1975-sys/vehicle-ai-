import React from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import Background from '../components/Background';

export default function HistoryScreen() {

  const historyData = [

    {
      vehicle: 'BMW M4',
      score: '82%',
      risk: 'LOW RISK',
      date: 'Today',
      color: '#22c55e',
    },

    {
      vehicle: 'Audi RS7',
      score: '74%',
      risk: 'MEDIUM RISK',
      date: 'Yesterday',
      color: '#f59e0b',
    },

    {
      vehicle: 'Tesla Model S',
      score: '91%',
      risk: 'SAFE',
      date: '2 Days Ago',
      color: '#3b82f6',
    },

  ];

  return (

    <Background>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >

        {/* HEADER */}
        <Text style={styles.title}>
          Scan History
        </Text>

        <Text style={styles.subtitle}>
          Previous AI vehicle diagnostics reports
        </Text>

        {/* HISTORY CARDS */}
        {historyData.map((item, index) => (

          <View
            key={index}
            style={styles.card}
          >

            {/* TOP */}
            <View style={styles.topRow}>

              <View>

                <Text style={styles.vehicle}>
                  {item.vehicle}
                </Text>

                <Text style={styles.date}>
                  {item.date}
                </Text>

              </View>

              <Ionicons
                name="car-sport"
                size={32}
                color={item.color}
              />

            </View>

            {/* SCORE */}
            <View style={styles.scoreSection}>

              <View>

                <Text style={styles.label}>
                  Health Score
                </Text>

                <Text style={styles.score}>
                  {item.score}
                </Text>

              </View>

              <View>

                <Text style={styles.label}>
                  AI Risk
                </Text>

                <Text
                  style={[
                    styles.risk,
                    { color: item.color },
                  ]}
                >
                  {item.risk}
                </Text>

              </View>

            </View>

            {/* AI MESSAGE */}
            <View style={styles.aiBox}>

              <Ionicons
                name="sparkles"
                size={22}
                color="#f59e0b"
              />

              <Text style={styles.aiText}>
                AI detected stable performance
                with minor brake wear patterns.
              </Text>

            </View>

          </View>

        ))}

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

  card: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 28,
    padding: 22,
    marginBottom: 20,
  },

  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },

  vehicle: {
    color: 'white',
    fontSize: 22,
    fontWeight: 'bold',
  },

  date: {
    color: '#9ca3af',
    marginTop: 5,
  },

  scoreSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },

  label: {
    color: '#9ca3af',
    marginBottom: 5,
  },

  score: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },

  risk: {
    fontSize: 18,
    fontWeight: 'bold',
  },

  aiBox: {
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },

  aiText: {
    color: 'white',
    marginLeft: 12,
    flex: 1,
    lineHeight: 22,
  },

});