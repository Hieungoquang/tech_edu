import { FontAwesome6 } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useVoiceSearch } from '@/components/ai/useVoiceSearch';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  time: string;
}

const SUGGESTION_CARDS = [
  {
    label: 'Lộ trình học tập',
    icon: 'graduation-cap' as const,
    prompt: 'Nên bắt đầu học từ khóa nào?',
  },
  {
    label: 'Giải thích bài học',
    icon: 'file-lines' as const,
    prompt: 'Giải thích kiến thức trọng tâm của bài học này',
  },
  {
    label: 'Đánh giá năng lực',
    icon: 'clipboard-check' as const,
    prompt: 'Lộ trình ôn tập và nâng cao kết quả Đánh giá năng lực CNTT',
  },
  {
    label: 'Mẹo và thủ thuật',
    icon: 'lightbulb' as const,
    prompt: 'Chia sẻ các mẹo và phím tắt Tin học văn phòng hay dùng',
  },
];

function nowTimeLabel(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function buildWelcomeText(displayName: string, lessonTitle?: string): string {
  if (lessonTitle) {
    return `Xin chào ${displayName}! Mình là Clippy – trợ giảng AI của TechEdu.\n\nBạn đang xem "${lessonTitle}". Mình có thể tóm tắt kiến thức trọng tâm, giải thích phần khó hoặc tạo câu hỏi ôn tập giúp bạn!`;
  }
  return `Xin chào ${displayName}! Mình là Clippy – trợ giảng AI của TechEdu.\n\nMình có thể giúp bạn giải thích bài giảng, tra cứu kiến thức Word/Excel/PowerPoint và ôn tập đánh giá năng lực. Bạn muốn học gì hôm nay?`;
}

export default function AiTutorScreen() {
  const params = useLocalSearchParams<{
    courseId?: string;
    lessonId?: string;
    lessonTitle?: string;
  }>();
  const theme = useTheme();
  const { resolvedColorScheme } = useSettings();
  const isDark = resolvedColorScheme === 'dark';
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const listRef = useRef<FlatList<ChatMessage>>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const displayName = user?.fullName || user?.userName || 'bạn';
  const courseIdNum = params.courseId ? Number(params.courseId) : undefined;
  const lessonIdNum = params.lessonId ? Number(params.lessonId) : undefined;

  const [contextMode, setContextMode] = useState<'LESSON' | 'COURSE' | 'ALL'>(
    lessonIdNum ? 'LESSON' : courseIdNum ? 'COURSE' : 'ALL'
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: buildWelcomeText(displayName, params.lessonTitle),
      time: nowTimeLabel(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const sendQuestion = useCallback(
    async (textToSend?: string) => {
      const q = (textToSend ?? input).trim();
      if (!q || sending) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: q,
        time: nowTimeLabel(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setSending(true);

      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);

      try {
        const res = await mobileApi.askAi(q, {
          courseId: contextMode !== 'ALL' ? courseIdNum : undefined,
          lessonId: contextMode === 'LESSON' ? lessonIdNum : undefined,
          contextMode,
        });
        const reply =
          res?.answer ||
          res?.response ||
          res?.message ||
          'Clippy chưa nhận được câu trả lời từ dịch vụ AI RAG. Hãy kiểm tra dịch vụ Python AI đang chạy.';
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: reply, time: nowTimeLabel() },
        ]);
      } catch (e: unknown) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: `Không thể kết nối tới Clippy AI: ${e instanceof Error ? e.message : 'Vui lòng thử lại.'}`,
            time: nowTimeLabel(),
          },
        ]);
      } finally {
        setSending(false);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
      }
    },
    [input, sending, contextMode, courseIdNum, lessonIdNum]
  );

  const { listening, voiceHint, voiceError, clearVoiceMessages, toggleVoiceSearch } = useVoiceSearch({
    currentInput: input,
    inputRef,
    onTranscriptUpdate: setInput,
    onFinalSubmit: (spoken) => sendQuestion(spoken),
  });

  const resetChat = () => {
    clearVoiceMessages();
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        text: buildWelcomeText(displayName, params.lessonTitle),
        time: nowTimeLabel(),
      },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />

      {/* Pastel Orange Clippy Header matching fe_web .clippy-header */}
      <View
        style={[
          styles.clippyHeader,
          {
            paddingTop: Math.max(insets.top + 8, 16),
            backgroundColor: isDark ? '#291A0E' : '#FFF6EC',
            borderBottomColor: isDark ? '#7C2D12' : '#F1E4D6',
          },
        ]}
      >
        <View style={styles.headerInner}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            style={[styles.headerBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#FFFFFF' }]}
          >
            <FontAwesome6 name="arrow-left" size={16} color={isDark ? '#FFFFFF' : '#111827'} solid />
          </Pressable>

          <View style={styles.headerAvatar}>
            <Image
              source={require('@/assets/images/clippy.webp')}
              style={styles.headerAvatarImg}
              contentFit="cover"
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.headerName, { color: isDark ? '#FFFFFF' : '#111827' }]}>
              Clippy · Trợ giảng AI TechEdu
            </Text>
            <View style={styles.statusRow}>
              <View style={styles.statusDot} />
              <Text style={[styles.statusText, { color: isDark ? '#FDBA74' : '#64748B' }]}>
                Trực tuyến · Hỗ trợ 24/7
              </Text>
            </View>
          </View>

          <Pressable
            onPress={resetChat}
            hitSlop={8}
            style={[styles.headerBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#FFFFFF' }]}
          >
            <FontAwesome6 name="arrows-rotate" size={15} color={isDark ? '#FFFFFF' : '#111827'} solid />
          </Pressable>
        </View>
      </View>

      <View style={styles.wrapper}>
        {/* Context Mode Switcher matching Web */}
        {courseIdNum || lessonIdNum ? (
          <View
            style={[
              styles.contextBar,
              { backgroundColor: theme.surfaceSoft, borderBottomColor: theme.border },
            ]}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>Phạm vi:</Text>
            {lessonIdNum ? (
              <Pressable
                onPress={() => setContextMode('LESSON')}
                style={[
                  styles.ctxChip,
                  contextMode === 'LESSON'
                    ? { backgroundColor: '#FFF7ED', borderColor: Palette.primary }
                    : { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: contextMode === 'LESSON' ? '#C2410C' : theme.text }}>
                  Bài học này
                </Text>
              </Pressable>
            ) : null}
            {courseIdNum ? (
              <Pressable
                onPress={() => setContextMode('COURSE')}
                style={[
                  styles.ctxChip,
                  contextMode === 'COURSE'
                    ? { backgroundColor: '#FFF7ED', borderColor: Palette.primary }
                    : { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: contextMode === 'COURSE' ? '#C2410C' : theme.text }}>
                  Cả khóa học
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setContextMode('ALL')}
              style={[
                styles.ctxChip,
                contextMode === 'ALL'
                  ? { backgroundColor: '#FFF7ED', borderColor: Palette.primary }
                  : { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: contextMode === 'ALL' ? '#C2410C' : theme.text }}>
                Toàn bộ
              </Text>
            </Pressable>
          </View>
        ) : null}

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.dateDivider}>
              <Text style={[styles.dateDividerText, { color: theme.textMuted, backgroundColor: theme.surfaceSoft }]}>
                Hôm nay
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isUser = item.role === 'user';
            return (
              <View
                style={[
                  styles.bubbleRow,
                  isUser ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' },
                ]}
              >
                {!isUser ? (
                  <View style={[styles.botAvatar, { borderColor: '#FDE68A', backgroundColor: '#FEF3C7' }]}>
                    <Image
                      source={require('@/assets/images/clippy.webp')}
                      style={styles.botAvatarImg}
                      contentFit="cover"
                    />
                  </View>
                ) : null}
                <View style={{ maxWidth: '80%' }}>
                  <View
                    style={[
                      styles.bubble,
                      isUser
                        ? { backgroundColor: Palette.primary }
                        : {
                            backgroundColor: theme.surface,
                            borderWidth: 1,
                            borderColor: theme.border,
                          },
                    ]}
                  >
                    <Text style={[styles.bubbleText, { color: isUser ? '#FFFFFF' : theme.text }]}>
                      {item.text}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 10.5,
                      color: theme.textMuted,
                      marginTop: 3,
                      textAlign: isUser ? 'right' : 'left',
                    }}
                  >
                    {item.time}
                  </Text>
                </View>
              </View>
            );
          }}
          ListFooterComponent={
            sending ? (
              <View style={styles.typingRow}>
                <ActivityIndicator size="small" color={Palette.primary} />
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>Clippy đang suy nghĩ...</Text>
              </View>
            ) : undefined
          }
        />

        {/* Suggestion Cards + Composer matching Web */}
        <View
          style={[
            styles.bottomDock,
            {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}
        >
          {messages.length <= 1 ? (
            <View style={styles.suggestGrid}>
              {SUGGESTION_CARDS.map((card) => (
                <Pressable
                  key={card.label}
                  onPress={() => sendQuestion(card.prompt)}
                  style={({ pressed }) => [
                    styles.suggestCard,
                    {
                      backgroundColor: isDark ? '#291A0E' : '#FFF7ED',
                      borderColor: isDark ? '#7C2D12' : '#FED7AA',
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <FontAwesome6 name={card.icon} size={13} color="#EA580C" solid />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#FDBA74' : '#9A3412' }}>
                    {card.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View
            style={[
              styles.inputBox,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: listening ? '#DC2626' : theme.border,
              },
            ]}
          >
            <TextInput
              ref={inputRef}
              value={input}
              onChangeText={(txt) => {
                setInput(txt);
                clearVoiceMessages();
              }}
              placeholder={
                listening ? 'Đang nghe... hãy nói câu hỏi của bạn' : 'Hỏi Clippy về bài học của bạn...'
              }
              placeholderTextColor={theme.textMuted}
              multiline
              style={[styles.input, { color: theme.ink }]}
            />
            <View style={styles.inputBar}>
              <View style={styles.inputIcons}>
                {/* Voice Search Button */}
                <Pressable
                  onPress={toggleVoiceSearch}
                  accessibilityLabel="Tìm kiếm bằng giọng nói"
                  style={[
                    styles.iconBtn,
                    listening
                      ? { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }
                      : { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <FontAwesome6
                    name={listening ? 'stop' : 'microphone'}
                    size={14}
                    color={listening ? '#DC2626' : Palette.primary}
                    solid
                  />
                </Pressable>

                {/* Quick Sample Prompt */}
                <Pressable
                  onPress={() => {
                    setInput(SUGGESTION_CARDS[0].prompt);
                    inputRef.current?.focus();
                  }}
                  style={[styles.iconBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                >
                  <FontAwesome6 name="lightbulb" size={14} color={theme.textSecondary} regular />
                </Pressable>
              </View>

              <Pressable
                onPress={() => sendQuestion()}
                disabled={!input.trim() || sending}
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor: !input.trim() || sending ? theme.backgroundSelected : Palette.primary,
                  },
                ]}
              >
                <FontAwesome6 name="paper-plane" size={14} color="#FFFFFF" solid />
              </Pressable>
            </View>
          </View>

          {listening ? (
            <Text style={[styles.voiceStatus, { color: '#DC2626' }]}>
              Đang nghe... Nói xong sẽ tự động gửi câu hỏi!
            </Text>
          ) : voiceError ? (
            <Text style={[styles.voiceStatus, { color: '#DC2626' }]}>{voiceError}</Text>
          ) : voiceHint ? (
            <Text style={[styles.voiceStatus, { color: '#C2410C' }]}>{voiceHint}</Text>
          ) : (
            <Text style={[styles.footerNote, { color: theme.textMuted }]}>
              AI có thể sai sót. Hãy đối chiếu với giáo trình chính thức.
            </Text>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  clippyHeader: {
    borderBottomWidth: 1,
    paddingBottom: 12,
    paddingHorizontal: 16,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    maxWidth: 920,
    width: '100%',
    alignSelf: 'center',
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    overflow: 'hidden',
  },
  headerAvatarImg: { width: '100%', height: '100%' },
  headerName: { fontSize: 15.5, fontWeight: '800' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#16A34A' },
  statusText: { fontSize: 12, fontWeight: '600' },

  wrapper: { flex: 1, maxWidth: 920, width: '100%', alignSelf: 'center' },
  contextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  ctxChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  listContent: { padding: 16, paddingBottom: 20, gap: 12 },
  dateDivider: { alignItems: 'center', marginBottom: 4 },
  dateDividerText: {
    fontSize: 11.5,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  botAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    overflow: 'hidden',
  },
  botAvatarImg: { width: '100%', height: '100%' },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleText: { fontSize: 14.5, lineHeight: 21 },
  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },

  bottomDock: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  suggestGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  suggestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  inputBox: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
  },
  input: {
    minHeight: 38,
    maxHeight: 110,
    fontSize: 14.5,
    lineHeight: 20,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  inputIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceStatus: { fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: 6 },
  footerNote: { fontSize: 11, textAlign: 'center', marginTop: 6 },
});
