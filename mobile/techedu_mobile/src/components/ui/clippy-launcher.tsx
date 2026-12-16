import { FontAwesome6 } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useVoiceSearch } from '@/components/ai/useVoiceSearch';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useOptionalSettings } from '@/context/SettingsContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: any[];
}

const DEFAULT_SUGGESTIONS = [
  'Nên bắt đầu học từ khóa nào?',
  'Làm sao tham gia lớp học trực tuyến?',
  'Lộ trình ôn thi chứng chỉ MOS',
  'Hàm VLOOKUP và XLOOKUP khác nhau thế nào?',
];

function buildWelcome(name: string, contextTitle?: string): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: 'assistant',
    text: contextTitle
      ? `Chào ${name}! Mình là Clippy – trợ lý AI của TechEdu.\n\nBạn đang học bài "${contextTitle}". Cần mình giải thích kiến thức, tóm tắt bài giảng, đưa ra ví dụ hay tạo câu hỏi ôn tập không?`
      : `Chào mừng ${name} quay trở lại, hôm nay bạn làm gì?\n\nMình là Clippy – trợ lý học tập AI của TechEdu. Mình có thể giúp bạn:\n• Giải thích kiến thức bài học, Word/Excel/PowerPoint, lập trình\n• Phân tích câu làm sai trong bài thi\n• Gợi ý mẹo ôn thi chứng chỉ MOS, IC3\n\nBạn cần hỗ trợ gì nào?`,
  };
}

