import { FontAwesome6 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { AiChatResponse } from '@/types/api';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: AiChatResponse['sources'];
}

const QUICK_PROMPTS = [
  { label: 'Giải thích kiến thức', prompt: 'Hãy giải thích chi tiết các khái niệm trọng tâm trong bài học này.' },
  { label: 'Tóm tắt bài giảng', prompt: 'Tóm tắt ngắn gọn các ý chính cần nhớ của bài học này.' },
  { label: 'Đưa ra ví dụ', prompt: 'Cho mình ví dụ minh họa thực tế cho kiến thức trong bài học này.' },
  { label: 'Tạo câu hỏi ôn tập', prompt: 'Tạo 3 câu hỏi trắc nghiệm ôn tập kèm đáp án dựa trên bài học này.' },
];

export function LessonAiPanel({
  courseId,
  lessonId,
  lessonTitle,
  chapterTitle,
  onClose,
}: {
  courseId: number;
  lessonId: number;
  lessonTitle: string;
  chapterTitle?: string;
  onClose: () => void;
}) {
  const theme = useTheme();
  const listRef = useRef<FlatList<ChatMsg>>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Mình đang hỗ trợ bạn trong bài "${lessonTitle}". Bạn muốn giải thích phần nào hoặc cần tóm tắt, ví dụ hay câu hỏi ôn tập?`,
    },
  ]);

  const sendQuestion = async (rawText?: string) => {
    const q = (rawText ?? input).trim();
    if (!q || sending) return;
    if (!rawText) setInput('');

    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const contextualPrompt = chapterTitle
        ? `[Chương: ${chapterTitle} | Bài: ${lessonTitle}] ${q}`
        : q;
      const res = await mobileApi.askAi(contextualPrompt, {
        courseId,
        lessonId,
        contextMode: 'LESSON',
      });
      const reply = res.answer || 'Không nhận được phản hồi từ AI RAG.';
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply,
          sources: res.sources,
        },
      ]);
    } catch (e: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `Không kết nối được AI RAG Service: ${e instanceof Error ? e.message : 'Lỗi mạng'}`,
        },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.surface, borderLeftColor: theme.border }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient
        colors={['#111111', '#1D6FB8']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}>
        <View style={styles.headerLeft}>
          <FontAwesome6 name="wand-magic-sparkles" size={16} color="#FFFFFF" solid />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Trợ lý AI bài học</Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {lessonTitle}
            </Text>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
          <FontAwesome6 name="xmark" size={16} color="#FFFFFF" solid />
        </Pressable>
      </LinearGradient>

      {/* Quick RAG Prompts */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.quickBar, { borderBottomColor: theme.border }]}
        contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
        {QUICK_PROMPTS.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => sendQuestion(item.prompt)}
            style={({ pressed }) => [
              styles.quickChip,
              {
                backgroundColor: theme.surfaceSoft,
                borderColor: Palette.primaryBorder,
                opacity: pressed ? 0.75 : 1,
              },
            ]}>
            <Text style={styles.quickChipText}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        style={{ flex: 1, backgroundColor: theme.background }}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        renderItem={({ item }) => {
          const isUser = item.role === 'user';
          return (
            <View
              style={[
                styles.msgBubble,
                isUser
                  ? { alignSelf: 'flex-end', backgroundColor: Palette.primary }
                  : {
                      alignSelf: 'flex-start',
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderWidth: 1,
                    },
              ]}>
              <Text style={{ color: isUser ? '#FFFFFF' : theme.text, fontSize: 13.5, lineHeight: 20 }}>
                {item.text}
              </Text>
              {!isUser && Array.isArray(item.sources) && item.sources.length > 0 ? (
                <View style={[styles.sourcesBox, { borderTopColor: theme.border }]}>
                  <Text style={[styles.sourcesTitle, { color: theme.textMuted }]}>
                    Nguồn tham chiếu RAG:
                  </Text>
                  {item.sources.slice(0, 3).map((s: any, idx: number) => (
                    <Text
                      key={`src-${idx}`}
                      style={[styles.sourceItem, { color: Palette.primaryDark }]}
                      numberOfLines={2}>
                      • {typeof s === 'string' ? s : s.title || s.source || `Tài liệu #${idx + 1}`}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          );
        }}
        ListFooterComponent={
          sending ? (
            <View style={styles.typingRow}>
              <ActivityIndicator size="small" color={Palette.primary} />
              <Text style={{ fontSize: 12.5, color: theme.textMuted }}>AI đang tra cứu RAG...</Text>
            </View>
          ) : undefined
        }
      />

      {/* Composer */}
      <View style={[styles.composer, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Hỏi AI về bài học này..."
          placeholderTextColor={theme.textMuted}
          multiline
          style={[
            styles.input,
            {
              color: theme.ink,
              backgroundColor: theme.backgroundElement,
              borderColor: theme.border,
            },
          ]}
        />
        <Pressable
          onPress={() => sendQuestion()}
          disabled={!input.trim() || sending}
          style={[
            styles.sendBtn,
            { backgroundColor: !input.trim() || sending ? theme.backgroundSelected : Palette.primary },
          ]}>
          <FontAwesome6 name="paper-plane" size={14} color="#FFFFFF" solid />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    borderLeftWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 14.5,
    fontWeight: '800',
  },
  headerSub: {
    color: 'rgba(255,255,255,0.82)',
    fontFamily: 'Lexend',
    fontSize: 11.5,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBar: {
    maxHeight: 48,
    borderBottomWidth: 1,
  },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  quickChipText: {
    color: Palette.primaryDark,
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '600',
  },
  msgBubble: {
    maxWidth: '88%',
    borderRadius: Radius.md,
    padding: 11,
  },
  sourcesBox: {
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    gap: 2,
  },
  sourcesTitle: {
    fontFamily: 'Lexend',
    fontSize: 11,
    fontWeight: '700',
  },
  sourceItem: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '600',
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 96,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: 'Lexend',
    fontSize: 13.5,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
