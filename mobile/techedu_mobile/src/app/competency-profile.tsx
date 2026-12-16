import { FontAwesome6 } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { CompetencyAiPanel } from '@/components/competency/CompetencyAiPanel';
import {
  CompetencyHistoryChart,
  CompetencyRadarOrBarChart,
  StatusDistributionBar,
} from '@/components/competency/CompetencyCharts';
import {
  getCompetencyLevelMeta,
  getSkillVisual,
  isCodingGroup,
} from '@/components/competency/competencyUtils';
import { SkillDetailPanel } from '@/components/competency/SkillDetailPanel';
import { Palette, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

type SkillFilter = 'ALL' | 'ASSESSED' | 'NEEDS_IMPROVEMENT' | 'NOT_ASSESSED';

const SKILL_FILTERS: { key: SkillFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'ASSESSED', label: 'Đã đánh giá' },
  { key: 'NEEDS_IMPROVEMENT', label: 'Cần cải thiện' },
  { key: 'NOT_ASSESSED', label: 'Chưa đánh giá' },
];

export default function CompetencyProfileScreen() {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isTwoCol = width >= 900 && width > height;
  const isCompact = width < 640;

  const [groupCode, setGroupCode] = useState('TIN_HOC_CO_BAN');
  const [skillFilter, setSkillFilter] = useState<SkillFilter>('ALL');

  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [insight, setInsight] = useState<Record<string, any> | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  const [selectedSkillId, setSelectedSkillId] = useState<number | null>(null);
  const [skillDetail, setSkillDetail] = useState<Record<string, any> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const selectedIdRef = useRef<number | null>(null);
  selectedIdRef.current = selectedSkillId;

  const loadSkillDetail = useCallback(async (competencyId: number, openModal = false) => {
    setSelectedSkillId(competencyId);
    if (openModal) setMobileDetailOpen(true);
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await mobileApi.getCompetencySkillDetail(competencyId);
      setSkillDetail(res);
    } catch (e: any) {
      setDetailError(e?.message || 'Không thể tải chi tiết kỹ năng.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const loadProfile = useCallback(
    async (targetGroup: string, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await mobileApi.getCompetencyProfile(targetGroup);
        setData(res);

        const list: Record<string, any>[] = Array.isArray(res?.skills) ? res.skills : [];
        if (list.length > 0 && isTwoCol) {
          const prevOk =
            selectedIdRef.current != null && list.some((s) => s.competencyId === selectedIdRef.current);
          if (prevOk && selectedIdRef.current != null) {
            loadSkillDetail(selectedIdRef.current, false);
          } else {
            // Auto-select an assessed or priority skill first
            const prioritySkill =
              list.find((s) => s.level === 'NEEDS_IMPROVEMENT' || s.level === 'BASIC') ||
              list.find((s) => s.level && s.level !== 'NOT_ASSESSED') ||
              list[0];
            if (prioritySkill?.competencyId) {
              loadSkillDetail(prioritySkill.competencyId, false);
            }
          }
        } else if (list.length === 0) {
          setSelectedSkillId(null);
          setSkillDetail(null);
        }
      } catch (e: any) {
        setError(e?.message || 'Không thể tải Hồ sơ năng lực.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isTwoCol, loadSkillDetail]
  );

  useEffect(() => {
    loadProfile(groupCode);
  }, [groupCode, loadProfile]);

  const handleAnalyzeAi = async (forceRefresh = false) => {
    setInsightLoading(true);
    setInsightError(null);
    try {
      const res = await mobileApi.getCompetencyAiInsights(groupCode, forceRefresh);
      setInsight(res);
    } catch (e: any) {
      setInsightError(e?.message || 'Không thể kết nối dịch vụ AI phân tích năng lực.');
    } finally {
      setInsightLoading(false);
    }
  };

  const profile = data?.profile || {};
  const summary = data?.summary || {};
  const rawGroups: Record<string, any>[] = data?.groups || [];
  // Hide pure Coding group on Mobile while preserving Web & DB data
  const groups = useMemo(() => rawGroups.filter((g) => !isCodingGroup(g)), [rawGroups]);
  const skills: Record<string, any>[] = data?.skills || [];
  const history: Record<string, any>[] = data?.history || [];

  const totalSkills = Number(summary.totalSkillsCount ?? (Number(profile.assessedSkillsCount ?? 0) + Number(profile.notAssessedCount ?? 0)));
  const assessedCount = Number(summary.assessedSkillsCount ?? profile.assessedSkillsCount ?? 0);
  const proficientCount = Number(summary.proficientOrAboveCount ?? profile.proficientOrAboveCount ?? 0);
  const needsImproveCount = Number(
    (summary.needsImprovementCount ?? profile.needsImprovementCount ?? 0) +
      (summary.basicOrIntermediateCount ?? 0)
  );
  const notAssessedCount = Number(summary.notAssessedCount ?? profile.notAssessedCount ?? 0);
  const coveragePercent = Number(
    summary.coveragePercent ?? (totalSkills > 0 ? Math.round((assessedCount * 1000) / totalSkills) / 10 : 0)
  );
  const passRatePercent = Number(
    summary.passRatePercent ?? (assessedCount > 0 ? Math.round((proficientCount * 1000) / assessedCount) / 10 : 0)
  );
  const isProvisionalOverall = Boolean(summary.isProvisionalOverall ?? assessedCount < totalSkills);
  const assessedAvgScore = summary.assessedOverallScore ?? profile.overallScore;

  const filteredSkills = useMemo(() => {
    return skills.filter((sk) => {
      const lvl = (sk.level || 'NOT_ASSESSED').toUpperCase();
      if (skillFilter === 'ASSESSED') return lvl !== 'NOT_ASSESSED';
      if (skillFilter === 'NEEDS_IMPROVEMENT') {
        return lvl === 'NEEDS_IMPROVEMENT' || lvl === 'BASIC' || lvl === 'INTERMEDIATE';
      }
      if (skillFilter === 'NOT_ASSESSED') return lvl === 'NOT_ASSESSED';
      return true;
    });
  }, [skills, skillFilter]);

  const statCards = [
    {
      label: isProvisionalOverall ? 'Điểm TB đã đánh giá (Tạm thời)' : 'Điểm năng lực tổng thể',
      value: assessedAvgScore != null ? `${Number(assessedAvgScore).toFixed(2)}/10` : 'Chưa đủ dữ liệu',
      sub:
        assessedCount === 0
          ? 'Chưa có bài đánh giá'
          : isProvisionalOverall
            ? `Tính trên ${assessedCount}/${totalSkills} kỹ năng`
            : 'Đánh giá đầy đủ',
      color: '#1D6FB8',
      bg: '#F0F7FF',
      icon: 'gauge-high' as const,
    },
    {
      label: 'Độ bao phủ đánh giá',
      value: `${assessedCount}/${totalSkills}`,
      sub: `${coveragePercent}% tổng số kỹ năng`,
      color: '#2563EB',
      bg: '#EFF6FF',
      icon: 'layer-group' as const,
    },
    {
      label: 'Kỹ năng đạt ngưỡng',
      value: String(proficientCount),
      sub: assessedCount > 0 ? `Tỷ lệ đạt: ${passRatePercent}%` : 'Chưa có dữ liệu đạt',
      color: '#16A34A',
      bg: '#F0FDF4',
      icon: 'circle-check' as const,
    },
    {
      label: 'Chưa đánh giá',
      value: String(notAssessedCount),
      sub: `Cần cải thiện: ${needsImproveCount}`,
      color: '#64748B',
      bg: '#F1F5F9',
      icon: 'circle-minus' as const,
    },
  ];

  const renderSkillCard = (sk: Record<string, any>) => {
    const lvl = sk.level || 'NOT_ASSESSED';
    const isAssessed = lvl !== 'NOT_ASSESSED' && sk.score != null;
    const meta = getCompetencyLevelMeta(lvl);
    const visual = getSkillVisual(sk.code, sk.name);
    const isSelected = selectedSkillId === sk.competencyId;
    const pct = isAssessed ? Math.min(100, Math.max(0, Number(sk.score) * 10)) : 0;

    return (
      <Pressable
        key={String(sk.competencyId)}
        onPress={() => loadSkillDetail(sk.competencyId, !isTwoCol)}
        style={({ pressed }) => [
          styles.skillCard,
          {
            backgroundColor: isSelected ? '#F0F7FF' : theme.surface,
            borderColor: isSelected ? Palette.primary : theme.border,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
      >
        <View style={styles.skillTop}>
          <View style={[styles.skillIcon, { backgroundColor: visual.bg }]}>
            <FontAwesome6 name={visual.icon} size={16} color={visual.color} solid />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: isSelected ? '#134878' : theme.text }}>
              {sk.name}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
              <View style={[styles.levelBadge, { backgroundColor: meta.bg, borderColor: meta.border }]}>
                <FontAwesome6 name={meta.icon} size={10} color={meta.color} solid />
                <Text style={{ fontSize: 11, fontWeight: '700', color: meta.color }}>{meta.shortLabel}</Text>
              </View>
              <Text style={{ fontSize: 11.5, color: theme.textSecondary }}>
                {sk.evidenceCount ?? 0} minh chứng
              </Text>
              {isAssessed && sk.provisional ? (
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#D97706' }}>· Tạm thời</Text>
              ) : null}
              {Number(sk.relatedMistakesCount ?? 0) > 0 ? (
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#DC2626' }}>
                  · {sk.relatedMistakesCount} lỗi sai
                </Text>
              ) : null}
            </View>
          </View>

          <View style={{ alignItems: 'flex-end' }}>
            {isAssessed ? (
              <Text style={{ fontSize: 16, fontWeight: '900', color: meta.color }}>
                {Number(sk.score).toFixed(1)}
                <Text style={{ fontSize: 11.5, fontWeight: '700' }}>/10</Text>
              </Text>
            ) : (
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B' }}>Chưa đánh giá</Text>
            )}
          </View>
        </View>

        {isAssessed ? (
          <View style={[styles.track, { backgroundColor: theme.surfaceSoft }]}>
            <View style={[styles.fill, { width: `${pct}%`, backgroundColor: meta.color }]} />
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{
        paddingHorizontal: isCompact ? 12 : 24,
        paddingTop: 16,
        paddingBottom: 88,
        maxWidth: 1280,
        width: '100%',
        alignSelf: 'center',
      }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadProfile(groupCode, true)} />}
    >
      {/* Header Card: Single Title + Short Description + AI Button */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[styles.headerRow, isCompact && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.pageTitle, { color: theme.text }]}>Hồ sơ năng lực</Text>
            <Text style={{ fontSize: 13.5, color: theme.textSecondary, marginTop: 3, lineHeight: 19 }}>
              Theo dõi điểm đánh giá thực tế, độ bao phủ kỹ năng, minh chứng học tập và nhận phân tích AI + RAG.
            </Text>
          </View>
          <Pressable
            onPress={() => handleAnalyzeAi(false)}
            disabled={insightLoading}
            style={({ pressed }) => [
              styles.aiBtn,
              { opacity: insightLoading ? 0.7 : pressed ? 0.9 : 1 },
            ]}
          >
            <FontAwesome6 name="wand-magic-sparkles" size={14} color="#FFFFFF" solid />
            <Text style={styles.aiBtnText}>
              {insightLoading ? 'Đang phân tích...' : 'AI phân tích năng lực'}
            </Text>
          </Pressable>
        </View>

        {/* 4 Stat Cards */}
        <View style={styles.statsGrid}>
          {statCards.map((sc) => (
            <View
              key={sc.label}
              style={[
                styles.statCard,
                {
                  backgroundColor: theme.surfaceSoft,
                  borderColor: theme.border,
                  minWidth: isCompact ? '47%' : 180,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={[styles.statIconWrap, { backgroundColor: sc.bg }]}>
                  <FontAwesome6 name={sc.icon} size={13} color={sc.color} solid />
                </View>
                <Text style={{ fontSize: 18, fontWeight: '900', color: sc.color }}>{sc.value}</Text>
              </View>
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text, marginTop: 6 }}>{sc.label}</Text>
              <Text style={{ fontSize: 11.5, color: theme.textSecondary, marginTop: 2 }}>{sc.sub}</Text>
            </View>
          ))}
        </View>

        {/* Profile Completion Progress Bar */}
        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.textSecondary }}>
              Tiến độ hoàn thiện hồ sơ năng lực
            </Text>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: Palette.primary }}>
              {coveragePercent}% ({assessedCount}/{totalSkills} kỹ năng)
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: theme.surfaceSoft, marginTop: 0 }]}>
            <View style={[styles.fill, { width: `${coveragePercent}%`, backgroundColor: Palette.primary }]} />
          </View>
        </View>

        <StatusDistributionBar
          proficient={proficientCount}
          needsImprovement={needsImproveCount}
          notAssessed={notAssessedCount}
        />
      </View>

      {/* Group Tabs + Skill Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {groups.map((g) => {
            const active = groupCode === g.code;
            return (
              <Pressable
                key={g.code}
                onPress={() => setGroupCode(g.code)}
                style={[
                  styles.groupTab,
                  {
                    borderColor: active ? Palette.primary : theme.border,
                    backgroundColor: active ? '#F0F7FF' : theme.surface,
                  },
                ]}
              >
                <Text style={{ color: active ? '#165996' : theme.text, fontWeight: '700', fontSize: 13.5 }}>
                  {g.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {SKILL_FILTERS.map((sf) => {
            const active = skillFilter === sf.key;
            return (
              <Pressable
                key={sf.key}
                onPress={() => setSkillFilter(sf.key)}
                style={[
                  styles.filterChip,
                  {
                    borderColor: active ? Palette.primary : theme.border,
                    backgroundColor: active ? Palette.primary : theme.surface,
                  },
                ]}
              >
                <Text style={{ color: active ? '#FFFFFF' : theme.textSecondary, fontWeight: '700', fontSize: 12.5 }}>
                  {sf.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Main Content */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
          <Text style={{ color: theme.textSecondary, marginTop: 10 }}>Đang tải bản đồ năng lực...</Text>
        </View>
      ) : error ? (
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, alignItems: 'center' }]}>
          <FontAwesome6 name="circle-exclamation" size={28} color="#DC2626" solid />
          <Text style={{ color: theme.text, fontWeight: '700', marginTop: 8 }}>{error}</Text>
          <Pressable style={[styles.aiBtn, { marginTop: 12 }]} onPress={() => loadProfile(groupCode)}>
            <Text style={styles.aiBtnText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ flexDirection: isTwoCol ? 'row' : 'column', gap: 16, alignItems: 'flex-start' }}>
          {/* LEFT COLUMN (55% on Landscape Tablet): Skill Map + Radar/Bar + History */}
          <View style={{ flex: isTwoCol ? 55 : undefined, width: isTwoCol ? undefined : '100%' }}>
            {!isTwoCol ? (
              <CompetencyAiPanel
                insight={insight}
                loading={insightLoading}
                error={insightError}
                skills={skills}
                coveragePercent={coveragePercent}
                onRefresh={() => handleAnalyzeAi(true)}
              />
            ) : null}

            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Bản đồ kỹ năng ({filteredSkills.length})
            </Text>

            {filteredSkills.length === 0 ? (
              <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, alignItems: 'center' }]}>
                <Text style={{ color: theme.textSecondary }}>Không có kỹ năng nào phù hợp với bộ lọc hiện tại.</Text>
              </View>
            ) : (
              filteredSkills.map(renderSkillCard)
            )}

            {/* Radar / Bar Chart */}
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, marginTop: 4 }]}>
              <Text style={[styles.chartTitle, { color: theme.text }]}>Biểu đồ năng lực (Thang 0–10)</Text>
              <CompetencyRadarOrBarChart skills={skills} />
            </View>

            {/* Competency Development History */}
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.chartTitle, { color: theme.text }]}>Lịch sử phát triển năng lực</Text>
              <CompetencyHistoryChart history={history} skills={skills} />
            </View>
          </View>

          {/* RIGHT COLUMN (45% on Landscape Tablet): AI + Skill Detail */}
          {isTwoCol ? (
            <View style={{ flex: 45 }}>
              <CompetencyAiPanel
                insight={insight}
                loading={insightLoading}
                error={insightError}
                skills={skills}
                coveragePercent={coveragePercent}
                onRefresh={() => handleAnalyzeAi(true)}
              />
              <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <SkillDetailPanel
                  detail={skillDetail}
                  loading={detailLoading}
                  error={detailError}
                  onRetry={selectedSkillId ? () => loadSkillDetail(selectedSkillId, false) : undefined}
                />
              </View>
            </View>
          ) : null}
        </View>
      )}

      {/* Portrait Tablet & Phone Skill Detail Modal */}
      <Modal
        visible={!isTwoCol && mobileDetailOpen}
        animationType="slide"
        onRequestClose={() => setMobileDetailOpen(false)}
      >
        <View style={[styles.mobileDetailWrap, { backgroundColor: theme.surface }]}>
          <SkillDetailPanel
            detail={skillDetail}
            loading={detailLoading}
            error={detailError}
            showCloseButton
            onClose={() => setMobileDetailOpen(false)}
            onRetry={selectedSkillId ? () => loadSkillDetail(selectedSkillId, false) : undefined}
          />
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pageTitle: { fontFamily: 'Lexend', fontSize: 22, fontWeight: '900' },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: Palette.primary,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 12,
  },
  aiBtnText: { color: '#FFFFFF', fontWeight: '800', fontFamily: 'Lexend', fontSize: 13.5 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  statIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTab: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  sectionTitle: { fontFamily: 'Lexend', fontSize: 16, fontWeight: '800', marginBottom: 10 },
  chartTitle: { fontFamily: 'Lexend', fontSize: 15, fontWeight: '800', marginBottom: 12 },
  skillCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  skillTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  skillIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  track: {
    height: 8,
    borderRadius: 999,
    marginTop: 10,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 999 },
  centerBox: { paddingVertical: 44, alignItems: 'center', justifyContent: 'center' },
  mobileDetailWrap: { flex: 1, paddingHorizontal: 16, paddingTop: 48, paddingBottom: 16 },
});
