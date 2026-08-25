import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography, Radius } from '../theme';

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
          <Text style={styles.avatarText}>🤖</Text>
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
          <Text style={styles.avatarText}>👤</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 6, paddingHorizontal: 4 },
  wrapperUser: { justifyContent: 'flex-end' },
  wrapperAI:   { justifyContent: 'flex-start' },
  avatarAI: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: Colors.secondary + '30',
    alignItems: 'center', justifyContent: 'center', marginRight: 8,
  },
  avatarUser: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: Colors.primary + '30',
    alignItems: 'center', justifyContent: 'center', marginLeft: 8,
  },
  avatarText: { fontSize: 14 },
  bubble: {
    maxWidth: '72%',
    borderRadius: Radius.xl,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  bubbleAI: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  message: { ...Typography.body, lineHeight: 20 },
  messageAI:   { color: Colors.textPrimary },
  messageUser: { color: '#000', fontWeight: '500' },
  timestamp: { ...Typography.tiny, marginTop: 4 },
  tsAI:   { color: Colors.textMuted },
  tsUser: { color: 'rgba(0,0,0,0.5)' },
});
