import { FontAwesome6 } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Palette, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

import { safeParseJsonArray, stripHtmlText } from './mistakeUtils';

interface SmartReviewModalProps {
  visible: boolean;
  subjects: string[];
  initialMistakeId?: number | null;
  onClose: () => void;
  onCompleted: () => void;
}

const REVIEW_MODES = [
  { key: 'HIGH_FREQUENCY', label: 'Ưu tiên sai nhiều lần', icon: 'fire' as const, desc: 'Tập trung các lỗi lặp lại nhiều nhất' },
  { key: 'RECENT', label: 'Lỗi sai gần đây', icon: 'clock' as const, desc: 'Ôn lại những câu vừa làm sai mới nhất' },
  { key: 'BY_SUBJECT', label: 'Ôn theo môn học', icon: 'book' as const, desc: 'Chọn riêng một môn học cần củng cố' },
  { key: 'COMPREHENSIVE', label: 'Ôn tập tổng hợp', icon: 'layer-group' as const, desc: 'Kết hợp theo mức độ ưu tiên' },
];

const QUESTION_COUNTS: { key: number | 'ALL'; label: string }[] = [
  { key: 5, label: '5 câu' },
  { key: 10, label: '10 câu' },
  { key: 20, label: '20 câu' },
  { key: 'ALL', label: 'Tất cả' },
];

