import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../src/services/api';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

interface Message {
  id: string;
  role: 'user' | 'ai';
  text: string;
}

export default function AIAssistantScreen() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const history = await api.getAIHistory();
      const msgs: Message[] = [];
      // Reverse to show oldest first
      const sorted = [...history].reverse();
      sorted.forEach((h: any) => {
        msgs.push({ id: h.id + '_u', role: 'user', text: h.user_message });
        msgs.push({ id: h.id + '_a', role: 'ai', text: h.ai_response });
      });
      setMessages(msgs);
    } catch (e) { console.log(e); }
    finally { setLoadingHistory(false); }
  };

  const sendMessage = async () => {
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput('');
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text };
    setMessages(prev => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await api.aiChat(text);
      const aiMsg: Message = { id: Date.now().toString() + '_ai', role: 'ai', text: res.response };
      setMessages(prev => [...prev, aiMsg]);
    } catch (e) {
      const errMsg: Message = { id: Date.now().toString() + '_err', role: 'ai', text: 'Sorry, I could not process your request. Please try again.' };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setSending(false);
    }
  };

  const renderMessage = ({ item }: { item: Message }) => (
    <View testID={`chat-msg-${item.role}`} style={[styles.msgWrap, item.role === 'user' ? styles.userMsgWrap : styles.aiMsgWrap]}>
      {item.role === 'ai' && (
        <View style={styles.aiAvatar}>
          <MaterialCommunityIcons name="robot" size={16} color={COLORS.primary} />
        </View>
      )}
      <View style={[styles.msgBubble, item.role === 'user' ? styles.userBubble : styles.aiBubble]}>
        <Text style={[styles.msgText, item.role === 'user' ? styles.userMsgText : styles.aiMsgText]}>{item.text}</Text>
      </View>
    </View>
  );

  const suggestions = [
    'Best routes for beginners?',
    'Maintenance tips for my Z900',
    'Safety gear recommendations',
    'Night riding tips',
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity testID="ai-back-btn" onPress={() => router.back()} activeOpacity={0.7}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <MaterialCommunityIcons name="robot" size={20} color={COLORS.primary} />
          <Text style={styles.headerTitle}>RIDEE AI</Text>
        </View>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex} keyboardVerticalOffset={0}>
        {loadingHistory ? (
          <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
        ) : messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <MaterialCommunityIcons name="robot-outline" size={48} color={COLORS.primary} />
            <Text style={styles.emptyTitle}>Ridee AI Assistant</Text>
            <Text style={styles.emptyText}>Your personal riding advisor powered by AI</Text>
            <View style={styles.suggestionsWrap}>
              {suggestions.map((s, i) => (
                <TouchableOpacity key={i} testID={`suggestion-${i}`} style={styles.suggestionChip} onPress={() => { setInput(s); }} activeOpacity={0.7}>
                  <Text style={styles.suggestionText}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.chatContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          />
        )}

        <View style={styles.inputWrap}>
          <TextInput
            testID="ai-input"
            style={styles.input}
            placeholder="Ask about rides, safety, routes..."
            placeholderTextColor={COLORS.textTertiary}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={500}
          />
          <TouchableOpacity testID="ai-send-btn" style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]} onPress={sendMessage} disabled={!input.trim() || sending} activeOpacity={0.7}>
            {sending ? (
              <ActivityIndicator size="small" color={COLORS.primaryText} />
            ) : (
              <MaterialCommunityIcons name="send" size={20} color={COLORS.primaryText} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SPACING.m, paddingTop: SPACING.m, paddingBottom: SPACING.s, borderBottomWidth: 1, borderBottomColor: COLORS.borderSubtle },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: SPACING.s },
  headerTitle: { fontSize: 18, fontWeight: '900', color: COLORS.text, letterSpacing: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: SPACING.l },
  emptyTitle: { fontSize: 22, fontWeight: '900', color: COLORS.text, marginTop: SPACING.m },
  emptyText: { fontSize: 14, color: COLORS.textSecondary, marginTop: SPACING.xs, textAlign: 'center' },
  suggestionsWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACING.s, marginTop: SPACING.l },
  suggestionChip: { backgroundColor: COLORS.card, paddingHorizontal: SPACING.m, paddingVertical: SPACING.s, borderRadius: RADIUS.round, borderWidth: 1, borderColor: COLORS.border },
  suggestionText: { fontSize: 13, color: COLORS.textSecondary },
  chatContent: { paddingHorizontal: SPACING.m, paddingTop: SPACING.m, paddingBottom: SPACING.s },
  msgWrap: { marginBottom: SPACING.s },
  userMsgWrap: { alignItems: 'flex-end' },
  aiMsgWrap: { flexDirection: 'row', alignItems: 'flex-end' },
  aiAvatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.primary + '20', justifyContent: 'center', alignItems: 'center', marginRight: SPACING.xs },
  msgBubble: { maxWidth: '80%', paddingHorizontal: SPACING.m, paddingVertical: SPACING.s, borderRadius: RADIUS.l },
  userBubble: { backgroundColor: COLORS.primary, borderBottomRightRadius: RADIUS.s },
  aiBubble: { backgroundColor: COLORS.card, borderBottomLeftRadius: RADIUS.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  msgText: { fontSize: 15, lineHeight: 22 },
  userMsgText: { color: COLORS.primaryText },
  aiMsgText: { color: COLORS.text },
  inputWrap: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: SPACING.m, paddingVertical: SPACING.s, borderTopWidth: 1, borderTopColor: COLORS.borderSubtle, gap: SPACING.s },
  input: { flex: 1, backgroundColor: COLORS.card, borderRadius: RADIUS.l, paddingHorizontal: SPACING.m, paddingVertical: SPACING.s, color: COLORS.text, fontSize: 15, maxHeight: 100, borderWidth: 1, borderColor: COLORS.border },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { opacity: 0.5 },
});
