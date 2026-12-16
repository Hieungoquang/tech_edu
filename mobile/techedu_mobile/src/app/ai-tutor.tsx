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

import {
  formatRecSeconds,
  useMobileVoiceTutor,
  type VoiceSourceItem,
} from '@/components/ai/useMobileVoiceTutor';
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
  sources?: VoiceSourceItem[];
}

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5];

const SUGGESTION_CARDS = [
  { label: 'Lộ trình học tập', icon: 'graduation-cap' as const, prompt: 'Nên bắt đầu học từ khóa nào?' },
  { label: 'Giải thích bài học', icon: 'file-lines' as const, prompt: 'Giải thích kiến thức trọng tâm của bài học này' },
  { label: 'Đánh giá năng lực', icon: 'clipboard-check' as const, prompt: 'Lộ trình ôn tập và nâng cao kết quả Đánh giá năng lực CNTT' },
  { label: 'Mẹo và thủ thuật', icon: 'lightbulb' as const, prompt: 'Chia sẻ các mẹo và phím tắt Tin học văn phòng hay dùng' },
];

function nowTimeLabel(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function buildWelcomeText(displayName: string, lessonTitle?: string): string {
  if (lessonTitle) {
    return `Xin chào ${displayName}! Mình là Clippy – trợ giảng AI của TechEdu.\n\nBạn đang xem "${lessonTitle}". Bạn có thể nhập câu hỏi hoặc nhấn nút Micro để hỏi trực tiếp bằng giọng nói!`;
  }
  return `Xin chào ${displayName}! Mình là Clippy – trợ giảng AI của TechEdu.\n\nBạn có thể vừa nhập văn bản, vừa hỏi bằng giọng nói và nghe câu trả lời ngay tại đây.`;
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
  const [settingsOpen, setSettingsOpen] = useState(false);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const sendQuestionRef = useRef<(q?: string) => void>(() => {});

  const getConversationHistory = useCallback(() => {
    return messagesRef.current
      .filter((m) => m.id !== 'welcome' && !m.id.startsWith('welcome-') && !m.id.startsWith('err-'))
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 600) }));
  }, []);

  const voiceTutor = useMobileVoiceTutor({
    onTranscriptReady: useCallback((transcript, { autoSend }) => {
      if (autoSend) {
        sendQuestionRef.current(transcript);
      } else {
        setInput((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
        setTimeout(() => inputRef.current?.focus(), 80);
      }
    }, []),
  });

  const voiceTutorRef = useRef(voiceTutor);
  voiceTutorRef.current = voiceTutor;

  const sendQuestion = useCallback(
    async (textToSend?: string) => {
      const q = (textToSend ?? input).trim();
      if (!q || sending) return;

      voiceTutorRef.current.stopSpeaking();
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
          history: getConversationHistory(),
        });
        const reply =
          res?.answer ||
          res?.response ||
          res?.message ||
          'Clippy chưa nhận được câu trả lời từ dịch vụ AI RAG.';
        const sources = Array.isArray((res as { sources?: VoiceSourceItem[] })?.sources)
          ? (res as { sources?: VoiceSourceItem[] }).sources
          : undefined;
        const msgId = `a-${Date.now()}`;
        setMessages((prev) => [
          ...prev,
          { id: msgId, role: 'assistant', text: reply, time: nowTimeLabel(), sources },
        ]);
        if (voiceTutorRef.current.autoSpeak && reply) {
          voiceTutorRef.current.speakMessage(reply, msgId);
        }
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
    [input, sending, contextMode, courseIdNum, lessonIdNum, getConversationHistory]
  );

  sendQuestionRef.current = sendQuestion;

  const resetChat = () => {
    voiceTutor.cancelRecording();
    voiceTutor.stopSpeaking();
    setSettingsOpen(false);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        text: buildWelcomeText(displayName, params.lessonTitle),
        time: nowTimeLabel(),
      },
    ]);
  };

  const statusText = voiceTutor.isListening
    ? 'Đang lắng nghe...'
    : voiceTutor.isProcessing || sending
    ? 'Đang xử lý...'
    : voiceTutor.isSpeaking
    ? 'Đang trả lời bằng giọng nói'
    : voiceTutor.voiceState === 'disconnected'
    ? 'Mất kết nối'
    : 'Sẵn sàng hỗ trợ';

  const statusColor = voiceTutor.isListening
    ? '#DC2626'
    : voiceTutor.isProcessing || sending
    ? '#D97706'
    : voiceTutor.isSpeaking
    ? '#059669'
    : voiceTutor.voiceState === 'disconnected'
    ? '#DC2626'
    : '#16A34A';

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />

      {/* TechEdu Light-Blue / White Unified Header */}
      <View
        style={[
          styles.clippyHeader,
          {
            paddingTop: Math.max(insets.top + 8, 14),
            backgroundColor: isDark ? '#0F2744' : '#EFF6FF',
            borderBottomColor: isDark ? '#1E3A5F' : '#DBEAFE',
          },
        ]}
      >
        <View style={styles.headerInner}>
          <Pressable
            onPress={() => {
              voiceTutor.cancelRecording();
              voiceTutor.stopSpeaking();
              router.back();
            }}
            hitSlop={8}
            style={[styles.headerBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#FFFFFF' }]}
          >
            <FontAwesome6 name="arrow-left" size={15} color={isDark ? '#FFFFFF' : '#0F172A'} solid />
          </Pressable>

          <View style={styles.headerAvatar}>
            <Image
              source={require('@/assets/images/clippy.webp')}
              style={styles.headerAvatarImg}
              contentFit="cover"
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.headerName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Clippy AI</Text>
            <View style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={[styles.statusText, { color: isDark ? '#93C5FD' : '#475569' }]}>{statusText}</Text>
            </View>
          </View>

          <Pressable
            onPress={() => setSettingsOpen((v) => !v)}
            hitSlop={8}
            style={[
              styles.headerBtn,
              { backgroundColor: settingsOpen ? '#DBEAFE' : isDark ? 'rgba(255,255,255,0.1)' : '#FFFFFF' },
            ]}
          >
            <FontAwesome6 name="sliders" size={14} color={isDark ? '#FFFFFF' : '#1D6FB8'} solid />
          </Pressable>

          <Pressable
            onPress={resetChat}
            hitSlop={8}
            style={[styles.headerBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#FFFFFF' }]}
          >
            <FontAwesome6 name="pen-to-square" size={14} color={isDark ? '#FFFFFF' : '#0F172A'} regular />
          </Pressable>
        </View>
      </View>

      {/* Collapsible Voice Settings Drawer */}
      {settingsOpen && (
        <View
          style={[
            styles.settingsDrawer,
            { backgroundColor: theme.surface, borderBottomColor: theme.border },
          ]}
        >
          <View style={styles.settingsInner}>
            <Text style={[styles.settingsLabel, { color: theme.textMuted }]}>Giọng đọc tiếng Việt (100% vi-VN)</Text>
            <View style={styles.pillRow}>
              {voiceTutor.voices.map((v) => {
                const active = voiceTutor.selectedVoice === v.id;
                const isPreviewing =
                  voiceTutor.isSpeaking && voiceTutor.speakingMessageId === `preview:${v.id}`;
                return (
                  <View
                    key={v.id}
                    style={[
                      styles.settingPill,
                      { flexDirection: 'row', alignItems: 'center', gap: 8 },
                      active
                        ? { backgroundColor: '#EFF6FF', borderColor: Palette.primary }
                        : { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                    ]}
                  >
                    <Pressable onPress={() => voiceTutor.setSelectedVoice(v.id)}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? Palette.primary : theme.text }}>
                        {v.label}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => voiceTutor.previewVoice(v.id)} hitSlop={6}>
                      <FontAwesome6
                        name={isPreviewing ? 'stop' : 'volume-high'}
                        size={12}
                        color={isPreviewing ? '#DC2626' : Palette.primary}
                        solid
                      />
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View style={styles.speedRow}>
              <Text style={[styles.settingsLabel, { color: theme.textMuted, marginBottom: 0 }]}>Tốc độ</Text>
              <View style={styles.pillRow}>
                {SPEED_OPTIONS.map((spd) => {
                  const active = voiceTutor.playbackRate === spd;
                  return (
                    <Pressable
                      key={spd}
                      onPress={() => voiceTutor.setPlaybackRate(spd)}
                      style={[
                        styles.speedBtn,
                        active
                          ? { backgroundColor: Palette.primary, borderColor: Palette.primary }
                          : { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                      ]}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                        {spd}x
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.togglesWrap}>
              <Pressable
                onPress={() => voiceTutor.setAutoSpeak(!voiceTutor.autoSpeak)}
                style={styles.toggleRow}
              >
                <FontAwesome6
                  name={voiceTutor.autoSpeak ? 'square-check' : 'square'}
                  size={15}
                  color={voiceTutor.autoSpeak ? Palette.primary : theme.textMuted}
                  solid={voiceTutor.autoSpeak}
                />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.text }}>Tự động đọc trả lời</Text>
              </Pressable>

              <Pressable
                onPress={() => voiceTutor.setContinuousMode(!voiceTutor.continuousMode)}
                style={styles.toggleRow}
              >
                <FontAwesome6
                  name={voiceTutor.continuousMode ? 'square-check' : 'square'}
                  size={15}
                  color={voiceTutor.continuousMode ? Palette.primary : theme.textMuted}
                  solid={voiceTutor.continuousMode}
                />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.text }}>Trò chuyện liên tục</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <View style={styles.wrapper}>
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
                    ? { backgroundColor: '#EFF6FF', borderColor: Palette.primary }
                    : { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: contextMode === 'LESSON' ? '#165996' : theme.text }}>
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
                    ? { backgroundColor: '#EFF6FF', borderColor: Palette.primary }
                    : { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: contextMode === 'COURSE' ? '#165996' : theme.text }}>
                  Cả khóa học
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setContextMode('ALL')}
              style={[
                styles.ctxChip,
                contextMode === 'ALL'
                  ? { backgroundColor: '#EFF6FF', borderColor: Palette.primary }
                  : { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: contextMode === 'ALL' ? '#165996' : theme.text }}>
                Toàn bộ
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Scrollable Unified Conversation Area */}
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
            const isWelcome = item.id === 'welcome' || item.id.startsWith('welcome-');
            const isThisSpeaking = voiceTutor.isSpeaking && voiceTutor.speakingMessageId === item.id;

            return (
              <View
                style={[
                  styles.bubbleRow,
                  isUser ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' },
                ]}
              >
                {!isUser ? (
                  <View style={styles.botAvatar}>
                    <Image
                      source={require('@/assets/images/clippy.webp')}
                      style={styles.botAvatarImg}
                      contentFit="cover"
                    />
                  </View>
                ) : null}
                <View style={{ maxWidth: '82%' }}>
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

                    {!isUser && Array.isArray(item.sources) && item.sources.length > 0 ? (
                      <View style={styles.sourcesWrap}>
                        {item.sources.slice(0, 3).map((src, idx) => (
                          <View key={idx} style={styles.sourceChip}>
                            <Text style={styles.sourceChipText}>
                              {src.sourceTitle || src.title || 'Tài liệu khóa học'}
                              {src.pageNumber ? ` · Tr.${src.pageNumber}` : ''}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: isUser ? 'flex-end' : 'space-between',
                      gap: 10,
                      marginTop: 4,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, color: theme.textMuted }}>{item.time}</Text>
                    {!isUser && !isWelcome ? (
                      <View style={styles.msgAudioTools}>
                        {isThisSpeaking ? (
                          <>
                            <Pressable onPress={voiceTutor.togglePausePlayback} hitSlop={6} style={styles.msgToolBtn}>
                              <FontAwesome6
                                name={voiceTutor.isPlaying ? 'pause' : 'play'}
                                size={11}
                                color={Palette.primary}
                                solid
                              />
                              <Text style={styles.msgToolText}>{voiceTutor.isPlaying ? 'Tạm dừng' : 'Tiếp tục'}</Text>
                            </Pressable>
                            <Pressable onPress={voiceTutor.stopSpeaking} hitSlop={6} style={styles.msgToolBtn}>
                              <FontAwesome6 name="stop" size={11} color="#DC2626" solid />
                              <Text style={[styles.msgToolText, { color: '#DC2626' }]}>Dừng</Text>
                            </Pressable>
                          </>
                        ) : (
                          <Pressable
                            onPress={() => voiceTutor.speakMessage(item.text, item.id)}
                            hitSlop={6}
                            style={styles.msgToolBtn}
                          >
                            <FontAwesome6 name="volume-high" size={11} color={Palette.primary} solid />
                            <Text style={styles.msgToolText}>Nghe</Text>
                          </Pressable>
                        )}
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          }}
          ListFooterComponent={
            <>
              {/* Welcome suggestions inside chat body — auto-hidden once user sends first message */}
              {messages.length <= 1 && !sending ? (
                <View style={[styles.welcomeSuggestCard, { borderColor: isDark ? '#1E3A5F' : '#DBEAFE', backgroundColor: isDark ? '#0F2744' : '#F8FBFF' }]}>
                  <Text style={[styles.welcomeSuggestLabel, { color: theme.textMuted }]}>Gợi ý bắt đầu nhanh</Text>
                  <View style={styles.suggestGrid}>
                    {SUGGESTION_CARDS.map((card) => (
                      <Pressable
                        key={card.label}
                        onPress={() => sendQuestion(card.prompt)}
                        style={({ pressed }) => [
                          styles.suggestCard,
                          {
                            backgroundColor: isDark ? '#173459' : '#FFFFFF',
                            borderColor: isDark ? '#254D7D' : '#BFDBFE',
                            opacity: pressed ? 0.85 : 1,
                          },
                        ]}
                      >
                        <FontAwesome6 name={card.icon} size={13} color={Palette.primary} solid />
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#E0F2FE' : '#1E3A5F' }}>
                          {card.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {sending ? (
                <View style={styles.typingRow}>
                  <ActivityIndicator size="small" color={Palette.primary} />
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>Clippy đang suy nghĩ...</Text>
                </View>
              ) : null}
            </>
          }
        />

        {/* Fixed Unified Bottom Composer */}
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
          {voiceTutor.errorMsg ? (
            <View style={styles.inlineError}>
              <Text style={styles.inlineErrorText}>{voiceTutor.errorMsg}</Text>
              <Pressable onPress={voiceTutor.clearError} hitSlop={6}>
                <FontAwesome6 name="xmark" size={13} color="#B91C1C" solid />
              </Pressable>
            </View>
          ) : null}

          <View
            style={[
              styles.inputBox,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: voiceTutor.isListening ? '#EF4444' : theme.border,
              },
            ]}
          >
            {voiceTutor.isListening ? (
              <View style={styles.recInline}>
                <View style={styles.recTop}>
                  <View style={styles.recLeft}>
                    <View style={styles.recDot} />
                    <Text style={styles.recStatus}>Đang lắng nghe</Text>
                    <Text style={styles.recTimer}>{formatRecSeconds(voiceTutor.recordingSeconds)}</Text>
                  </View>
                  <View style={styles.recWaves}>
                    {[12, 20, 26, 16, 24, 18, 12].map((h, i) => (
                      <View key={i} style={[styles.recBar, { height: h }]} />
                    ))}
                  </View>
                </View>

                <View style={styles.recActions}>
                  <Pressable onPress={voiceTutor.cancelRecording} style={styles.recCancelBtn}>
                    <FontAwesome6 name="xmark" size={12} color="#475569" solid />
                    <Text style={styles.recCancelText}>Hủy</Text>
                  </Pressable>
                  <Pressable onPress={voiceTutor.finishRecording} style={styles.recDoneBtn}>
                    <FontAwesome6 name="check" size={12} color="#FFFFFF" solid />
                    <Text style={styles.recDoneText}>Hoàn tất</Text>
                  </Pressable>
                </View>
              </View>
            ) : voiceTutor.isProcessing ? (
              <View style={styles.recProcessing}>
                <ActivityIndicator size="small" color={Palette.primary} />
                <Text style={styles.recProcessingText}>Đang nhận diện giọng nói tiếng Việt...</Text>
              </View>
            ) : (
              <>
                <TextInput
                  ref={inputRef}
                  value={input}
                  onChangeText={(txt) => {
                    setInput(txt);
                    if (voiceTutor.errorMsg) voiceTutor.clearError();
                  }}
                  placeholder="Nhập câu hỏi hoặc nhấn Micro để nói..."
                  placeholderTextColor={theme.textMuted}
                  multiline
                  style={[styles.input, { color: theme.ink }]}
                />
                <View style={styles.inputBar}>
                  <View style={styles.inputIcons}>
                    {voiceTutor.isSpeaking ? (
                      <Pressable onPress={voiceTutor.stopSpeaking} style={styles.interruptChip}>
                        <FontAwesome6 name="stop" size={11} color="#DC2626" solid />
                        <Text style={styles.interruptChipText}>Ngắt lời AI</Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <View style={styles.inputRight}>
                    <Pressable
                      onPress={voiceTutor.startRecording}
                      disabled={sending}
                      accessibilityLabel="Đặt câu hỏi bằng giọng nói"
                      style={[
                        styles.micBtn,
                        voiceTutor.isSpeaking && { backgroundColor: '#ECFDF5', borderColor: '#6EE7B7' },
                      ]}
                    >
                      <FontAwesome6
                        name="microphone"
                        size={15}
                        color={voiceTutor.isSpeaking ? '#059669' : Palette.primary}
                        solid
                      />
                    </Pressable>

                    <Pressable
                      onPress={() => sendQuestion()}
                      disabled={!input.trim() || sending}
                      style={[
                        styles.sendBtn,
                        { backgroundColor: input.trim() && !sending ? Palette.primary : '#CBD5E1' },
                      ]}
                    >
                      <FontAwesome6 name="paper-plane" size={14} color="#FFFFFF" solid />
                    </Pressable>
                  </View>
                </View>
              </>
            )}
          </View>

          <Text style={[styles.footerNote, { color: theme.textMuted }]}>
            AI có thể sai sót. Hãy đối chiếu với giáo trình chính thức.
          </Text>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  clippyHeader: { borderBottomWidth: 1, paddingBottom: 12, paddingHorizontal: 16 },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 920,
    width: '100%',
    alignSelf: 'center',
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DBEAFE',
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    overflow: 'hidden',
  },
  headerAvatarImg: { width: '100%', height: '100%' },
  headerName: { fontFamily: 'Lexend', fontSize: 15.5, fontWeight: '800' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '600' },

  settingsDrawer: { borderBottomWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  settingsInner: { maxWidth: 920, width: '100%', alignSelf: 'center', gap: 10 },
  settingsLabel: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '700', marginBottom: 4 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  settingPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
  speedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  speedBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
  togglesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingTop: 2 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },

  wrapper: { flex: 1, maxWidth: 920, width: '100%', alignSelf: 'center' },
  contextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    flexWrap: 'wrap',
  },
  ctxChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  listContent: { padding: 16, gap: 12 },
  dateDivider: { alignItems: 'center', marginBottom: 4 },
  dateDividerText: { fontFamily: 'Lexend', fontSize: 11, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  botAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#DBEAFE',
    borderWidth: 1,
    borderColor: '#93C5FD',
    overflow: 'hidden',
  },
  botAvatarImg: { width: '100%', height: '100%' },
  bubble: { borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleText: { fontFamily: 'Lexend', fontSize: 14, lineHeight: 21 },
  sourcesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  sourceChip: { backgroundColor: '#EFF6FF', borderColor: '#DBEAFE', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  sourceChipText: { fontFamily: 'Lexend', fontSize: 10.5, fontWeight: '600', color: '#1D6FB8' },
  msgAudioTools: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  msgToolBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  msgToolText: { fontFamily: 'Lexend', fontSize: 11, fontWeight: '700', color: Palette.primary },

  welcomeSuggestCard: { marginTop: 12, padding: 14, borderRadius: 14, borderWidth: 1, gap: 10 },
  welcomeSuggestLabel: { fontFamily: 'Lexend', fontSize: 12, fontWeight: '700' },
  suggestGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },

  bottomDock: { borderTopWidth: 1, paddingHorizontal: 14, paddingTop: 10 },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: 8,
  },
  inlineErrorText: { flex: 1, fontFamily: 'Lexend', fontSize: 12, color: '#991B1B' },
  inputBox: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
  input: { minHeight: 38, maxHeight: 110, fontFamily: 'Lexend', fontSize: 14.5, lineHeight: 20 },
  inputBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  inputIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  micBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  interruptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  interruptChipText: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '700', color: '#DC2626' },

  recInline: { gap: 10, paddingVertical: 4 },
  recTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  recLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  recDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#EF4444' },
  recStatus: { fontFamily: 'Lexend', fontSize: 12.5, fontWeight: '700', color: '#DC2626' },
  recTimer: { fontFamily: 'Lexend', fontSize: 12, fontWeight: '700', color: '#475569' },
  recWaves: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 26 },
  recBar: { width: 3.5, borderRadius: 999, backgroundColor: '#2B84D8' },
  recActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  recCancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  recCancelText: { fontFamily: 'Lexend', fontSize: 12, fontWeight: '700', color: '#475569' },
  recDoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: Palette.primary,
  },
  recDoneText: { fontFamily: 'Lexend', fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  recProcessing: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  recProcessingText: { fontFamily: 'Lexend', fontSize: 12.5, fontWeight: '600', color: Palette.primary },
  footerNote: { fontFamily: 'Lexend', fontSize: 11, textAlign: 'center', marginTop: 6 },
});
