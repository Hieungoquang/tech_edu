import { FontAwesome6 } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AiRoadmapAssistantCard } from '@/components/learning-path/AiRoadmapAssistantCard';
import { RoadmapTimeline } from '@/components/learning-path/RoadmapTimeline';
import {
  findContinueTarget,
  formatMinutes,
  getItemTypeMeta,
  getStatusMeta,
  GOAL_OPTIONS,
  LEVEL_OPTIONS,
} from '@/components/learning-path/roadmapUtils';
import { Badge, EmptyState, PrimaryButton } from '@/components/ui/common';
import { MaxContentWidth, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi as api } from '@/services/api';

export default function LearningPathScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const isLandscape = width > height;
  const isTablet = width >= 768;
  const isLandscapeTablet = isTablet && isLandscape && width >= 900;
  const horizontalPadding = isLandscapeTablet ? 24 : isTablet ? 20 : 16;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [adapting, setAdapting] = useState(false);
  const [respondingId, setRespondingId] = useState<number | null>(null);

  const [dashboard, setDashboard] = useState<Record<string, any> | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [goalType, setGoalType] = useState('TIN_HOC_CO_BAN');
  const [currentLevel, setCurrentLevel] = useState('BEGINNER');
  const [targetSkill, setTargetSkill] = useState('');
  const [dailyMinutes, setDailyMinutes] = useState('45');

  const applyDashboard = useCallback((res: Record<string, any>) => {
    setDashboard(res);
    if (res?.goal?.goalType) setGoalType(res.goal.goalType);
    if (res?.goal?.currentLevel) setCurrentLevel(res.goal.currentLevel);
    if (res?.goal?.targetSkill) setTargetSkill(res.goal.targetSkill);
    if (res?.goal?.dailyStudyMinutes) setDailyMinutes(String(res.goal.dailyStudyMinutes));

    const stages = res?.path?.stages || [];
    const activeStage =
      stages.find((s: any) => s.status === 'IN_PROGRESS') ||
      stages.find((s: any) => s.status === 'NOT_STARTED') ||
      stages[0];
    if (activeStage) {
      setExpandedId((prev) => (prev && stages.some((s: any) => s.id === prev) ? prev : activeStage.id));
    }
  }, []);

  const loadData = useCallback(
    async (sync = false) => {
      setError(null);
      try {
        const res = sync
          ? await api.syncLearningPathProgress().catch(() => api.getLearningPathDashboard())
          : await api.getLearningPathDashboard();
        applyDashboard(res);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Không thể tải lộ trình học tập.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [applyDashboard]
  );

  useFocusEffect(
    useCallback(() => {
      loadData(true);
    }, [loadData])
  );

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await api.generateLearningPath({
        goalType,
        targetSkill: targetSkill.trim(),
        currentLevel,
        dailyStudyMinutes: Math.max(15, Number(dailyMinutes) || 45),
      });
      setModalOpen(false);
      if (res?.usedTemplateFallback) {
        Alert.alert(
          'Thông báo lộ trình mẫu',
          String(res.fallbackNotice || 'Đang sử dụng lộ trình mẫu theo mục tiêu của bạn.')
        );
      }
      await loadData(false);
    } catch (e: unknown) {
      Alert.alert('Không thể tạo lộ trình', e instanceof Error ? e.message : 'Vui lòng thử lại.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePauseResume = async () => {
    const p = dashboard?.path;
    if (!p) return;
    try {
      if (p.status === 'PAUSED') await api.resumeLearningPath(p.id);
      else await api.pauseLearningPath(p.id);
      await loadData(false);
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể cập nhật trạng thái.');
    }
  };

  const handleAdapt = async () => {
    const p = dashboard?.path;
    if (!p || adapting) return;
    setAdapting(true);
    try {
      await api.adaptLearningPath(p.id);
      await loadData(false);
    } catch (e: unknown) {
      Alert.alert('Thông báo AI', e instanceof Error ? e.message : 'Không thể cập nhật đề xuất AI.');
    } finally {
      setAdapting(false);
    }
  };

  const handleRespondRec = async (recId: number, action: 'ACCEPT' | 'DISMISS') => {
    setRespondingId(recId);
    try {
      await api.respondLearningPathRecommendation(recId, action);
      await loadData(true);
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể xử lý đề xuất.');
    } finally {
      setRespondingId(null);
    }
  };

  const openItem = (item: any) => {
    if (item.lessonId) {
      router.push({
        pathname: '/lesson/[id]',
        params: {
          id: String(item.lessonId),
          ...(item.courseId ? { courseId: String(item.courseId) } : {}),
        },
      });
    } else if (item.codingProblemId) {
      Alert.alert(
        'Chỉ hỗ trợ trên Web',
        'Bài tập thực hành lập trình Python/Java hiện chỉ hỗ trợ trên trình duyệt Web.'
      );
    } else if (item.assessmentExamId) {
      router.push({ pathname: '/exam/[id]', params: { id: String(item.assessmentExamId) } });
    } else if (item.courseId) {
      router.push({ pathname: '/course/[id]', params: { id: String(item.courseId) } });
    } else {
      Alert.alert('Thông báo', 'Nội dung này hỗ trợ thực hành đầy đủ trên trình duyệt Web.');
    }
  };

  const path = dashboard?.path;
  const analytics = dashboard?.analytics || {};
  const stages = useMemo(() => (Array.isArray(path?.stages) ? path.stages : []), [path]);
  const pendingRecs = useMemo(
    () => (dashboard?.recommendations || []).filter((r: any) => r.status === 'PENDING'),
    [dashboard]
  );

  const goalLabel =
    GOAL_OPTIONS.find((g) => g.value === (path?.goalType || dashboard?.goal?.goalType))?.label ||
    'Chưa thiết lập';

  const overallPct = Math.max(0, Math.min(100, Math.round(Number(path?.progressPercent || 0))));
  const totalStages = path?.totalStages ?? stages.length;
  const completedStages =
    path?.completedStages ?? stages.filter((s: any) => s.status === 'COMPLETED').length;
  const totalMinutes = useMemo(
    () =>
      stages.reduce((sum: number, st: any) => sum + Number(st.estimatedMinutes || 0), 0),
    [stages]
  );
  const latestScore = analytics?.assessments?.[0]?.totalScore ?? null;
  const continueTarget = useMemo(() => findContinueTarget(stages), [stages]);

  const statWidth = isLandscapeTablet ? '23.8%' : '48.2%';
  const pathStatusMeta = getStatusMeta(path?.status);

  const renderContinueCard = () => {
    if (!path) return null;

    if (continueTarget.state === 'completed') {
      return (
        <View
          style={[
            styles.continueCard,
            { backgroundColor: theme.successSoft, borderColor: Palette.success },
          ]}>
          <View style={styles.continueTop}>
            <Badge label="Hoàn thành lộ trình" tone="success" icon="trophy" />
          </View>
          <Text style={[styles.continueTitle, { color: theme.ink }]}>
            Chúc mừng! Bạn đã hoàn thành toàn bộ lộ trình
          </Text>
          <Text style={[styles.continueSub, { color: theme.textSecondary }]}>
            Hãy làm thêm bài đánh giá năng lực hoặc đặt mục tiêu mới để tiếp tục nâng cao kỹ năng.
          </Text>
          <PrimaryButton
            title="Đặt mục tiêu mới"
            icon="wand-magic-sparkles"
            onPress={() => setModalOpen(true)}
            style={{ marginTop: 4 }}
          />
        </View>
      );
    }

    const item = continueTarget.item;
    const stage = continueTarget.stage;
    const typeMeta = getItemTypeMeta(item?.itemType);

    return (
      <View
        style={[
          styles.continueCard,
          { backgroundColor: theme.surfaceSoft, borderColor: Palette.primaryBorder },
        ]}>
        <View style={styles.continueTop}>
          <Badge
            label={continueTarget.state === 'not_started' ? 'Sẵn sàng bắt đầu' : 'Tiếp tục học tập'}
            tone="primary"
            icon="play"
          />
        </View>

        {stage ? (
          <Text style={[styles.continueStage, { color: Palette.primaryDark }]}>
            {stage.title}
          </Text>
        ) : null}

        <Text style={[styles.continueTitle, { color: theme.ink }]}>
          {item?.title || 'Chưa có bài học tiếp theo'}
        </Text>

        {item ? (
          <View style={styles.continueMetaRow}>
            <FontAwesome6 name={typeMeta.icon} size={12} color={typeMeta.color} solid />
            <Text style={[styles.continueSub, { color: theme.textSecondary }]}>
              {typeMeta.label} · {formatMinutes(item.estimatedMinutes)}
            </Text>
          </View>
        ) : null}

        {item ? (
          <PrimaryButton
            title={continueTarget.state === 'not_started' ? 'Bắt đầu học' : 'Tiếp tục học'}
            icon="arrow-right"
            onPress={() => openItem(item)}
            style={{ marginTop: 4 }}
          />
        ) : null}
      </View>
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{
        paddingHorizontal: horizontalPadding,
        paddingTop: Spacing.lg,
        paddingBottom: Math.max(insets.bottom + 24, 36),
        alignItems: 'center',
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData(true);
          }}
          tintColor={Palette.primary}
        />
      }>
      <View style={{ width: '100%', maxWidth: MaxContentWidth, gap: Spacing.md }}>
        {/* 1. Top Header */}
        <View
          style={[
            styles.headerCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}>
          <View style={styles.headerContent}>
            <View style={styles.headerBadges}>
              {path ? (
                <>
                  <Badge label={pathStatusMeta.label} tone={pathStatusMeta.tone} />
                  <Badge
                    label={path.sourceType === 'AI_RAG' ? 'AI + RAG' : 'Lộ trình mẫu'}
                    tone="neutral"
                  />
                </>
              ) : null}
            </View>
            <Text style={[styles.pageTitle, { color: theme.ink }]}>
              Lộ trình học tập của tôi
            </Text>
            <Text style={[styles.goalSubtitle, { color: theme.textSecondary }]}>
              Mục tiêu: <Text style={{ fontWeight: '700', color: theme.ink }}>{goalLabel}</Text>
            </Text>
          </View>

          <View style={styles.headerActions}>
            <PrimaryButton
              title={path ? 'Điều chỉnh lộ trình' : 'Tạo lộ trình AI'}
              icon="sliders"
              onPress={() => setModalOpen(true)}
              style={{ minHeight: 40, paddingHorizontal: 14 }}
            />
            {path ? (
              <PrimaryButton
                title={path.status === 'PAUSED' ? 'Tiếp tục' : 'Tạm dừng'}
                variant="outline"
                onPress={handlePauseResume}
                style={{ minHeight: 40, paddingHorizontal: 14 }}
              />
            ) : null}
          </View>
        </View>

        {/* Loading Skeleton */}
        {loading && !dashboard ? (
          <View style={{ gap: Spacing.md }}>
            <View style={styles.statsGrid}>
              {[1, 2, 3, 4].map((k) => (
                <View
                  key={k}
                  style={[
                    styles.statCard,
                    {
                      width: statWidth,
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      height: 82,
                      justifyContent: 'center',
                    },
                  ]}>
                  <View style={[styles.skeletonLine, { width: '55%', backgroundColor: theme.skeleton }]} />
                  <View style={[styles.skeletonLine, { width: '40%', height: 18, backgroundColor: theme.skeleton }]} />
                </View>
              ))}
            </View>
            <View style={[styles.loadingCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <ActivityIndicator size="large" color={Palette.primary} />
              <Text style={{ color: theme.textMuted, fontSize: 13.5 }}>
                Đang đồng bộ lộ trình học tập...
              </Text>
            </View>
          </View>
        ) : error ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <EmptyState
              icon="triangle-exclamation"
              title="Không tải được lộ trình học tập"
              subtitle={error}
              actionLabel="Thử lại"
              onAction={() => {
                setLoading(true);
                loadData(true);
              }}
            />
          </View>
        ) : !path ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <EmptyState
              icon="compass"
              title="Bạn chưa có lộ trình học tập"
              subtitle={
                analytics.hasData
                  ? 'Hệ thống đã ghi nhận dữ liệu học tập của bạn. Hãy chọn mục tiêu để AI xây dựng lộ trình tối ưu.'
                  : 'Hãy thiết lập mục tiêu học tập hoặc làm bài đánh giá năng lực đầu vào để AI đề xuất lộ trình phù hợp.'
              }
              actionLabel="Thiết lập mục tiêu & Tạo lộ trình"
              onAction={() => setModalOpen(true)}
            />
          </View>
        ) : (
          <>
            {/* Template Fallback Banner */}
            {path.isTemplateFallback ? (
              <View
                style={[
                  styles.noticeBanner,
                  { backgroundColor: theme.warningSoft, borderColor: Palette.primaryBorder },
                ]}>
                <FontAwesome6 name="circle-info" size={15} color={Palette.warningDark} solid />
                <Text style={[styles.noticeText, { color: theme.ink }]}>
                  {path.fallbackNotice ||
                    'Đang hiển thị lộ trình mẫu chuẩn theo mục tiêu của bạn.'}
                </Text>
              </View>
            ) : null}

            {/* 2. 4 KPI Stat Cards */}
            <View style={styles.statsGrid}>
              <View style={[styles.statCard, { width: statWidth, backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.statTop}>
                  <Text style={[styles.statLabel, { color: theme.textMuted }]}>Tiến độ tổng thể</Text>
                  <FontAwesome6 name="chart-pie" size={14} color={Palette.primary} solid />
                </View>
                <Text style={[styles.statValue, { color: Palette.primary }]}>{overallPct}%</Text>
              </View>

              <View style={[styles.statCard, { width: statWidth, backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.statTop}>
                  <Text style={[styles.statLabel, { color: theme.textMuted }]}>Chặng học tập</Text>
                  <FontAwesome6 name="route" size={14} color="#2563EB" solid />
                </View>
                <Text style={[styles.statValue, { color: theme.ink }]}>
                  {completedStages}/{totalStages}
                </Text>
              </View>

              <View style={[styles.statCard, { width: statWidth, backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.statTop}>
                  <Text style={[styles.statLabel, { color: theme.textMuted }]}>Thời lượng dự kiến</Text>
                  <FontAwesome6 name="clock" size={14} color="#16A34A" regular />
                </View>
                <Text style={[styles.statValue, { color: theme.ink }]}>
                  {formatMinutes(totalMinutes)}
                </Text>
              </View>

              <View style={[styles.statCard, { width: statWidth, backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.statTop}>
                  <Text style={[styles.statLabel, { color: theme.textMuted }]}>Điểm đánh giá gần nhất</Text>
                  <FontAwesome6 name="award" size={14} color="#D97706" solid />
                </View>
                <Text style={[styles.statValue, { color: theme.ink }]}>
                  {latestScore != null ? `${Number(latestScore).toFixed(1)}/10` : 'Chưa có'}
                </Text>
              </View>
            </View>

            {/* 3. Responsive Content Area (65% Left / 35% Right on Landscape Tablet; 1 Column on Portrait/Phone) */}
            {isLandscapeTablet ? (
              <View style={styles.twoColRow}>
                <View style={{ flex: 0.65 }}>
                  <RoadmapTimeline
                    stages={stages}
                    expandedId={expandedId}
                    onToggleStage={(sid) => setExpandedId((prev) => (prev === sid ? null : sid))}
                    onOpenItem={openItem}
                  />
                </View>
                <View style={{ flex: 0.35, gap: Spacing.md }}>
                  {renderContinueCard()}
                  <AiRoadmapAssistantCard
                    recommendations={pendingRecs}
                    analytics={analytics}
                    adapting={adapting}
                    respondingId={respondingId}
                    onAdapt={handleAdapt}
                    onRespond={handleRespondRec}
                  />
                </View>
              </View>
            ) : (
              <View style={{ gap: Spacing.md }}>
                {renderContinueCard()}
                <RoadmapTimeline
                  stages={stages}
                  expandedId={expandedId}
                  onToggleStage={(sid) => setExpandedId((prev) => (prev === sid ? null : sid))}
                  onOpenItem={openItem}
                />
                <AiRoadmapAssistantCard
                  recommendations={pendingRecs}
                  analytics={analytics}
                  adapting={adapting}
                  respondingId={respondingId}
                  onAdapt={handleAdapt}
                  onRespond={handleRespondRec}
                />
              </View>
            )}
          </>
        )}
      </View>

      {/* Goal / Adjust Roadmap Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.borderSubtle }]}>
              <Text style={[styles.modalTitle, { color: theme.ink }]}>
                Điều chỉnh mục tiêu lộ trình
              </Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={10}>
                <FontAwesome6 name="xmark" size={18} color={theme.textSecondary} solid />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingVertical: Spacing.md, gap: Spacing.sm }}>
              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>MỤC TIÊU HỌC TẬP</Text>
              {GOAL_OPTIONS.map((g) => (
                <Pressable
                  key={g.value}
                  onPress={() => setGoalType(g.value)}
                  style={[
                    styles.goalOpt,
                    {
                      borderColor: goalType === g.value ? Palette.primary : theme.border,
                      backgroundColor: goalType === g.value ? theme.surfaceSoft : theme.background,
                    },
                  ]}>
                  <Text
                    style={{
                      color: goalType === g.value ? Palette.primaryDark : theme.text,
                      fontWeight: goalType === g.value ? '700' : '500',
                    }}>
                    {g.label}
                  </Text>
                </Pressable>
              ))}

              {goalType === 'SKILL_IMPROVEMENT' ? (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                    KỸ NĂNG MUỐN CẢI THIỆN
                  </Text>
                  <TextInput
                    style={[styles.input, { borderColor: theme.border, color: theme.ink, backgroundColor: theme.background }]}
                    value={targetSkill}
                    onChangeText={setTargetSkill}
                  />
                </View>
              ) : null}

              <Text style={[styles.fieldLabel, { color: theme.textMuted, marginTop: 6 }]}>
                TRÌNH ĐỘ HIỆN TẠI
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {LEVEL_OPTIONS.map((lv) => (
                  <Pressable
                    key={lv.value}
                    onPress={() => setCurrentLevel(lv.value)}
                    style={[
                      styles.levelChip,
                      {
                        borderColor: currentLevel === lv.value ? Palette.primary : theme.border,
                        backgroundColor: currentLevel === lv.value ? theme.primarySoft : theme.background,
                      },
                    ]}>
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '700',
                        color: currentLevel === lv.value ? Palette.primaryDark : theme.textSecondary,
                      }}>
                      {lv.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={{ gap: 6, marginTop: 6 }}>
                <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                  THỜI GIAN HỌC MỖI NGÀY (PHÚT)
                </Text>
                <TextInput
                  style={[styles.input, { borderColor: theme.border, color: theme.ink, backgroundColor: theme.background }]}
                  keyboardType="numeric"
                  value={dailyMinutes}
                  onChangeText={setDailyMinutes}
                />
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <PrimaryButton
                title="Hủy"
                variant="outline"
                onPress={() => setModalOpen(false)}
                style={{ flex: 1, minHeight: 42 }}
              />
              <PrimaryButton
                title={generating ? 'Đang tạo...' : 'Tạo lộ trình'}
                icon="wand-magic-sparkles"
                loading={generating}
                onPress={handleGenerate}
                style={{ flex: 1.5, minHeight: 42 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  headerContent: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  headerBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: 4,
  },
  pageTitle: {
    fontFamily: 'Lexend',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  goalSubtitle: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  statCard: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  statTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  statLabel: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  statValue: {
    fontFamily: 'Lexend',
    fontSize: 20,
    fontWeight: '800',
  },
  skeletonLine: {
    height: 12,
    borderRadius: 6,
  },
  loadingCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
  },
  noticeBanner: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  noticeText: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 13,
    lineHeight: 19,
  },
  twoColRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.lg,
  },
  continueCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  continueTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  continueStage: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '700',
  },
  continueTitle: {
    fontFamily: 'Lexend',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
  },
  continueMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  continueSub: {
    fontFamily: 'Lexend',
    fontSize: 13,
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalBox: {
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontFamily: 'Lexend',
    fontSize: 17,
    fontWeight: '800',
  },
  fieldLabel: {
    fontFamily: 'Lexend',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  goalOpt: {
    borderWidth: 1.5,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  levelChip: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: 'Lexend',
    fontSize: 14.5,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
});
