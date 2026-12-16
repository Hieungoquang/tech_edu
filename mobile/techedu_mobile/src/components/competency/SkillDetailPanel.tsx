import { FontAwesome6 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Palette, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

import {
  formatShortDate,
  getCompetencyLevelMeta,
  getDataSufficiencyLabel,
  getEvidenceSourceLabel,
  getSkillVisual,
  isWebOnlyPracticalSkill,
} from './competencyUtils';

interface SkillDetailPanelProps {
  detail: Record<string, any> | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onClose?: () => void;
  showCloseButton?: boolean;
}

export function SkillDetailPanel({
  detail,
  loading,
  error,
  onRetry,
  onClose,
  showCloseButton,
}: SkillDetailPanelProps) {
  const theme = useTheme();
  const router = useRouter();
  const [pushLoading, setPushLoading] = useState(false);

  if (loading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={Palette.primary} />
        <Text style={{ color: theme.textSecondary, marginTop: 10, fontSize: 13.5 }}>
          Đang tải chi tiết kỹ năng...
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerBox}>
        <FontAwesome6 name="circle-exclamation" size={26} color="#DC2626" solid />
        <Text style={{ color: theme.text, marginTop: 8, textAlign: 'center', fontWeight: '700' }}>{error}</Text>
        {onRetry ? (
          <Pressable style={[styles.primaryBtn, { marginTop: 12 }]} onPress={onRetry}>
            <Text style={styles.primaryBtnText}>Thử lại</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (!detail?.skill) {
    return (
      <View style={styles.centerBox}>
        <FontAwesome6 name="chart-pie" size={28} color={theme.textMuted} solid />
        <Text style={{ color: theme.textSecondary, marginTop: 10, textAlign: 'center', fontSize: 13.5 }}>
          Chọn một kỹ năng trong bản đồ bên trái để xem chi tiết minh chứng và đề xuất học tập.
        </Text>
      </View>
    );
  }

  const skill = detail.skill as Record<string, any>;
  const scoreInfo = detail.scoreInfo as Record<string, any> | null;
  const subSkills: Record<string, any>[] = detail.subSkills || [];
  const evidences: Record<string, any>[] = detail.evidences || [];
  const history: Record<string, any>[] = detail.history || [];
  const relatedMistakes: Record<string, any>[] = detail.relatedMistakes || [];
  const recommendedLessons: Record<string, any>[] = detail.recommendedLessons || [];

  const level = scoreInfo?.level || 'NOT_ASSESSED';
  const isAssessed = level !== 'NOT_ASSESSED' && scoreInfo?.score != null;
  const levelMeta = getCompetencyLevelMeta(level);
  const visual = getSkillVisual(skill.code, skill.name);
  const webPractical = isWebOnlyPracticalSkill(skill.code, skill.name);

  const handleImproveToPath = () => {
    Alert.alert(
      'Đề xuất cải thiện vào lộ trình',
      `Xác nhận thêm đề xuất ôn tập kỹ năng "${skill.name}" vào Lộ trình học tập cá nhân hóa của bạn?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          onPress: async () => {
            setPushLoading(true);
            try {
              const res = await mobileApi.improveCompetencySkill(skill.id);
              Alert.alert('Cập nhật lộ trình', String(res?.message || 'Đã thêm đề xuất vào lộ trình.'), [
                ...(res?.hasLearningPath
                  ? [{ text: 'Mở lộ trình', onPress: () => router.push('/learning-path' as any) }]
                  : []),
                { text: 'Đóng' },
              ]);
            } catch (e: any) {
              Alert.alert('Lỗi', e?.message || 'Không thể gửi đề xuất.');
            } finally {
              setPushLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
      {/* Skill Header */}
      <View style={styles.headerRow}>
        <View style={[styles.skillIconBox, { backgroundColor: visual.bg }]}>
          <FontAwesome6 name={visual.icon} size={20} color={visual.color} solid />
        </View>
        <View style={{ flex: 1 }}>
          {detail.groupName ? (
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: Palette.primary, marginBottom: 2 }}>
              {String(detail.groupName).toUpperCase()}
            </Text>
          ) : null}
          <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text }}>{skill.name}</Text>
          {skill.description ? (
            <Text style={{ fontSize: 13, color: theme.textSecondary, marginTop: 3, lineHeight: 18 }}>
              {skill.description}
            </Text>
          ) : null}
        </View>
        {showCloseButton && onClose ? (
          <Pressable
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
          >
            <FontAwesome6 name="xmark" size={16} color={theme.text} solid />
          </Pressable>
        ) : null}
      </View>

      {/* Score & Status Summary */}
      <View style={[styles.summaryStrip, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textMuted }}>ĐIỂM NĂNG LỰC</Text>
          {isAssessed ? (
            <Text style={{ fontSize: 22, fontWeight: '900', color: levelMeta.color, marginTop: 2 }}>
              {Number(scoreInfo?.score).toFixed(2)} <Text style={{ fontSize: 13, fontWeight: '700' }}>/ 10</Text>
            </Text>
          ) : (
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#64748B', marginTop: 4 }}>Chưa đánh giá</Text>
          )}
        </View>

        <View style={{ alignItems: 'flex-end', gap: 5 }}>
          <View style={[styles.statusPill, { backgroundColor: levelMeta.bg, borderColor: levelMeta.border }]}>
            <FontAwesome6 name={levelMeta.icon} size={11} color={levelMeta.color} solid />
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: levelMeta.color }}>{levelMeta.label}</Text>
          </View>
          <Text style={{ fontSize: 12, color: theme.textSecondary }}>
            {scoreInfo?.evidenceCount ?? 0} minh chứng · {getDataSufficiencyLabel(scoreInfo?.dataSufficiency)}
          </Text>
        </View>
      </View>

      {/* Guidance if not assessed yet */}
      {!isAssessed ? (
        <View style={[styles.noticeBox, { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' }]}>
          <FontAwesome6 name="compass" size={15} color="#475569" solid />
          <Text style={{ flex: 1, fontSize: 13, color: '#334155', lineHeight: 19 }}>
            Kỹ năng này chưa có minh chứng đánh giá. Hãy hoàn thành bài đánh giá năng lực hoặc bài luyện tập liên quan để hệ thống ghi nhận điểm thực tế (không mặc định 0 điểm).
          </Text>
        </View>
      ) : null}

      {/* Web notice for desktop Office / Coding practical */}
      {webPractical ? (
        <View style={[styles.noticeBox, { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' }]}>
          <FontAwesome6 name="desktop" size={14} color="#B45309" solid />
          <Text style={{ flex: 1, fontSize: 12.5, color: '#78350F', lineHeight: 18, fontWeight: '600' }}>
            Các bài thi thực hành phần mềm trên máy tính thực hiện trên trình duyệt Web; kết quả từ Web được tự động đồng bộ vào hồ sơ này.
          </Text>
        </View>
      ) : null}

      {/* Sub-skills */}
      {subSkills.length > 0 ? (
        <View style={[styles.sectionCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>KIẾN THỨC THÀNH PHẦN</Text>
          <View style={{ gap: 8 }}>
            {subSkills.map((sub) => {
              const sMeta = getCompetencyLevelMeta(sub.level);
              const hasScore = sub.level !== 'NOT_ASSESSED' && sub.score != null;
              return (
                <View key={String(sub.id)} style={[styles.subRow, { borderColor: theme.border, backgroundColor: theme.surface }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}>{sub.name}</Text>
                    <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }}>
                      {sMeta.shortLabel} · {sub.evidenceCount ?? 0} minh chứng
                    </Text>
                  </View>
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: hasScore ? sMeta.color : '#64748B' }}>
                    {hasScore ? `${Number(sub.score).toFixed(1)}/10` : 'Chưa đánh giá'}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Evidences */}
      <View style={[styles.sectionCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
          MINH CHỨNG ĐÁNH GIÁ &amp; HỌC TẬP ({evidences.length})
        </Text>
        {evidences.length === 0 ? (
          <Text style={{ fontSize: 13, color: theme.textMuted }}>
            Chưa có minh chứng đánh giá chính thức nào cho kỹ năng này.
          </Text>
        ) : (
          <View style={{ gap: 8 }}>
            {evidences.slice(0, 8).map((ev, idx) => (
              <View key={`ev-${ev.id ?? idx}`} style={[styles.evRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }} numberOfLines={2}>
                    {ev.sourceTitle || 'Minh chứng đánh giá'}
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                    {getEvidenceSourceLabel(ev.sourceType)} · {formatShortDate(ev.recordedAt)}
                  </Text>
                </View>
                <View style={styles.evScoreBadge}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: Palette.primary }}>
                    {ev.normalizedScore != null ? `${Number(ev.normalizedScore).toFixed(1)}/10` : '—'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Related Mistakes */}
      {relatedMistakes.length > 0 ? (
        <View style={[styles.sectionCard, { backgroundColor: '#F0F7FF', borderColor: '#7CC4FA' }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={[styles.sectionTitle, { color: '#134878', marginBottom: 0 }]}>
              LỖI SAI LIÊN QUAN ({relatedMistakes.length})
            </Text>
            <Pressable onPress={() => router.push('/mistakes' as any)}>
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#1D6FB8' }}>Mở Sổ tay lỗi sai →</Text>
            </Pressable>
          </View>
          <View style={{ gap: 6 }}>
            {relatedMistakes.slice(0, 4).map((m) => (
              <Pressable
                key={String(m.id)}
                onPress={() => router.push('/mistakes' as any)}
                style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
              >
                <Text style={{ flex: 1, fontSize: 13, color: '#431407', fontWeight: '600' }} numberOfLines={1}>
                  • {m.title}
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#165996' }}>
                  Sai {m.occurrenceCount ?? 1} lần
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* Recommended Lessons */}
      {recommendedLessons.length > 0 ? (
        <View style={[styles.sectionCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>BÀI GIẢNG &amp; TÀI LIỆU ĐỀ XUẤT</Text>
          <View style={{ gap: 8 }}>
            {recommendedLessons.slice(0, 5).map((ls, idx) => (
              <Pressable
                key={`rl-${ls.lessonId ?? idx}`}
                onPress={() =>
                  router.push({
                    pathname: '/course/[id]',
                    params: { id: String(ls.courseId), ...(ls.lessonId ? { lessonId: String(ls.lessonId) } : {}) },
                  })
                }
                style={[styles.lessonRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
              >
                <FontAwesome6 name="book-open-reader" size={14} color={Palette.primary} solid />
                <Text style={{ flex: 1, fontSize: 13.5, fontWeight: '700', color: theme.text }} numberOfLines={2}>
                  {ls.title}
                </Text>
                <FontAwesome6 name="chevron-right" size={12} color={theme.textMuted} solid />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* History */}
      {history.length > 0 ? (
        <View style={[styles.sectionCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>LỊCH SỬ ĐÁNH GIÁ ({history.length})</Text>
          <View style={{ gap: 6 }}>
            {history.slice(-6).reverse().map((h, idx) => (
              <View key={`sh-${h.id ?? idx}`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12.5, color: theme.textSecondary }}>
                  {formatShortDate(h.recordedAt)} · {h.evidenceCount ?? 0} minh chứng
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                  {h.score != null ? `${Number(h.score).toFixed(2)}/10` : '—'}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Actions */}
      <View style={styles.actionsRow}>
        <Pressable
          style={[styles.primaryBtn, pushLoading && { opacity: 0.7 }]}
          onPress={handleImproveToPath}
          disabled={pushLoading}
        >
          <FontAwesome6 name="route" size={14} color="#FFFFFF" solid />
          <Text style={styles.primaryBtnText}>
            {pushLoading ? 'Đang gửi...' : 'Đưa vào lộ trình'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centerBox: { paddingVertical: 48, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  skillIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
    gap: 12,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  sectionTitle: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.6, marginBottom: 8 },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  evRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  evScoreBadge: {
    backgroundColor: '#F0F7FF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: Palette.primary,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    minWidth: 140,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Lexend', fontSize: 13.5 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 140,
  },
});
