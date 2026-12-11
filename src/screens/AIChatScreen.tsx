import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  StatusBar, KeyboardAvoidingView, Platform, Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { apiService } from '../services/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeTop } from '../utils/layout';

interface Message {
  id: string;
  text: string;
  isAI: boolean;
  time: string;
}

const INITIAL_MESSAGES: Message[] = [
  {
    id: '1',
    text: 'Hello! I am AeroTwin AI — your enterprise vehicle & fleet intelligence assistant. Ask me anything about vehicle diagnostic health, trip optimization, fuel efficiency, or maintenance schedules.',
    isAI: true,
    time: 'Just now',
  },
];

const QUICK_PROMPTS = [
  'How is my vehicle fleet performing?',
  'Plan an optimal trip route to Bangalore',
  'Provide recommendations to improve fuel efficiency',
  'What maintenance services are upcoming?',
];

export default function AIChatScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeVehicle, setActiveVehicle] = useState<any>(null);
  const scrollRef = useRef<ScrollView>(null);
  const typingAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    (async () => {
      try {
        const [history, vehicles] = await Promise.all([
          apiService.getChatHistory().catch(() => []),
          apiService.getVehicles().catch(() => []),
        ]);
        if (Array.isArray(vehicles) && vehicles.length > 0) {
          setActiveVehicle(vehicles[0]);
        }
        if (Array.isArray(history) && history.length > 0) {
          const mapped: Message[] = history.map((m: any, idx: number) => ({
            id: m._id || String(idx),
            text: m.text,
            isAI: m.role === 'assistant',
            time: m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Saved',
          }));
          setMessages([...INITIAL_MESSAGES, ...mapped]);
        }
      } catch {
        // Keep initial welcome message
      }
    })();
  }, []);

  const handleClearChat = async () => {
    try {
      await apiService.clearChatHistory();
    } catch {}
    setMessages(INITIAL_MESSAGES);
  };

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
        text: 'AeroTwin API Offline\n\nUnable to connect to intelligence server. Please verify local server is online.',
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
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.aiAvatar}>
            <Ionicons name="sparkles" size={18} color="#38BDF8" />
          </View>
          <View>
            <Text style={styles.aiName}>AeroTwin AI Assistant</Text>
            <Text style={styles.aiStatus}>
              {activeVehicle
                ? `● Live Context: ${activeVehicle.name || `${activeVehicle.brand} ${activeVehicle.model}`} (${activeVehicle.overallHealth ?? 90}%)`
                : '● Online — Live Telematics Engine'}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.clearBtn} onPress={handleClearChat}>
          <Ionicons name="refresh-outline" size={18} color="#64748B" />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
        style={{ flex: 1 }}
      >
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
                  <Ionicons name="sparkles" size={14} color="#38BDF8" />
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
                <Ionicons name="sparkles" size={14} color="#38BDF8" />
              </View>
              <View style={[styles.bubble, styles.bubbleAI]}>
                <Animated.Text style={[styles.typingDots, { opacity: typingAnim }]}>
                  Processing query...
                </Animated.Text>
              </View>
            </View>
          )}

          {messages.length < 3 && (
            <View style={styles.quickPromptsWrap}>
              <Text style={styles.quickPromptsTitle}>Suggested Telematics Prompts:</Text>
              <View style={styles.quickPromptsGrid}>
                {QUICK_PROMPTS.map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    style={styles.quickPrompt}
                    onPress={() => sendMessage(prompt)}
                  >
                    <Ionicons name="chatbox-ellipses-outline" size={14} color="#38BDF8" />
                    <Text style={styles.quickPromptText}>{prompt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input Bar */}
        <View style={[styles.inputBar, { paddingBottom: Platform.OS === 'web' ? 12 : Math.max(insets.bottom, 12) }]}>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Ask AeroTwin AI about vehicle telemetry..."
              placeholderTextColor="#64748B"
              multiline
              maxLength={500}
              onSubmitEditing={() => sendMessage()}
              returnKeyType="send"
            />
          </View>
          <TouchableOpacity
            style={styles.sendBtnWrap}
            onPress={() => sendMessage()}
            disabled={!input.trim() || loading}
          >
            <LinearGradient
              colors={input.trim() && !loading ? ['#0EA5E9', '#2563EB'] : ['#1E293B', '#0F172A']}
              style={styles.sendBtnGrad}
            >
              <Ionicons name="send" size={16} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? 16 : 45,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
    backgroundColor: '#0D1526',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  aiAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  aiName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  aiStatus: {
    fontSize: 11,
    color: '#10B981',
    fontWeight: '500',
  },
  clearBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messages: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 14,
  },
  msgRowUser: {
    flexDirection: 'row-reverse',
  },
  msgAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
  },
  bubbleAI: {
    backgroundColor: '#0D1526',
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderBottomLeftRadius: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
  },
  bubbleUser: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
    borderBottomRightRadius: 4,
  },
  bubbleTextAI: {
    fontSize: 14,
    color: '#F8FAFC',
    lineHeight: 20,
  },
  bubbleTextUser: {
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  msgTime: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  typingDots: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '600',
  },
  quickPromptsWrap: {
    marginTop: 12,
  },
  quickPromptsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 10,
  },
  quickPromptsGrid: {
    gap: 8,
  },
  quickPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  quickPromptText: {
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '500',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#0D1526',
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
  },
  inputWrap: {
    flex: 1,
    backgroundColor: '#050811',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    maxHeight: 100,
  },
  input: {
    fontSize: 14,
    color: '#F8FAFC',
    maxHeight: 80,
    outlineStyle: 'none',
  } as any,
  sendBtnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  sendBtnGrad: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
