import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  StatusBar, KeyboardAvoidingView, Platform, Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import { apiService } from '../services/api';

interface Message {
  id: string;
  text: string;
  isAI: boolean;
  time: string;
}

const INITIAL_MESSAGES: Message[] = [
  {
    id: '1',
    text: '👋 Hi! I\'m AeroTwin AI — your intelligent vehicle companion. Ask me anything about your vehicle health, trip planning, fuel efficiency, or maintenance schedules!',
    isAI: true,
    time: 'Just now',
  },
];

const QUICK_PROMPTS = [
  '🚗 How is my vehicle fleet doing?',
  '🛣️ Plan a trip to Bangalore',
  '⛽ Tips to save fuel?',
  '🔧 When is my next service?',
  '📊 Analyze my driving patterns',
];

export default function AIChatScreen({ navigation }: any) {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const typingAnim = useRef(new Animated.Value(0)).current;

  const sendMessage = async (text?: string) => {
    const msg = text || input.trim();
    if (!msg) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      text: msg,
      isAI: false,
      time: 'Just now',
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    // Typing animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(typingAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(typingAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
      ])
    ).start();

    try {
      const data = await apiService.sendChatMessage(msg);
      setLoading(false);
      typingAnim.stopAnimation();
      typingAnim.setValue(0);

      const aiMsg: Message = {
        id: Date.now().toString(),
        text: data.reply,
        isAI: true,
        time: 'Just now',
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      setLoading(false);
      typingAnim.stopAnimation();
      typingAnim.setValue(0);

      const errorMsg: Message = {
        id: Date.now().toString(),
        text: '❌ **AeroTwin API Connection Offline**\n\nUnable to connect to the intelligence system. Please ensure the backend server is running locally on port 5000.',
        isAI: true,
        time: 'Just now',
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.aiAvatar}>
            <Text style={styles.aiAvatarIcon}>🤖</Text>
          </View>
          <View>
            <Text style={styles.aiName}>AeroTwin AI</Text>
            <Text style={styles.aiStatus}>● Online — Ready to assist</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.clearBtn} onPress={() => setMessages(INITIAL_MESSAGES)}>
          <Ionicons name="refresh-outline" size={20} color={Colors.textSecondary} />
        </TouchableOpacity>
      </LinearGradient>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* Messages */}
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messages}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((msg) => (
            <View key={msg.id} style={[styles.msgRow, !msg.isAI && styles.msgRowUser]}>
              {msg.isAI && (
                <View style={styles.msgAvatar}>
                  <Text style={{ fontSize: 14 }}>🤖</Text>
                </View>
              )}
              <View
                style={[
                  styles.bubble,
                  msg.isAI ? styles.bubbleAI : styles.bubbleUser,
                ]}
              >
                <Text style={msg.isAI ? styles.bubbleTextAI : styles.bubbleTextUser}>
                  {msg.text}
                </Text>
                <Text style={styles.msgTime}>{msg.time}</Text>
              </View>
            </View>
          ))}

          {loading && (
            <View style={styles.msgRow}>
              <View style={styles.msgAvatar}>
                <Text style={{ fontSize: 14 }}>🤖</Text>
              </View>
              <View style={[styles.bubble, styles.bubbleAI, styles.typingBubble]}>
                <Animated.Text style={[styles.typingDots, { opacity: typingAnim }]}>
                  ●●●
                </Animated.Text>
              </View>
            </View>
          )}

          {/* Quick prompts (only when few messages) */}
          {messages.length < 3 && (
            <View style={styles.quickPromptsWrap}>
              <Text style={styles.quickPromptsTitle}>Try asking:</Text>
              <View style={styles.quickPromptsGrid}>
                {QUICK_PROMPTS.map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    style={styles.quickPrompt}
                    onPress={() => sendMessage(prompt)}
                  >
                    <Text style={styles.quickPromptText}>{prompt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input Bar */}
        <View style={styles.inputBar}>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Ask AeroTwin AI anything..."
              placeholderTextColor={Colors.textMuted}
              multiline
              maxLength={500}
              onSubmitEditing={() => sendMessage()}
              returnKeyType="send"
            />
          </View>
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || loading) && styles.sendBtnDisabled]}
            onPress={() => sendMessage()}
            disabled={!input.trim() || loading}
          >
            <LinearGradient
              colors={input.trim() && !loading ? [Colors.primary, Colors.primaryDark] : [Colors.cardDark, Colors.cardDark]}
              style={styles.sendBtnGrad}
            >
              <Ionicons name="send" size={18} color={input.trim() && !loading ? '#000' : Colors.textMuted} />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 54, paddingBottom: 16,
  },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aiAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.primary + '22', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.primary + '44',
  },
  aiAvatarIcon: { fontSize: 20 },
  aiName: { ...Typography.bodyBold, color: Colors.textPrimary },
  aiStatus: { ...Typography.tiny, color: Colors.success, marginTop: 1 },
  clearBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  messages: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 12 },
  msgRowUser: { flexDirection: 'row-reverse' },
  msgAvatar: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: Colors.primary + '22', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  bubble: {
    maxWidth: '78%', borderRadius: Radius.xl, padding: 12,
    borderWidth: 1,
  },
  bubbleAI: {
    backgroundColor: Colors.card, borderColor: Colors.glassBorder,
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: Colors.primary + '22', borderColor: Colors.primary + '44',
    borderBottomRightRadius: 4,
  },
  bubbleTextAI: { ...Typography.body, color: Colors.textPrimary, lineHeight: 20 },
  bubbleTextUser: { ...Typography.body, color: Colors.textPrimary, lineHeight: 20 },
  msgTime: { ...Typography.tiny, color: Colors.textMuted, marginTop: 6 },
  typingBubble: { paddingVertical: 14 },
  typingDots: { ...Typography.bodyBold, color: Colors.primary, letterSpacing: 4 },
  quickPromptsWrap: { marginTop: 8 },
  quickPromptsTitle: { ...Typography.captionBold, color: Colors.textSecondary, marginBottom: 10 },
  quickPromptsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickPrompt: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.full,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.glassBorder,
  },
  quickPromptText: { ...Typography.caption, color: Colors.textSecondary, fontWeight: '600' },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: Colors.background,
    borderTopWidth: 1, borderTopColor: Colors.glassBorder,
  },
  inputWrap: {
    flex: 1, backgroundColor: Colors.card, borderRadius: Radius.xl,
    paddingHorizontal: 16, paddingVertical: 10,
    borderWidth: 1, borderColor: Colors.glassBorder,
    maxHeight: 120,
  },
  input: { ...Typography.body, color: Colors.textPrimary, maxHeight: 100 },
  sendBtn: { borderRadius: 22, overflow: 'hidden' },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnGrad: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