export function ClippyFloatingLauncher({
  courseId,
  lessonId,
  contextTitle,
  bottomOffset,
}: {
  courseId?: number;
  lessonId?: number;
  contextTitle?: string;
  bottomOffset?: number;
} = {}) {
  const theme = useTheme();
  const { user } = useAuth();
  const settings = useOptionalSettings();
  const clippyPrefs = settings?.clippyPrefs ?? { visible: true, autoGreet: false, lessonSuggestions: true };
  const { isTablet, width, height } = useResponsive();

  const displayName = user?.fullName || user?.userName || 'bạn';
  const firstName = displayName.split(' ').slice(-1)[0];

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showBubble, setShowBubble] = useState(clippyPrefs.autoGreet);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    buildWelcome(displayName, contextTitle),
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const suggestions =
    lessonId && clippyPrefs.lessonSuggestions
      ? [
          'Giải thích kiến thức bài học này',
          'Tóm tắt bài giảng ngắn gọn',
          'Đưa ra ví dụ minh họa thực tế',
          'Tạo 3 câu hỏi ôn tập cho bài này',
        ]
      : DEFAULT_SUGGESTIONS;

  const [bob] = useState(() => new Animated.Value(0));
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const isDark = settings?.resolvedColorScheme === 'dark';

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -5, duration: 1500, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [bob]);

  const toggleOpen = () => {
    setShowBubble(false);
    setIsOpen((prev) => !prev);
  };

  const resetChat = () => {
    setMessages([buildWelcome(displayName, contextTitle)]);
  };

  const sendQuestion = async (textToSend?: string) => {
    const q = (textToSend ?? input).trim();
    if (!q || sending) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const res = await mobileApi.askAi(q, {
        courseId,
        lessonId,
        contextMode: lessonId ? 'LESSON' : courseId ? 'COURSE' : 'ALL',
      });
      const reply =
        res?.answer ||
        res?.response ||
        res?.message ||
        'Clippy chưa nhận được câu trả lời từ dịch vụ AI RAG. Hãy kiểm tra dịch vụ Python AI đang chạy.';
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply, sources: res?.sources },
      ]);
    } catch (e: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `⚠️ ${e instanceof Error ? e.message : 'Không thể kết nối tới Clippy AI.'}`,
        },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const panelWidth = isTablet
    ? Math.min(isExpanded ? 540 : 400, width - 48)
    : Math.min(360, width - 24);
  const panelHeight = isTablet
    ? Math.min(isExpanded ? height - 150 : 540, height - 140)
    : Math.min(480, height - 180);

  const { listening, voiceHint, voiceError, clearVoiceMessages, toggleVoiceSearch } = useVoiceSearch({
    currentInput: input,
    inputRef,
    onTranscriptUpdate: setInput,
    onFinalSubmit: (spoken) => sendQuestion(spoken),
  });

  useEffect(() => {
    setShowBubble(clippyPrefs.autoGreet);
  }, [clippyPrefs.autoGreet]);

  if (!clippyPrefs.visible) {
    return null;
  }

  return (
    <KeyboardAvoidingView
      pointerEvents="box-none"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[
        styles.launcher,
        {
          bottom: bottomOffset ?? (isTablet ? 20 : 74),
          right: isTablet ? 22 : 12,
        },
      ]}>
      {/* Floating Corner Chat Window (.clippy-panel) */}
      {isOpen ? (
        <View
          style={[
            styles.panel,
            {
              width: panelWidth,
              height: panelHeight,
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}>
          {/* Pastel Orange Header matching Web AiChatWidget */}
          <View
            style={[
              styles.panelHeader,
              {
                backgroundColor: isDark ? '#291A0E' : '#FFF6EC',
                borderBottomWidth: 1,
                borderBottomColor: isDark ? '#0F385E' : '#F1E4D6',
              },
            ]}>
            <View style={[styles.headerAvatar, { borderColor: '#FDE68A', backgroundColor: '#FEF3C7' }]}>
              <Image
                source={require('@/assets/images/clippy.webp')}
                style={styles.headerAvatarImg}
                contentFit="cover"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerName, { color: isDark ? '#FFFFFF' : '#111827' }]} numberOfLines={1}>
                Clippy · Trợ giảng AI
              </Text>
              <View style={styles.statusRow}>
                <View style={styles.statusDot} />
                <Text style={[styles.statusText, { color: isDark ? '#7CC4FA' : '#64748B' }]}>Trực tuyến 24/7</Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              {isTablet ? (
                <Pressable
                  onPress={() => setIsExpanded((v) => !v)}
                  accessibilityLabel={isExpanded ? 'Thu gọn' : 'Phóng to'}
                  hitSlop={6}
                  style={[styles.headerBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : '#FFFFFF' }]}>
                  <FontAwesome6
                    name={
                      isExpanded
                        ? 'down-left-and-up-right-to-center'
                        : 'up-right-and-down-left-from-center'
                    }
                    size={13}
                    color={isDark ? '#FFFFFF' : '#111827'}
                    solid
                  />
                </Pressable>
              ) : null}

              <Pressable
                onPress={resetChat}
                accessibilityLabel="Làm mới"
                hitSlop={6}
                style={[styles.headerBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : '#FFFFFF' }]}>
                <FontAwesome6 name="arrows-rotate" size={13} color={isDark ? '#FFFFFF' : '#111827'} solid />
              </Pressable>

              <Pressable
                onPress={() => setIsOpen(false)}
                accessibilityLabel="Đóng cửa sổ AI"
                hitSlop={6}
                style={[styles.headerBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : '#FFFFFF' }]}>
                <FontAwesome6 name="xmark" size={15} color={isDark ? '#FFFFFF' : '#111827'} solid />
              </Pressable>
            </View>
          </View>

          {/* Messages */}
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            style={{ flex: 1, backgroundColor: theme.background }}
            contentContainerStyle={styles.msgList}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const isUser = item.role === 'user';
              return (
                <View
                  style={[
                    styles.msgRow,
                    isUser ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' },
                  ]}>
                  {!isUser ? (
                    <View style={[styles.botAvatar, { borderColor: theme.border }]}>
                      <Image
                        source={require('@/assets/images/clippy.webp')}
                        style={styles.botAvatarImg}
                        contentFit="cover"
                      />
                    </View>
                  ) : null}
                  <View
                    style={[
                      styles.msgBubble,
                      isUser
                        ? { backgroundColor: Palette.primary }
                        : {
                            backgroundColor: theme.surface,
                            borderWidth: 1,
                            borderColor: theme.border,
                          },
                    ]}>
                    <Text
                      style={[
                        styles.msgText,
                        { color: isUser ? '#FFFFFF' : theme.text },
                      ]}>
                      {item.text}
                    </Text>
                    {!isUser && Array.isArray(item.sources) && item.sources.length > 0 ? (
                      <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: theme.border }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                          Nguồn tham chiếu:
                        </Text>
                        {item.sources.slice(0, 3).map((s: any, sIdx: number) => (
                          <Text key={`s-${sIdx}`} style={{ fontSize: 11, color: '#1D6FB8', fontWeight: '600' }} numberOfLines={2}>
                            • {typeof s === 'string' ? s : s.title || s.source || `Tài liệu #${sIdx + 1}`}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            }}
            ListFooterComponent={
              <>
                {sending ? (
                  <View style={styles.typingRow}>
                    <ActivityIndicator size="small" color="#4A9DEC" />
                    <Text style={{ color: theme.textMuted, fontSize: 12.5 }}>
                      Clippy đang suy nghĩ...
                    </Text>
                  </View>
                ) : null}

                {messages.length <= 1 ? (
                  <View style={styles.suggestWrap}>
                    <Text style={[styles.suggestLabel, { color: theme.textMuted }]}>
                      Gợi ý câu hỏi:
                    </Text>
                    <View style={styles.suggestList}>
                      {suggestions.map((s) => (
                        <Pressable
                          key={s}
                          onPress={() => sendQuestion(s)}
                          style={({ pressed }) => [
                            styles.suggestChip,
                            {
                              backgroundColor: theme.surface,
                              borderColor: '#BAE0FD',
                              opacity: pressed ? 0.78 : 1,
                            },
                          ]}>
                          <Text style={styles.suggestText}>{s}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </>
            }
          />

          {/* Composer with Voice Search */}
          <View
            style={[
              styles.composer,
              {
                backgroundColor: theme.surface,
                borderTopColor: theme.border,
                flexDirection: 'column',
                alignItems: 'stretch',
                gap: 6,
              },
            ]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={toggleVoiceSearch}
                accessibilityLabel="Tìm kiếm bằng giọng nói"
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor: listening ? '#FEE2E2' : theme.backgroundElement,
                    borderWidth: 1,
                    borderColor: listening ? '#FCA5A5' : theme.border,
                  },
                ]}>
                <FontAwesome6
                  name={listening ? 'stop' : 'microphone'}
                  size={14}
                  color={listening ? '#DC2626' : Palette.primary}
                  solid
                />
              </Pressable>
              <TextInput
                ref={inputRef}
                value={input}
                onChangeText={(txt) => {
                  setInput(txt);
                  clearVoiceMessages();
                }}
                placeholder={listening ? 'Đang nghe...' : 'Hỏi Clippy về bài học...'}
                placeholderTextColor={theme.textMuted}
                onSubmitEditing={() => sendQuestion()}
                style={[
                  styles.input,
                  {
                    color: theme.ink,
                    backgroundColor: theme.backgroundElement,
                    borderColor: listening ? '#DC2626' : theme.border,
                  },
                ]}
              />
              <Pressable
                onPress={() => sendQuestion()}
                disabled={!input.trim() || sending}
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor:
                      !input.trim() || sending ? theme.backgroundSelected : Palette.primary,
                  },
                ]}>
                <FontAwesome6 name="paper-plane" size={14} color="#FFFFFF" solid />
              </Pressable>
            </View>
            {listening ? (
              <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: '600', textAlign: 'center' }}>
                Đang nghe... Nói xong sẽ tự động gửi câu hỏi!
              </Text>
            ) : voiceError ? (
              <Text style={{ fontSize: 11, color: '#DC2626', textAlign: 'center' }}>{voiceError}</Text>
            ) : voiceHint ? (
              <Text style={{ fontSize: 11, color: '#165996', textAlign: 'center' }}>{voiceHint}</Text>
            ) : null}
          </View>
        </View>
      ) : showBubble ? (
        /* Warm yellow greeting bubble when closed */
        <View style={styles.bubble}>
          <Pressable
            onPress={() => setShowBubble(false)}
            hitSlop={10}
            style={styles.bubbleClose}>
            <FontAwesome6 name="xmark" size={13} color="#8A7A3A" solid />
          </Pressable>
          <Text style={styles.bubbleText}>
            Chào <Text style={{ fontWeight: '800' }}>{firstName}</Text>! Mình là{' '}
            <Text style={{ fontWeight: '800' }}>Clippy</Text> – cần mình giải thích bài học hay mẹo
            thi chứng chỉ không?
          </Text>
          <View style={styles.bubbleActions}>
            <Pressable
              onPress={toggleOpen}
              style={({ pressed }) => [
                styles.bubbleBtn,
                { opacity: pressed ? 0.8 : 1 },
              ]}>
              <FontAwesome6 name="comments" size={12} color="#6B5A12" regular />
              <Text style={styles.bubbleBtnText}>Hỏi Clippy ngay</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Bobbing Clippy Mascot Toggle Button */}
      <Animated.View style={{ transform: [{ translateY: isOpen ? 0 : bob }] }}>
        <Pressable
          onPress={toggleOpen}
          accessibilityLabel={isOpen ? 'Đóng trợ lý AI Clippy' : 'Mở trợ lý AI Clippy'}
          style={({ pressed }) => [
            styles.mascotBtn,
            isOpen && { backgroundColor: '#111111' },
            {
              opacity: pressed ? 0.9 : 1,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            },
          ]}>
          {isOpen ? (
            <FontAwesome6 name="chevron-down" size={22} color="#FFFFFF" solid />
          ) : (
            <Image
              source={require('@/assets/images/clippy.webp')}
              style={styles.mascotImg}
              contentFit="cover"
            />
          )}
          {!isOpen && showBubble ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>1</Text>
            </View>
          ) : null}
        </Pressable>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  launcher: {
    position: 'absolute',
    alignItems: 'flex-end',
    gap: 10,
    zIndex: 60,
  },
  panel: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.24,
        shadowRadius: 28,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  panelHeader: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#C7D2FE',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
    overflow: 'hidden',
  },
  headerAvatarImg: {
    width: '100%',
    height: '100%',
  },
  headerName: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  statusText: {
    color: 'rgba(255,255,255,0.9)',
    fontFamily: 'Lexend',
    fontSize: 11,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgList: {
    padding: 12,
    gap: 10,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 7,
  },
  botAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: '#C7D2FE',
    overflow: 'hidden',
  },
  botAvatarImg: {
    width: '100%',
    height: '100%',
  },
  msgBubble: {
    maxWidth: '83%',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
  },
  msgText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    lineHeight: 20,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 6,
    marginLeft: 35,
  },
  suggestWrap: {
    marginTop: 10,
    gap: 6,
  },
  suggestLabel: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '600',
  },
  suggestList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  suggestText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '600',
    color: '#1D6FB8',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    height: 40,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: 14,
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
  // Speech bubble
  bubble: {
    maxWidth: 270,
    backgroundColor: '#FFFBEA',
    borderWidth: 1.5,
    borderColor: '#F5D77A',
    borderRadius: 16,
    paddingTop: 12,
    paddingBottom: 12,
    paddingLeft: 14,
    paddingRight: 28,
    marginRight: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.14,
        shadowRadius: 16,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  bubbleClose: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: 2,
  },
  bubbleText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    lineHeight: 19,
    color: '#3F3A1E',
  },
  bubbleActions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  bubbleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9C95A',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  bubbleBtnText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '700',
    color: '#6B5A12',
  },
  mascotBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#E0EFFE',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#111111',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.22,
        shadowRadius: 10,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  mascotImg: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 10.5,
    fontWeight: '800',
  },
});
