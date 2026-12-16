import { FontAwesome6 } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Badge, Card, EmptyState, PrimaryButton } from '@/components/ui/common';
import { MaxContentWidth, Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

function formatClock(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

export default function AssessmentFlowScreen() {
  const { id, resumeAttemptId, viewResultId } = useLocalSearchParams<{
    id: string;
    resumeAttemptId?: string;
    viewResultId?: string;
  }>();
  const examId = Number(id);
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { horizontalPadding } = useResponsive();

  // mode: 'info' | 'room' | 'result'
  const [mode, setMode] = useState<'info' | 'room' | 'result'>(
    viewResultId ? 'result' : resumeAttemptId ? 'room' : 'info'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Info state
  const [info, setInfo] = useState<any>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [starting, setStarting] = useState(false);

  // Room state
  const [attemptId, setAttemptId] = useState<number | null>(
    viewResultId ? Number(viewResultId) : resumeAttemptId ? Number(resumeAttemptId) : null
  );
  const [examCfg, setExamCfg] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [saveLabel, setSaveLabel] = useState('Đã lưu');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const autoSubmitRef = useRef(false);

  // Result & AI state
  const [resultData, setResultData] = useState<any>(null);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const loadInfo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mobileApi.getAssessmentInfo(examId);
      setInfo(res.assessment);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Không thể tải thông tin bài đánh giá.');
    } finally {
      setLoading(false);
    }
  }, [examId]);

  const loadRoom = useCallback(async (attId: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await mobileApi.getAssessmentRoom(attId);
      if (res.alreadySubmitted) {
        setMode('result');
        return;
      }
      setExamCfg(res.exam);
      setQuestions(res.questions || []);
      setRemaining(res.remainingSeconds ?? 0);
      setCurrentIndex(0);
      autoSubmitRef.current = false;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Không thể vào phòng làm bài.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadResult = useCallback(async (attId: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await mobileApi.getAssessmentResult(attId);
      setResultData(res);
      setAiAnalysis(res.aiAnalysis || null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Không thể tải kết quả đánh giá.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === 'info' && examId) loadInfo();
    else if (mode === 'room' && attemptId) loadRoom(attemptId);
    else if (mode === 'result' && attemptId) loadResult(attemptId);
  }, [mode, examId, attemptId, loadInfo, loadRoom, loadResult]);

  const doSubmit = useCallback(
    async (isAuto: boolean) => {
      if (!attemptId || submitting) return;
      setSubmitting(true);
      try {
        await mobileApi.submitAssessment(attemptId, isAuto);
        setMode('result');
      } catch (e: unknown) {
        Alert.alert('Lỗi nộp bài', e instanceof Error ? e.message : 'Không thể nộp bài.');
      } finally {
        setSubmitting(false);
      }
    },
    [attemptId, submitting]
  );

  // Server-synced countdown timer
  useEffect(() => {
    if (mode !== 'room' || remaining === null || loading) return;
    if (remaining <= 0) {
      if (!autoSubmitRef.current) {
        autoSubmitRef.current = true;
        doSubmit(true);
      }
      return;
    }
    const t = setInterval(() => {
      setRemaining((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => clearInterval(t);
  }, [mode, remaining, loading, doSubmit]);

  const handleStart = async () => {
    if (!user) {
      Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để bắt đầu làm bài đánh giá.');
      return;
    }
    if (!info?.inProgressAttemptId && !confirmed) {
      Alert.alert('Xác nhận quy định', 'Vui lòng bật xác nhận đã đọc quy định trước khi bắt đầu.');
      return;
    }
    setStarting(true);
    try {
      const res = await mobileApi.startAssessment(examId);
      setAttemptId(res.attemptId);
      setMode('room');
    } catch (e: unknown) {
      Alert.alert('Không thể bắt đầu', e instanceof Error ? e.message : 'Đã có lỗi xảy ra.');
    } finally {
      setStarting(false);
    }
  };

  const persistAnswer = async (questionId: number, patch: any) => {
    if (!attemptId) return;
    setSaveLabel('Đang lưu...');
    try {
      await mobileApi.saveAssessmentAnswer(attemptId, { questionId, ...patch });
      setSaveLabel('Đã lưu');
    } catch {
      setSaveLabel('Lỗi lưu');
    }
  };

  const handleSelectOption = (q: any, optionId: number) => {
    const isMulti = q.type === 'MULTIPLE_CHOICE';
    const cur: number[] = q.selectedOptionIds || [];
    const next = isMulti
      ? cur.includes(optionId)
        ? cur.filter((x) => x !== optionId)
        : [...cur, optionId]
      : [optionId];

    setQuestions((prev) =>
      prev.map((item) =>
        item.questionId === q.questionId
          ? { ...item, selectedOptionIds: next, answered: next.length > 0 }
          : item
      )
    );
    persistAnswer(q.questionId, { selectedOptionIds: next });
  };

  const handleToggleFlag = (q: any) => {
    const next = !q.flagged;
    setQuestions((prev) =>
      prev.map((item) => (item.questionId === q.questionId ? { ...item, flagged: next } : item))
    );
    persistAnswer(q.questionId, { flagged: next });
  };

  const handleConfirmSubmit = () => {
    const answered = questions.filter((q) => q.answered).length;
    const unanswered = Math.max(0, questions.length - answered);
    Alert.alert(
      'Xác nhận nộp bài',
      unanswered > 0
        ? `Bạn đã trả lời ${answered}/${questions.length} câu. Còn ${unanswered} câu chưa trả lời (tính 0 điểm). Bạn có chắc muốn nộp bài?`
        : `Bạn đã trả lời đầy đủ ${questions.length}/${questions.length} câu. Xác nhận nộp bài ngay?`,
      [
        { text: 'Tiếp tục làm bài', style: 'cancel' },
        { text: 'Nộp bài', style: 'destructive', onPress: () => doSubmit(false) },
      ]
    );
  };

  const triggerAi = async (refresh = false) => {
    if (!attemptId) return;
    setAiLoading(true);
    try {
      const res = await mobileApi.triggerAssessmentAiAnalysis(attemptId, refresh);
      setAiAnalysis(res.aiAnalysis);
    } catch (e: unknown) {
      Alert.alert('Thông báo', e instanceof Error ? e.message : 'Không thể phân tích năng lực lúc này.');
    } finally {
      setAiLoading(false);
    }
  };

  const currentQ = questions[currentIndex];
  const answeredCount = questions.filter((q) => q.answered).length;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Stack.Screen
        options={{
          title:
            mode === 'room'
              ? examCfg?.title || 'Đang làm bài đánh giá'
              : mode === 'result'
                ? 'Kết quả đánh giá'
                : 'Thông tin bài đánh giá',
        }}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <EmptyState
            icon="circle-exclamation"
            title="Có lỗi xảy ra"
            subtitle={error}
            actionLabel="Quay lại"
            onAction={() => router.back()}
          />
        </View>
      ) : mode === 'info' && info ? (
        /* ==================== PRE-EXAM INFO ==================== */
        <ScrollView contentContainerStyle={{ padding: horizontalPadding, paddingBottom: 40, alignItems: 'center' }}>
          <View style={{ width: '100%', maxWidth: MaxContentWidth, gap: 14 }}>
            <Card>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                <Badge label={info.subjectName || 'CNTT'} tone="primary" />
                <Badge label={info.difficultyLabel || 'Trung bình'} tone="neutral" />
                <Badge label="Thang điểm 10" tone="success" />
              </View>
              <Text style={[styles.title, { color: theme.ink }]}>{info.title}</Text>
              <Text style={{ color: theme.textSecondary, marginTop: 6, lineHeight: 20 }}>
                {info.description || 'Bài đánh giá năng lực chấm điểm tự động và tích hợp AI phân tích năng lực.'}
              </Text>

              <View style={styles.infoStats}>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>• Số câu hỏi: {info.questionCount} câu</Text>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>• Thời gian: {info.durationMinutes} phút</Text>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>• Điểm đạt: ≥ {info.passScore} / 10</Text>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>
                  • Lượt thực hiện: {info.maxAttempts > 0 ? `${info.attemptsUsed}/${info.maxAttempts}` : `${info.attemptsUsed} / Không giới hạn`}
                </Text>
              </View>
            </Card>

            <Card>
              <Text style={{ fontWeight: '800', fontSize: 15, color: Palette.primary, marginBottom: 6 }}>
                Quy định làm bài
              </Text>
              <Text style={{ color: theme.textSecondary, lineHeight: 21 }}>
                • {info.instructions || 'Đọc kỹ câu hỏi trước khi chọn đáp án.'}
                {'\n'}• Thời gian được kiểm soát tại máy chủ và không đặt lại khi tải lại ứng dụng.
                {'\n'}• Đáp án tự động lưu liên tục vào hệ thống.
                {'\n'}• Hệ thống tự động nộp bài khi hết thời gian.
              </Text>
            </Card>

            {info.inProgressAttemptId ? (
              <PrimaryButton title="Tiếp tục bài đánh giá đang làm dở" icon="play" onPress={handleStart} loading={starting} />
            ) : info.canStart ? (
              <>
                <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <Text style={{ flex: 1, fontSize: 13.5, fontWeight: '600', color: theme.ink }}>
                    Tôi đã đọc quy định và sẵn sàng bắt đầu tính thời gian làm bài
                  </Text>
                  <Switch value={confirmed} onValueChange={setConfirmed} trackColor={{ true: Palette.primary }} />
                </Card>
                <PrimaryButton
                  title="Bắt đầu làm bài"
                  icon="circle-play"
                  onPress={handleStart}
                  disabled={!confirmed}
                  loading={starting}
                />
              </>
            ) : (
              <Card>
                <Text style={{ color: '#dc2626', fontWeight: '700', textAlign: 'center' }}>
                  Bạn đã sử dụng hết số lượt thực hiện bài đánh giá này.
                </Text>
              </Card>
            )}
          </View>
        </ScrollView>
      ) : mode === 'room' && currentQ ? (
        /* ==================== EXAM ROOM ==================== */
        <View style={{ flex: 1 }}>
          {/* Sticky Timer Header */}
          <View style={[styles.roomHeader, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={[
                  styles.timerPill,
                  { backgroundColor: (remaining ?? 999) <= 300 ? '#fef2f2' : '#eff6ff' },
                ]}>
                <FontAwesome6
                  name="clock"
                  size={15}
                  color={(remaining ?? 999) <= 300 ? '#dc2626' : '#1d4ed8'}
                  regular
                />
                <Text
                  style={{
                    fontWeight: '800',
                    fontSize: 15,
                    color: (remaining ?? 999) <= 300 ? '#dc2626' : '#1d4ed8',
                  }}>
                  {formatClock(remaining ?? 0)}
                </Text>
              </View>
              <Text style={{ fontSize: 12, color: '#16a34a', fontWeight: '600' }}>{saveLabel}</Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setPaletteOpen(true)} style={styles.navSheetBtn}>
                <FontAwesome6 name="table-cells" size={14} color={theme.ink} solid />
                <Text style={{ fontWeight: '700', fontSize: 13, color: theme.ink }}>
                  {answeredCount}/{questions.length}
                </Text>
              </Pressable>
              <Pressable onPress={handleConfirmSubmit} style={styles.submitMiniBtn}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Nộp bài</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ padding: horizontalPadding, paddingBottom: 100, alignItems: 'center' }}>
            <View style={{ width: '100%', maxWidth: MaxContentWidth, gap: 14 }}>
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Badge label={`Câu ${currentIndex + 1} / ${questions.length}`} tone="primary" />
                  <Pressable
                    onPress={() => handleToggleFlag(currentQ)}
                    style={[
                      styles.flagBtn,
                      {
                        backgroundColor: currentQ.flagged ? '#f0f7ff' : 'transparent',
                        borderColor: currentQ.flagged ? '#2b84d8' : theme.border,
                      },
                    ]}>
                    <FontAwesome6
                      name="flag"
                      size={13}
                      color={currentQ.flagged ? '#2b84d8' : theme.textSecondary}
                      solid={Boolean(currentQ.flagged)}
                      regular={!currentQ.flagged}
                    />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: currentQ.flagged ? '#2b84d8' : theme.textSecondary }}>
                      {currentQ.flagged ? 'Đã đánh dấu' : 'Xem lại'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={{ fontSize: 16.5, fontWeight: '700', color: theme.ink, lineHeight: 24, marginBottom: 16 }}>
                  {currentQ.content}
                </Text>

                {/* MCQ / Multi / True-False */}
                {['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'].includes(currentQ.type) && (
                  <View style={{ gap: 10 }}>
                    {(currentQ.options || []).map((opt: any, idx: number) => {
                      const selected = (currentQ.selectedOptionIds || []).includes(opt.id);
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => handleSelectOption(currentQ, opt.id)}
                          style={[
                            styles.optionCard,
                            {
                              borderColor: selected ? '#2563eb' : theme.border,
                              backgroundColor: selected ? '#eff6ff' : theme.surface,
                            },
                          ]}>
                          <FontAwesome6
                            name={
                              currentQ.type === 'MULTIPLE_CHOICE'
                                ? selected
                                  ? 'square-check'
                                  : 'square'
                                : selected
                                  ? 'circle-dot'
                                  : 'circle'
                            }
                            size={18}
                            color={selected ? '#2563eb' : theme.textMuted}
                            solid={selected && currentQ.type === 'MULTIPLE_CHOICE'}
                            regular={!selected || currentQ.type !== 'MULTIPLE_CHOICE'}
                          />
                          <Text style={{ flex: 1, fontSize: 15, color: theme.ink, lineHeight: 22 }}>
                            <Text style={{ fontWeight: '700' }}>{String.fromCharCode(65 + idx)}. </Text>
                            {opt.content}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {/* Fill in blank */}
                {currentQ.type === 'FILL_IN_BLANK' && (
                  <TextInput
                    style={[styles.textInput, { borderColor: theme.border, color: theme.ink }]}
                    placeholder="Nhập đáp án của bạn..."
                    placeholderTextColor={theme.textMuted}
                    value={currentQ.answerText || ''}
                    onChangeText={(txt) =>
                      setQuestions((prev) =>
                        prev.map((item) =>
                          item.questionId === currentQ.questionId
                            ? { ...item, answerText: txt, answered: Boolean(txt.trim()) }
                            : item
                        )
                      )
                    }
                    onEndEditing={() => persistAnswer(currentQ.questionId, { answerText: currentQ.answerText || '' })}
                  />
                )}

                {/* Matching */}
                {currentQ.type === 'MATCHING' && (
                  <View style={{ gap: 10 }}>
                    {(currentQ.leftItems || []).map((leftText: string, idx: number) => {
                      let map: Record<string, string> = {};
                      try {
                        map = currentQ.answerText ? JSON.parse(currentQ.answerText) : {};
                      } catch {
                        map = {};
                      }
                      const chosen = map[leftText] || '';
                      return (
                        <View key={idx} style={{ padding: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 10, gap: 6 }}>
                          <Text style={{ fontWeight: '700', color: theme.ink }}>{idx + 1}. {leftText}</Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            {(currentQ.rightItems || []).map((rText: string, rIdx: number) => {
                              const active = chosen === rText;
                              return (
                                <Pressable
                                  key={rIdx}
                                  onPress={() => {
                                    const nextMap = { ...map, [leftText]: rText };
                                    const json = JSON.stringify(nextMap);
                                    setQuestions((prev) =>
                                      prev.map((item) =>
                                        item.questionId === currentQ.questionId
                                          ? { ...item, answerText: json, answered: true }
                                          : item
                                      )
                                    );
                                    persistAnswer(currentQ.questionId, { answerText: json });
                                  }}
                                  style={{
                                    paddingHorizontal: 10,
                                    paddingVertical: 6,
                                    borderRadius: 8,
                                    borderWidth: 1,
                                    borderColor: active ? '#2563eb' : theme.border,
                                    backgroundColor: active ? '#dbeafe' : theme.surface,
                                  }}>
                                  <Text style={{ fontSize: 13, color: active ? '#1d4ed8' : theme.ink }}>{rText}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </Card>
            </View>
          </ScrollView>

          {/* Bottom Prev / Next Bar */}
          <View style={[styles.bottomBar, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
            <Pressable
              disabled={currentIndex === 0 || !examCfg?.allowBackNavigation}
              onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              style={[styles.navBtn, { opacity: currentIndex === 0 ? 0.4 : 1, borderColor: theme.border }]}>
              <FontAwesome6 name="chevron-left" size={15} color={theme.ink} solid />
              <Text style={{ fontWeight: '700', color: theme.ink }}>Câu trước</Text>
            </Pressable>

            {currentIndex < questions.length - 1 ? (
              <Pressable
                onPress={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                style={[styles.navBtn, { backgroundColor: Palette.primary, borderColor: Palette.primary }]}>
                <Text style={{ fontWeight: '700', color: '#fff' }}>Câu tiếp theo</Text>
                <FontAwesome6 name="chevron-right" size={15} color="#fff" solid />
              </Pressable>
            ) : (
              <Pressable
                onPress={handleConfirmSubmit}
                style={[styles.navBtn, { backgroundColor: '#16a34a', borderColor: '#16a34a' }]}>
                <Text style={{ fontWeight: '700', color: '#fff' }}>Nộp bài</Text>
                <FontAwesome6 name="check-double" size={15} color="#fff" solid />
              </Pressable>
            )}
          </View>

          {/* Bottom Sheet Question Navigator */}
          <Modal visible={paletteOpen} transparent animationType="slide" onRequestClose={() => setPaletteOpen(false)}>
            <Pressable style={styles.modalBackdrop} onPress={() => setPaletteOpen(false)}>
              <View style={[styles.sheetBox, { backgroundColor: theme.surface }]} onStartShouldSetResponder={() => true}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: theme.ink }}>
                    Danh sách câu hỏi ({answeredCount}/{questions.length})
                  </Text>
                  <Pressable onPress={() => setPaletteOpen(false)}>
                    <FontAwesome6 name="xmark" size={18} color={theme.textSecondary} solid />
                  </Pressable>
                </View>

                <View style={styles.paletteGrid}>
                  {questions.map((q, idx) => {
                    const bg = q.flagged ? '#2b84d8' : q.answered ? '#2563eb' : '#e2e8f0';
                    const txtColor = q.flagged || q.answered ? '#fff' : '#334155';
                    const isCur = idx === currentIndex;
                    return (
                      <Pressable
                        key={q.questionId}
                        onPress={() => {
                          setCurrentIndex(idx);
                          setPaletteOpen(false);
                        }}
                        style={[
                          styles.qDot,
                          {
                            backgroundColor: bg,
                            borderColor: isCur ? '#1e3a8a' : 'transparent',
                            borderWidth: isCur ? 2.5 : 0,
                          },
                        ]}>
                        <Text style={{ fontWeight: '800', color: txtColor }}>{idx + 1}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
                  <Text style={{ fontSize: 12, color: '#64748b' }}>■ Xám: Chưa trả lời</Text>
                  <Text style={{ fontSize: 12, color: '#2563eb' }}>■ Xanh dương: Đã trả lời</Text>
                  <Text style={{ fontSize: 12, color: '#2b84d8' }}>■ Cam: Xem lại</Text>
                  <Text style={{ fontSize: 12, color: '#1e3a8a' }}>□ Viền xanh đậm: Hiện tại</Text>
                </View>
              </View>
            </Pressable>
          </Modal>
        </View>
      ) : mode === 'result' && resultData?.attempt ? (
        /* ==================== RESULT & AI ANALYSIS ==================== */
        <ScrollView contentContainerStyle={{ padding: horizontalPadding, paddingBottom: 48, alignItems: 'center' }}>
          <View style={{ width: '100%', maxWidth: MaxContentWidth, gap: 14 }}>
            <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
              <Badge
                label={resultData.attempt.passed ? 'ĐẠT CHUẨN NĂNG LỰC' : 'CHƯA ĐẠT CHUẨN'}
                tone={resultData.attempt.passed ? 'success' : 'danger'}
              />
              <Text style={[styles.title, { color: theme.ink, textAlign: 'center', marginTop: 8 }]}>
                {resultData.attempt.examTitle}
              </Text>
              <Text
                style={{
                  fontSize: 44,
                  fontWeight: '900',
                  color: resultData.attempt.passed ? '#16a34a' : '#dc2626',
                  marginVertical: 8,
                }}>
                {Number(resultData.attempt.totalScore).toFixed(2)} / 10
              </Text>
              <Text style={{ color: theme.textSecondary, fontSize: 13.5 }}>
                Đúng {resultData.attempt.correctCount} · Sai {resultData.attempt.wrongCount} · Bỏ trống {resultData.attempt.blankCount} · Chính xác {resultData.attempt.accuracy}%
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 12.5, marginTop: 4 }}>
                Thời gian: {resultData.attempt.durationText}
              </Text>
            </Card>

            {/* Topic breakdown */}
            {(resultData.topicBreakdown || []).length > 0 && (
              <Card>
                <Text style={{ fontWeight: '800', fontSize: 15, color: theme.ink, marginBottom: 8 }}>
                  Kết quả theo chủ đề
                </Text>
                {resultData.topicBreakdown.map((t: any) => (
                  <View key={t.topic} style={{ marginTop: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontWeight: '600', color: theme.ink }}>{t.topic}</Text>
                      <Text style={{ fontWeight: '700', color: Palette.primary }}>{t.correct}/{t.total} ({t.accuracy}%)</Text>
                    </View>
                  </View>
                ))}
              </Card>
            )}

            {/* AI Competency Analysis */}
            {resultData.attempt.allowAiAnalysis && (
              <Card style={{ borderColor: '#bae0fd' }}>
                <Text style={{ fontWeight: '800', fontSize: 15.5, color: '#165996', marginBottom: 8 }}>
                  AI phân tích năng lực (LLM + RAG)
                </Text>
                {!aiAnalysis ? (
                  <PrimaryButton
                    title="Phân tích năng lực bằng AI"
                    icon="wand-magic-sparkles"
                    onPress={() => triggerAi(false)}
                    loading={aiLoading}
                  />
                ) : (
                  <View style={{ gap: 10 }}>
                    <Text style={{ color: theme.ink, lineHeight: 21 }}>{aiAnalysis.overallFeedback}</Text>
                    {(aiAnalysis.strengths || []).length > 0 && (
                      <Text style={{ color: '#15803d', fontSize: 13.5 }}>
                        <Text style={{ fontWeight: '700' }}>Điểm mạnh: </Text>
                        {aiAnalysis.strengths.join('; ')}
                      </Text>
                    )}
                    {(aiAnalysis.weaknesses || []).length > 0 && (
                      <Text style={{ color: '#dc2626', fontSize: 13.5 }}>
                        <Text style={{ fontWeight: '700' }}>Cần cải thiện: </Text>
                        {aiAnalysis.weaknesses.join('; ')}
                      </Text>
                    )}
                    {(aiAnalysis.recommendedLessons || []).map((l: any) => (
                      <Pressable
                        key={l.lessonId}
                        onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(l.lessonId) } })}
                        style={{ padding: 10, borderRadius: 10, backgroundColor: '#eff6ff' }}>
                        <Text style={{ fontWeight: '700', color: '#1d4ed8' }}>{l.title}</Text>
                        <Text style={{ fontSize: 12, color: '#475569' }}>{l.courseTitle} · {l.reason}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </Card>
            )}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              {resultData.attempt.canRetake && (
                <PrimaryButton
                  title="Làm lại bài"
                  icon="arrows-rotate"
                  onPress={() => {
                    setConfirmed(true);
                    setMode('info');
                  }}
                  style={{ flex: 1 }}
                />
              )}
              <PrimaryButton
                title="Về trang chủ"
                icon="house"
                onPress={() => router.replace('/')}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  title: { fontFamily: 'Lexend', fontSize: 20, fontWeight: '800', lineHeight: 26 },
  infoStats: { marginTop: 14, gap: 6 },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  navSheetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
  },
  submitMiniBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: Palette.primary,
  },
  flagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  textInput: {
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 12,
    fontFamily: 'Lexend',
    fontSize: 15,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 12,
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'flex-end',
  },
  sheetBox: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '72%',
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  qDot: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