export function SmartReviewModal({
  visible,
  subjects,
  initialMistakeId,
  onClose,
  onCompleted,
}: SmartReviewModalProps) {
  const theme = useTheme();

  const [step, setStep] = useState<'CONFIG' | 'QUIZ' | 'RESULT'>('CONFIG');
  const [mode, setMode] = useState<string>('HIGH_FREQUENCY');
  const [selectedSubject, setSelectedSubject] = useState<string>(subjects[0] || 'ALL');
  const [count, setCount] = useState<number | 'ALL'>(5);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [session, setSession] = useState<Record<string, any> | null>(null);
  const [items, setItems] = useState<Record<string, any>[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [resultData, setResultData] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    if (!visible) return;
    setAnswers({});
    setResultData(null);
    setSession(null);
    setItems([]);
    if (subjects.length > 0 && !subjects.includes(selectedSubject)) {
      setSelectedSubject(subjects[0]);
    }
    if (initialMistakeId) {
      startSession({ mistakeId: initialMistakeId, count: 1 });
    } else {
      setStep('CONFIG');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialMistakeId]);

  const startSession = async (override?: { mistakeId?: number; count?: number | 'ALL' }) => {
    setLoading(true);
    try {
      const res = await mobileApi.createMistakeReviewSession({
        mode,
        subjectName: mode === 'BY_SUBJECT' ? selectedSubject : undefined,
        count: override?.count ?? count,
        mistakeId: override?.mistakeId,
      });
      const sess = res?.session;
      const list = Array.isArray(res?.items) ? res.items : [];
      if (!sess || list.length === 0) {
        Alert.alert('Thông báo', 'Không có câu hỏi trắc nghiệm phù hợp để tạo phiên ôn tập.');
        if (override?.mistakeId) onClose();
        return;
      }
      setSession(sess);
      setItems(list);
      setStep('QUIZ');
    } catch (e: any) {
      Alert.alert('Không thể tạo phiên ôn tập', e?.message || 'Vui lòng thử lại.');
      if (override?.mistakeId) onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!session?.id) return;
    setSubmitting(true);
    try {
      const res = await mobileApi.submitMistakeReviewSession(session.id, answers);
      setResultData(res);
      setStep('RESULT');
      onCompleted();
    } catch (e: any) {
      Alert.alert('Lỗi nộp bài', e?.message || 'Không thể nộp phiên ôn tập.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalItems = items.length;
  const answeredCount = items.filter((it) => Boolean(answers[String(it.id)]?.trim())).length;

  const resultSession = resultData?.session;
  const resultItems: Record<string, any>[] = resultData?.items || items;
  const feedbacks: Record<string, any>[] = resultData?.itemFeedbacks || [];
  const correctNum = Number(resultSession?.correctItems ?? 0);
  const totalNum = Number(resultSession?.totalItems ?? resultItems.length);
  const wrongNum = Math.max(0, totalNum - correctNum);
  const score10 = totalNum > 0 ? Math.round((correctNum * 100) / totalNum) / 10 : 0;
  const resolvedNum = Number(resultSession?.resolvedMistakesCount ?? 0);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {/* Top Bar */}
          <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, { color: theme.text }]}>
                {step === 'CONFIG'
                  ? 'Cấu hình phiên ôn tập thông minh'
                  : step === 'QUIZ'
                    ? session?.title || 'Đang ôn tập lỗi sai'
                    : 'Kết quả phiên ôn tập'}
              </Text>
              {step === 'QUIZ' ? (
                <Text style={{ fontSize: 12.5, color: theme.textSecondary, marginTop: 2 }}>
                  Đã trả lời {answeredCount}/{totalItems} câu · Đúng 2 lần liên tiếp sẽ khắc phục lỗi
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
            >
              <FontAwesome6 name="xmark" size={16} color={theme.text} solid />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={Palette.primary} />
              <Text style={{ color: theme.textSecondary, marginTop: 10 }}>Đang chuẩn bị câu hỏi ôn tập...</Text>
            </View>
          ) : step === 'CONFIG' ? (
            <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
              <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>CHẾ ĐỘ ÔN TẬP</Text>
              <View style={{ gap: 8, marginBottom: 16 }}>
                {REVIEW_MODES.map((m) => {
                  const active = mode === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => setMode(m.key)}
                      style={[
                        styles.modeCard,
                        {
                          backgroundColor: active ? '#F0F7FF' : theme.surfaceSoft,
                          borderColor: active ? Palette.primary : theme.border,
                        },
                      ]}
                    >
                      <View style={[styles.modeIcon, { backgroundColor: active ? Palette.primary : theme.surface }]}>
                        <FontAwesome6 name={m.icon} size={14} color={active ? '#FFFFFF' : theme.textSecondary} solid />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '700', fontSize: 14, color: active ? '#165996' : theme.text }}>
                          {m.label}
                        </Text>
                        <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>{m.desc}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {mode === 'BY_SUBJECT' && subjects.length > 0 ? (
                <View style={{ marginBottom: 16 }}>
                  <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>CHỌN MÔN HỌC</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {subjects.map((sub) => {
                      const active = selectedSubject === sub;
                      return (
                        <Pressable
                          key={sub}
                          onPress={() => setSelectedSubject(sub)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? '#F0F7FF' : theme.surfaceSoft,
                              borderColor: active ? Palette.primary : theme.border,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '700', color: active ? '#165996' : theme.text }}>
                            {sub}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>SỐ LƯỢNG CÂU HỎI</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                {QUESTION_COUNTS.map((c) => {
                  const active = count === c.key;
                  return (
                    <Pressable
                      key={String(c.key)}
                      onPress={() => setCount(c.key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? Palette.primary : theme.surfaceSoft,
                          borderColor: active ? Palette.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable style={styles.primaryFullBtn} onPress={() => startSession()}>
                <FontAwesome6 name="play" size={14} color="#FFFFFF" solid />
                <Text style={styles.primaryFullBtnText}>Bắt đầu phiên ôn tập</Text>
              </Pressable>
            </ScrollView>
          ) : step === 'QUIZ' ? (
            <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
              {items.map((item, idx) => {
                const opts = safeParseJsonArray<{ id: number; content: string }>(item.optionsJson);
                const currentAns = answers[String(item.id)] || '';
                return (
                  <View
                    key={String(item.id)}
                    style={[styles.qCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: Palette.primary, marginBottom: 4 }}>
                      CÂU {idx + 1} / {totalItems}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text, lineHeight: 22, marginBottom: 10 }}>
                      {stripHtmlText(item.promptSnapshot || item.title)}
                    </Text>

                    {opts.length > 0 ? (
                      <View style={{ gap: 8 }}>
                        {opts.map((o, oIdx) => {
                          const oid = String(o.id);
                          const picked = currentAns === oid;
                          const letter = String.fromCharCode(65 + oIdx);
                          return (
                            <Pressable
                              key={oid}
                              onPress={() => setAnswers((prev) => ({ ...prev, [String(item.id)]: oid }))}
                              style={[
                                styles.quizOption,
                                {
                                  backgroundColor: picked ? '#F0F7FF' : theme.surface,
                                  borderColor: picked ? Palette.primary : theme.border,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.radioCircle,
                                  {
                                    borderColor: picked ? Palette.primary : theme.textMuted,
                                    backgroundColor: picked ? Palette.primary : 'transparent',
                                  },
                                ]}
                              >
                                {picked ? <FontAwesome6 name="check" size={10} color="#FFFFFF" solid /> : null}
                              </View>
                              <Text style={{ flex: 1, fontSize: 14, color: theme.text, lineHeight: 20 }}>
                                <Text style={{ fontWeight: '800' }}>{letter}. </Text>
                                {stripHtmlText(o.content)}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : (
                      <TextInput
                        value={currentAns}
                        onChangeText={(txt) => setAnswers((prev) => ({ ...prev, [String(item.id)]: txt }))}
                        placeholder="Nhập câu trả lời của bạn..."
                        placeholderTextColor={theme.textMuted}
                        style={[styles.textAnsInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
                      />
                    )}
                  </View>
                );
              })}

              <Pressable
                style={[styles.primaryFullBtn, submitting && { opacity: 0.7 }]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                <FontAwesome6 name="paper-plane" size={14} color="#FFFFFF" solid />
                <Text style={styles.primaryFullBtnText}>
                  {submitting ? 'Đang chấm bài...' : 'Nộp bài ôn tập'}
                </Text>
              </Pressable>
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
              {/* Result Summary */}
              <View style={styles.resultHero}>
                <Text style={styles.scoreText}>{score10.toFixed(1)} / 10</Text>
                <Text style={{ color: '#134878', fontWeight: '700', fontSize: 14, marginTop: 4 }}>
                  Hoàn thành phiên ôn tập!
                </Text>
                <View style={styles.resultStatsRow}>
                  <View style={styles.resultStatItem}>
                    <Text style={[styles.resultStatVal, { color: '#16A34A' }]}>{correctNum}</Text>
                    <Text style={styles.resultStatLbl}>Câu đúng</Text>
                  </View>
                  <View style={styles.resultStatItem}>
                    <Text style={[styles.resultStatVal, { color: '#DC2626' }]}>{wrongNum}</Text>
                    <Text style={styles.resultStatLbl}>Câu sai</Text>
                  </View>
                  <View style={styles.resultStatItem}>
                    <Text style={[styles.resultStatVal, { color: '#1D6FB8' }]}>{resolvedNum}</Text>
                    <Text style={styles.resultStatLbl}>Lỗi đã khắc phục</Text>
                  </View>
                </View>
              </View>

              {/* Per-question explanation after submit */}
              {resultItems.map((it, idx) => {
                const fb = feedbacks.find((f) => f.itemId === it.id);
                const ok = Boolean(it.isCorrect);
                return (
                  <View
                    key={String(it.id)}
                    style={[
                      styles.qCard,
                      {
                        backgroundColor: ok ? '#F0FDF4' : '#FEF2F2',
                        borderColor: ok ? '#86EFAC' : '#FCA5A5',
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={{ fontWeight: '800', fontSize: 12.5, color: ok ? '#15803D' : '#B91C1C' }}>
                        Câu {idx + 1}: {ok ? 'Đúng' : 'Chưa đúng'}
                      </Text>
                      <FontAwesome6
                        name={ok ? 'circle-check' : 'circle-xmark'}
                        size={16}
                        color={ok ? '#16A34A' : '#DC2626'}
                        solid
                      />
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#0F172A', lineHeight: 20 }}>
                      {stripHtmlText(it.promptSnapshot || it.title)}
                    </Text>
                    {fb?.correctAnswer ? (
                      <Text style={{ fontSize: 13, color: '#14532D', marginTop: 6, fontWeight: '700' }}>
                        Đáp án đúng: {stripHtmlText(fb.correctAnswer)}
                      </Text>
                    ) : null}
                    {fb?.explanation ? (
                      <Text style={{ fontSize: 12.5, color: '#334155', marginTop: 4, lineHeight: 18 }}>
                        Giải thích: {stripHtmlText(fb.explanation)}
                      </Text>
                    ) : null}
                  </View>
                );
              })}

              <Pressable style={styles.primaryFullBtn} onPress={onClose}>
                <Text style={styles.primaryFullBtnText}>Quay lại Sổ tay lỗi sai</Text>
              </Pressable>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 720,
    maxHeight: '90%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontFamily: 'Lexend', fontSize: 17, fontWeight: '800' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: { padding: 48, alignItems: 'center', justifyContent: 'center' },
  scrollBody: { padding: 18 },
  sectionLabel: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.6, marginBottom: 8 },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  modeIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  primaryFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Palette.primary,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 6,
  },
  primaryFullBtnText: { color: '#FFFFFF', fontWeight: '800', fontFamily: 'Lexend', fontSize: 14.5 },
  qCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  quizOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textAnsInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Lexend',
    fontSize: 14,
  },
  resultHero: {
    backgroundColor: '#F0F7FF',
    borderColor: '#7CC4FA',
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 14,
  },
  scoreText: { fontFamily: 'Lexend', fontSize: 32, fontWeight: '900', color: '#1D6FB8' },
  resultStatsRow: {
    flexDirection: 'row',
    gap: 24,
    marginTop: 14,
  },
  resultStatItem: { alignItems: 'center' },
  resultStatVal: { fontFamily: 'Lexend', fontSize: 20, fontWeight: '800' },
  resultStatLbl: { fontFamily: 'Lexend', fontSize: 12, color: '#78350F', fontWeight: '600', marginTop: 2 },
});
