import { FontAwesome6 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

import {
  formatMistakeDate,
  getMistakeDisplayTitle,
  getMistakeStatusMeta,
  getMistakeTypeLabel,
  isWebOnlyOfficeMistake,
  safeParseJsonArray,
  stripHtmlText,
} from './mistakeUtils';

interface MistakeDetailPanelProps {
  detail: Record<string, any> | null;
  loading?: boolean;
  error?: string | null;
  onRetryLoad?: () => void;
  onExplainUpdated: (explanation: Record<string, any>) => void;
  onRetryQuestion: (mistakeId: number) => void;
  onClose?: () => void;
  showCloseButton?: boolean;
}

export function MistakeDetailPanel({
  detail,
  loading,
  error,
  onRetryLoad,
  onExplainUpdated,
  onRetryQuestion,
  onClose,
  showCloseButton,
}: MistakeDetailPanelProps) {
  const theme = useTheme();
  const router = useRouter();

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);

  // Follow-up AI chat inside mistake detail
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);

  if (loading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={Palette.primary} />
        <Text style={[styles.mutedText, { color: theme.textSecondary, marginTop: 10 }]}>
          Đang tải chi tiết lỗi sai...
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerBox}>
        <FontAwesome6 name="circle-exclamation" size={28} color="#DC2626" solid />
        <Text style={[styles.mutedText, { color: theme.text, marginTop: 8, textAlign: 'center' }]}>
          {error}
        </Text>
        {onRetryLoad ? (
          <Pressable style={[styles.primaryBtn, { marginTop: 12 }]} onPress={onRetryLoad}>
            <Text style={styles.primaryBtnText}>Thử lại</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (!detail?.mistake) {
    return (
      <View style={styles.centerBox}>
        <FontAwesome6 name="book-open" size={28} color={theme.textMuted} solid />
        <Text style={[styles.mutedText, { color: theme.textSecondary, marginTop: 10, textAlign: 'center' }]}>
          Chọn một lỗi sai trong danh sách để xem phân tích chi tiết và hướng dẫn AI.
        </Text>
      </View>
    );
  }

  const m = detail.mistake;
  const qd = detail.questionDetail as Record<string, any> | null;
  const evidences: Record<string, any>[] = detail.evidences || [];
  const occurrences: Record<string, any>[] = detail.occurrences || [];
  const aiExp = detail.aiExplanation as Record<string, any> | null;

  const statusMeta = getMistakeStatusMeta(m.status);
  const webOnlyOffice = isWebOnlyOfficeMistake(m);
  const displayTitle = getMistakeDisplayTitle(m);
  const typeLabel = getMistakeTypeLabel(m.mistakeType, m.domain);
  const subjectLabel = m.subjectName || qd?.subjectName || 'Chưa phân loại';

  const latestEvidence = evidences[0] || null;
  const questionText = stripHtmlText(qd?.content || latestEvidence?.questionContent || m.shortDescription);
  const options: Record<string, any>[] = qd?.options || [];
  const answerDisclosed = qd ? Boolean(qd.answerDisclosed) : !Boolean(latestEvidence?.answerDisclosed === false);
  const selectedText = qd?.selectedAnswerText || latestEvidence?.selectedAnswer || '';
  const correctText = qd?.correctAnswerText || latestEvidence?.correctAnswer || '';
  const relatedLessons = safeParseJsonArray<{ lessonId?: number; courseId?: number; title?: string }>(
    aiExp?.relatedLessonsJson
  );

  const handleExplainAi = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await mobileApi.explainMistakeWithAi(m.id);
      if (res?.explanation) {
        onExplainUpdated(res.explanation);
      } else {
        setAiError('Không nhận được phản hồi phân tích từ AI.');
      }
    } catch (e: any) {
      setAiError(e?.message || 'Không thể kết nối dịch vụ AI. Vui lòng thử lại.');
    } finally {
      setAiLoading(false);
    }
  };

  const handlePushToPath = () => {
    Alert.alert(
      'Đưa vào lộ trình học tập',
      `Xác nhận thêm đề xuất ôn tập "${displayTitle}" vào lộ trình học tập cá nhân hóa của bạn?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          onPress: async () => {
            setPushLoading(true);
            try {
              const res = await mobileApi.pushMistakeToLearningPath(m.id);
              Alert.alert(
                res?.success ? 'Thành công' : 'Thông báo',
                res?.message || 'Đã cập nhật đề xuất vào lộ trình học tập.'
              );
            } catch (e: any) {
              Alert.alert('Lỗi', e?.message || 'Không thể gửi đề xuất vào lộ trình.');
            } finally {
              setPushLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleSendFollowUp = async (presetPrompt?: string) => {
    const msg = (presetPrompt ?? chatInput).trim();
    if (!msg || chatSending) return;
    if (!presetPrompt) setChatInput('');

    setChatMessages((prev) => [...prev, { role: 'user', text: msg }]);
    setChatSending(true);
    try {
      const contextLines = [
        `[Ngữ cảnh lỗi sai Sổ tay học tập]`,
        `- Chủ đề: ${displayTitle}`,
        `- Môn học: ${subjectLabel}`,
        qd?.questionId ? `- questionId: ${qd.questionId}` : '',
        qd?.subjectId ? `- subjectId: ${qd.subjectId}` : '',
        qd?.topicId ? `- topicId: ${qd.topicId}` : '',
        questionText ? `- Câu hỏi: ${questionText}` : '',
        selectedText ? `- Đáp án học viên đã chọn: ${selectedText}` : '',
        answerDisclosed && correctText ? `- Đáp án đúng: ${correctText}` : '- Đáp án đúng: [Chưa công bố]',
        `[Yêu cầu: Giải thích rõ ràng, không tự ý thay đổi đáp án chuẩn, chỉ nhận định dựa trên dữ liệu câu hỏi.]`,
        `Câu hỏi tiếp theo của học viên: ${msg}`,
      ]
        .filter(Boolean)
        .join('\n');

      const res = await mobileApi.askAi(contextLines);
      const reply = res?.answer || 'AI chưa có phản hồi cho câu hỏi này.';
      setChatMessages((prev) => [...prev, { role: 'ai', text: reply }]);
    } catch (e: any) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'ai', text: `Lỗi kết nối AI: ${e?.message || 'Vui lòng thử lại sau.'}` },
      ]);
    } finally {
      setChatSending(false);
    }
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.badgeRow}>
            <View style={[styles.pill, { backgroundColor: '#F0F7FF', borderColor: '#7CC4FA' }]}>
              <Text style={[styles.pillText, { color: '#165996' }]}>{subjectLabel}</Text>
            </View>
            <View style={[styles.pill, { backgroundColor: statusMeta.bg, borderColor: statusMeta.border }]}>
              <Text style={[styles.pillText, { color: statusMeta.color }]}>{statusMeta.label}</Text>
            </View>
            <View style={[styles.pill, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <Text style={[styles.pillText, { color: theme.textSecondary }]}>{typeLabel}</Text>
            </View>
          </View>
          <Text style={[styles.title, { color: theme.text }]}>{displayTitle}</Text>
        </View>
        {showCloseButton && onClose ? (
          <Pressable
            onPress={onClose}
            style={[styles.iconCloseBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
          >
            <FontAwesome6 name="xmark" size={16} color={theme.text} solid />
          </Pressable>
        ) : null}
      </View>

      {/* Metrics row */}
      <View style={[styles.metaStrip, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
        <View style={styles.metaItem}>
          <FontAwesome6 name="rotate-left" size={13} color="#1D6FB8" solid />
          <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>
            Sai <Text style={{ fontWeight: '800', color: theme.text }}>{m.occurrenceCount ?? 1}</Text> lần
          </Text>
        </View>
        <View style={styles.metaItem}>
          <FontAwesome6 name="check-double" size={13} color="#16A34A" solid />
          <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>
            Đúng liên tiếp:{' '}
            <Text style={{ fontWeight: '800', color: theme.text }}>{m.correctReviewStreak ?? 0}/2</Text>
          </Text>
        </View>
        {m.lastOccurredAt ? (
          <View style={styles.metaItem}>
            <FontAwesome6 name="clock" size={13} color={theme.textMuted} solid />
            <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>
              {formatMistakeDate(m.lastOccurredAt)}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Web-only notice for desktop Office practical */}
      {webOnlyOffice ? (
        <View style={styles.webNotice}>
          <FontAwesome6 name="desktop" size={15} color="#B45309" solid />
          <Text style={styles.webNoticeText}>
            Lỗi thực hành phần mềm văn phòng trên máy tính chỉ hỗ trợ làm lại trực tiếp trên trình duyệt Web. Bạn vẫn có thể xem phân tích AI và ôn lý thuyết tại đây.
          </Text>
        </View>
      ) : null}

      {/* Question & Options */}
      <View style={[styles.sectionCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
        <Text style={[styles.sectionHeading, { color: theme.textSecondary }]}>CÂU HỎI GỐC</Text>
        <Text style={[styles.questionText, { color: theme.text }]}>
          {questionText || 'Chưa có nội dung câu hỏi chi tiết.'}
        </Text>

        {options.length > 0 ? (
          <View style={{ gap: 8, marginTop: 12 }}>
            {options.map((opt) => {
              const isSelected = Boolean(opt.selected);
              const isCorrect = answerDisclosed && Boolean(opt.isCorrect);
              const isWrongSelected = isSelected && answerDisclosed && !isCorrect;

              let bg: string = theme.surface;
              let border: string = theme.border;
              let textColor: string = theme.text;
              let iconName: 'circle-check' | 'circle-xmark' | null = null;
              let iconColor: string = theme.textMuted;
              let tagText = '';

              if (isCorrect) {
                bg = '#F0FDF4';
                border = '#86EFAC';
                textColor = '#14532D';
                iconName = 'circle-check';
                iconColor = '#16A34A';
                tagText = isSelected ? 'Đáp án đúng (Bạn chọn)' : 'Đáp án đúng';
              } else if (isWrongSelected || (isSelected && !answerDisclosed)) {
                bg = '#FEF2F2';
                border = '#FCA5A5';
                textColor = '#7F1D1D';
                iconName = 'circle-xmark';
                iconColor = '#DC2626';
                tagText = 'Bạn đã chọn';
              }

              return (
                <View key={String(opt.id)} style={[styles.optionBox, { backgroundColor: bg, borderColor: border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                    <Text style={[styles.optionLetter, { color: textColor }]}>{opt.letter}.</Text>
                    <Text style={[styles.optionContent, { color: textColor }]}>{stripHtmlText(opt.content)}</Text>
                    {iconName ? <FontAwesome6 name={iconName} size={16} color={iconColor} solid /> : null}
                  </View>
                  {tagText ? (
                    <Text style={[styles.optionTag, { color: iconColor }]}>{tagText}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={{ gap: 8, marginTop: 12 }}>
            {selectedText ? (
              <View style={[styles.answerSummaryBox, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
                <FontAwesome6 name="circle-xmark" size={14} color="#DC2626" solid />
                <Text style={{ flex: 1, fontSize: 13.5, color: '#7F1D1D', fontWeight: '600' }}>
                  Bạn đã chọn: {selectedText}
                </Text>
              </View>
            ) : null}
            {answerDisclosed && correctText ? (
              <View style={[styles.answerSummaryBox, { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' }]}>
                <FontAwesome6 name="circle-check" size={14} color="#16A34A" solid />
                <Text style={{ flex: 1, fontSize: 13.5, color: '#14532D', fontWeight: '600' }}>
                  Đáp án đúng: {correctText}
                </Text>
              </View>
            ) : !answerDisclosed ? (
              <Text style={{ fontSize: 12.5, color: theme.textMuted, fontStyle: 'italic' }}>
                Bài đánh giá gốc chưa công bố đáp án chính thức.
              </Text>
            ) : null}
          </View>
        )}

        {qd?.officialExplanation ? (
          <View style={[styles.officialExpBox, { borderColor: '#7CC4FA', backgroundColor: '#F0F7FF' }]}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#134878' }}>Giải thích từ ngân hàng câu hỏi:</Text>
            <Text style={{ fontSize: 13, color: '#431407', marginTop: 4, lineHeight: 19 }}>
              {stripHtmlText(qd.officialExplanation)}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionGrid}>
        <Pressable
          style={[styles.primaryBtn, aiLoading && { opacity: 0.7 }]}
          onPress={handleExplainAi}
          disabled={aiLoading}
        >
          <FontAwesome6 name="wand-magic-sparkles" size={14} color="#FFFFFF" solid />
          <Text style={styles.primaryBtnText}>
            {aiLoading ? 'Đang phân tích...' : aiExp ? 'Phân tích lại AI' : 'Giải thích AI'}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.secondaryBtn, { borderColor: Palette.primary, backgroundColor: '#F0F7FF' }]}
          onPress={() => setChatOpen((v) => !v)}
        >
          <FontAwesome6 name="comments" size={14} color="#1D6FB8" solid />
          <Text style={[styles.secondaryBtnText, { color: '#165996' }]}>Hỏi AI</Text>
        </Pressable>

        {!webOnlyOffice ? (
          <Pressable
            style={[styles.secondaryBtn, { borderColor: '#2563EB', backgroundColor: '#EFF6FF' }]}
            onPress={() => onRetryQuestion(m.id)}
          >
            <FontAwesome6 name="rotate-right" size={14} color="#2563EB" solid />
            <Text style={[styles.secondaryBtnText, { color: '#1D4ED8' }]}>Làm lại câu hỏi</Text>
          </Pressable>
        ) : null}

        <Pressable
          style={[styles.secondaryBtn, { borderColor: theme.border, backgroundColor: theme.surface }]}
          onPress={handlePushToPath}
          disabled={pushLoading}
        >
          <FontAwesome6 name="route" size={14} color={theme.text} solid />
          <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
            {pushLoading ? 'Đang gửi...' : 'Đưa vào lộ trình'}
          </Text>
        </Pressable>
      </View>

      {/* AI Error */}
      {aiError ? (
        <View style={[styles.aiErrorBox]}>
          <Text style={{ color: '#991B1B', fontSize: 13, flex: 1 }}>{aiError}</Text>
          <Pressable onPress={handleExplainAi} style={styles.retryChip}>
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}

      {/* AI + RAG Explanation Card */}
      {aiExp ? (
        <View style={[styles.aiCard, { borderColor: '#7CC4FA', backgroundColor: '#F0F7FF' }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <FontAwesome6 name="wand-magic-sparkles" size={14} color="#1D6FB8" solid />
              <Text style={{ fontWeight: '800', fontSize: 14.5, color: '#134878' }}>
                Phân tích từ Trợ lý AI &amp; RAG
              </Text>
            </View>
            {Number(aiExp.ragSourcesCount || 0) > 0 ? (
              <View style={styles.ragBadge}>
                <Text style={styles.ragBadgeText}>{aiExp.ragSourcesCount} nguồn RAG</Text>
              </View>
            ) : null}
          </View>

          {aiExp.summaryText ? (
            <Text style={styles.aiBody}>{aiExp.summaryText}</Text>
          ) : null}

          {aiExp.verifiedCause ? (
            <View style={styles.aiSubBlock}>
              <Text style={styles.aiSubTitle}>Nguyên nhân xác thực</Text>
              <Text style={styles.aiBody}>{aiExp.verifiedCause}</Text>
            </View>
          ) : null}

          {aiExp.aiHypothesis ? (
            <View style={styles.aiSubBlock}>
              <Text style={styles.aiSubTitle}>Nhận định tham khảo thêm</Text>
              <Text style={styles.aiBody}>{aiExp.aiHypothesis}</Text>
            </View>
          ) : null}

          {aiExp.knowledgeToReinforce ? (
            <View style={styles.aiSubBlock}>
              <Text style={styles.aiSubTitle}>Kiến thức cần củng cố</Text>
              <Text style={styles.aiBody}>{aiExp.knowledgeToReinforce}</Text>
            </View>
          ) : null}

          {aiExp.exampleText ? (
            <View style={styles.aiSubBlock}>
              <Text style={styles.aiSubTitle}>Ví dụ minh họa</Text>
              <Text style={styles.aiBody}>{aiExp.exampleText}</Text>
            </View>
          ) : null}

          {aiExp.remediationGuide ? (
            <View style={styles.aiSubBlock}>
              <Text style={styles.aiSubTitle}>Hướng dẫn khắc phục</Text>
              <Text style={styles.aiBody}>{aiExp.remediationGuide}</Text>
            </View>
          ) : null}

          {relatedLessons.length > 0 ? (
            <View style={{ marginTop: 10, gap: 6 }}>
              <Text style={styles.aiSubTitle}>Bài giảng &amp; tài liệu liên quan (RAG)</Text>
              {relatedLessons.map((lesson, idx) => (
                <Pressable
                  key={`rl-${lesson.lessonId ?? idx}`}
                  style={styles.lessonLinkRow}
                  onPress={() => {
                    if (lesson.courseId) {
                      router.push({
                        pathname: '/course/[id]',
                        params: {
                          id: String(lesson.courseId),
                          ...(lesson.lessonId ? { lessonId: String(lesson.lessonId) } : {}),
                        },
                      });
                    }
                  }}
                >
                  <FontAwesome6 name="book-open-reader" size={13} color="#1D6FB8" solid />
                  <Text style={styles.lessonLinkText} numberOfLines={2}>
                    {lesson.title || `Bài giảng #${lesson.lessonId}`}
                  </Text>
                  <FontAwesome6 name="chevron-right" size={12} color="#134878" solid />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Follow-up Chat AI Panel */}
      {chatOpen ? (
        <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: '#7CC4FA' }]}>
          <Text style={[styles.sectionHeading, { color: '#165996' }]}>HỎI TIẾP TRỢ LÝ AI</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {[
              'Tại sao đáp án của mình sai?',
              'Cho mình một câu hỏi ôn tập tương tự',
              'Tóm tắt mẹo ghi nhớ nhanh',
            ].map((chip) => (
              <Pressable key={chip} style={styles.promptChip} onPress={() => handleSendFollowUp(chip)}>
                <Text style={styles.promptChipText}>{chip}</Text>
              </Pressable>
            ))}
          </View>

          {chatMessages.map((msg, i) => (
            <View
              key={`cm-${i}`}
              style={[
                styles.chatMsg,
                msg.role === 'user'
                  ? { alignSelf: 'flex-end', backgroundColor: '#1D6FB8' }
                  : { alignSelf: 'flex-start', backgroundColor: theme.surfaceSoft, borderWidth: 1, borderColor: theme.border },
              ]}
            >
              <Text style={{ fontSize: 13.5, lineHeight: 19, color: msg.role === 'user' ? '#FFFFFF' : theme.text }}>
                {msg.text}
              </Text>
            </View>
          ))}

          {chatSending ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6 }}>
              <ActivityIndicator size="small" color={Palette.primary} />
              <Text style={{ fontSize: 12.5, color: theme.textSecondary }}>AI đang trả lời...</Text>
            </View>
          ) : null}

          <View style={styles.chatInputRow}>
            <TextInput
              value={chatInput}
              onChangeText={setChatInput}
              placeholder="Đặt câu hỏi về lỗi sai này..."
              placeholderTextColor={theme.textMuted}
              style={[styles.chatInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}
              onSubmitEditing={() => handleSendFollowUp()}
            />
            <Pressable
              style={[styles.chatSendBtn, chatSending && { opacity: 0.6 }]}
              onPress={() => handleSendFollowUp()}
              disabled={chatSending}
            >
              <FontAwesome6 name="paper-plane" size={14} color="#FFFFFF" solid />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Occurrences History */}
      {occurrences.length > 0 ? (
        <View style={[styles.sectionCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
          <Pressable
            onPress={() => setShowHistory((v) => !v)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Text style={[styles.sectionHeading, { color: theme.textSecondary, marginBottom: 0 }]}>
              LỊCH SỬ TRẢ LỜI SAI ({occurrences.length})
            </Text>
            <FontAwesome6 name={showHistory ? 'chevron-up' : 'chevron-down'} size={13} color={theme.textMuted} solid />
          </Pressable>
          {showHistory ? (
            <View style={{ gap: 8, marginTop: 10 }}>
              {occurrences.slice(0, 8).map((occ, idx) => (
                <View
                  key={`occ-${occ.id ?? idx}`}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                >
                  <Text style={{ flex: 1, fontSize: 13, color: theme.text }} numberOfLines={1}>
                    {occ.sourceTitle || 'Bài đánh giá'}
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>{formatMistakeDate(occ.occurredAt)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  mutedText: { fontFamily: 'Lexend', fontSize: 14, lineHeight: 20 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  pillText: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '700' },
  title: { fontFamily: 'Lexend', fontSize: 18, fontWeight: '800', lineHeight: 25 },
  iconCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaLabel: { fontFamily: 'Lexend', fontSize: 12.5 },
  webNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    marginBottom: 12,
  },
  webNoticeText: { flex: 1, fontFamily: 'Lexend', fontSize: 12.5, lineHeight: 18, color: '#78350F', fontWeight: '600' },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  sectionHeading: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.6, marginBottom: 8 },
  questionText: { fontFamily: 'Lexend', fontSize: 15, lineHeight: 22, fontWeight: '600' },
  optionBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  optionLetter: { fontFamily: 'Lexend', fontSize: 14, fontWeight: '800', minWidth: 20 },
  optionContent: { flex: 1, fontFamily: 'Lexend', fontSize: 14, lineHeight: 20 },
  optionTag: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '700', marginLeft: 28 },
  answerSummaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  officialExpBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Palette.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Lexend', fontSize: 13.5 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryBtnText: { fontWeight: '700', fontFamily: 'Lexend', fontSize: 13 },
  aiErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    marginBottom: 12,
  },
  retryChip: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  aiCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  ragBadge: {
    backgroundColor: '#1D6FB8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  ragBadgeText: { color: '#FFFFFF', fontFamily: 'Lexend', fontSize: 11, fontWeight: '700' },
  aiSubBlock: { marginTop: 10 },
  aiSubTitle: { fontFamily: 'Lexend', fontSize: 12.5, fontWeight: '800', color: '#134878', marginBottom: 3 },
  aiBody: { fontFamily: 'Lexend', fontSize: 13.5, lineHeight: 20, color: '#1E293B' },
  lessonLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BAE0FD',
  },
  lessonLinkText: { flex: 1, fontFamily: 'Lexend', fontSize: 13, fontWeight: '700', color: '#0F385E' },
  promptChip: {
    backgroundColor: '#F0F7FF',
    borderColor: '#7CC4FA',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  promptChipText: { fontFamily: 'Lexend', fontSize: 12, fontWeight: '600', color: '#165996' },
  chatMsg: {
    maxWidth: '88%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 8,
  },
  chatInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 },
  chatInput: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: 'Lexend',
    fontSize: 13.5,
  },
  chatSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
