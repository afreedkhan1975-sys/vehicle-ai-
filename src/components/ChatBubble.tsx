import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ChatBubbleProps {
  message: string;
  isUser?: boolean;
  timestamp?: string;
}

export default function ChatBubble({ message, isUser = false, timestamp }: ChatBubbleProps) {
  return (
    <View style={[styles.wrapper, isUser ? styles.wrapperUser : styles.wrapperAI]}>
      {!isUser && (
        <View style={styles.avatarAI}>
          <Ionicons name="sparkles" size={14} color="#38BDF8" />
        </View>
      )}
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
        <Text style={[styles.message, isUser ? styles.messageUser : styles.messageAI]}>
          {message}
        </Text>
        {timestamp && (
          <Text style={[styles.timestamp, isUser ? styles.tsUser : styles.tsAI]}>{timestamp}</Text>
        )}
      </View>
      {isUser && (
        <View style={styles.avatarUser}>
          <Ionicons name="person" size={14} color="#FFFFFF" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 6, paddingHorizontal: 4 },
  wrapperUser: { justifyContent: 'flex-end' },
  wrapperAI: { justifyContent: 'flex-start' },
  avatarAI: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  avatarUser: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0EA5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  bubble: {
    maxWidth: '75%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleAI: {
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: '#0284C7',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    borderBottomRightRadius: 4,
  },
  message: { fontSize: 14, lineHeight: 20 },
  messageAI: { color: '#F1F5F9' },
  messageUser: { color: '#FFFFFF', fontWeight: '500' },
  timestamp: { fontSize: 10, marginTop: 4 },
  tsAI: { color: '#64748B' },
  tsUser: { color: 'rgba(255,255,255,0.75)' },
});
