import { FontAwesome6 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface CompetencyAiPanelProps {
  insight: Record<string, any> | null;
  loading: boolean;
  error: string | null;
  skills: Record<string, any>[];
  coveragePercent: number;
  onRefresh: () => void;
}

export function CompetencyAiPanel({
  insight,
  loading,
  error,
  skills,
  coveragePercent,
  onRefresh,
}: CompetencyAiPanelProps) {
  const theme = useTheme();
  const router = useRouter();

  const notAssessedNames = skills
    .filter((s) => (s.level || 'NOT_ASSESSED') === 'NOT_ASSESSED')
    .map((s) => String(s.name || ''));

  if (loading) {
    return (
      <View style={[styles.card, { backgroundColor: '#F0F7FF', borderColor: '#7CC4FA' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator size="small" color={Palette.primary} />
          <Text style={{ fontWeight: '700', color: '#134878', fontSize: 13.5 }}>
            AI &amp; RAG đang phân tích hồ sơ năng lực của bạn...
          </Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.card, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Text style={{ flex: 1, fontSize: 13, color: '#991B1B' }}>{error}</Text>
          <Pressable onPress={onRefresh} style={styles.retryBtn}>
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Thử lại</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!insight) return null;

  const strengths: string[] = Array.isArray(insight.strengths) ? insight.strengths : [];
  const weaknesses: string[] = Array.isArray(insight.weaknesses) ? insight.weaknesses : [];
  const recs: Record<string, any>[] = Array.isArray(insight.recommendations) ? insight.recommendations : [];
  const ragCount = Number(insight.ragSourcesCount ?? 0);

  return (
    <View style={[styles.card, { backgroundColor: '#F0F7FF', borderColor: '#7CC4FA' }]}>
      <View style={styles.topRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
          <FontAwesome6 name="wand-magic-sparkles" size={14} color="#1D6FB8" solid />
          <Text style={{ fontWeight: '800', fontSize: 14.5, color: '#134878' }}>
            Phân tích năng lực AI &amp; RAG
          </Text>
        </View>
        {ragCount > 0 ? (
          <View style={styles.ragPill}>
            <Text style={styles.ragPillText}>{ragCount} nguồn RAG</Text>
          </View>
        ) : null}
        <Pressable onPress={onRefresh} style={styles.refreshIconBtn}>
          <FontAwesome6 name="rotate" size={12} color="#134878" solid />
        </Pressable>
      </View>

      {/* Profile completeness note */}
      <Text style={{ fontSize: 12, fontWeight: '700', color: '#B45309', marginBottom: 6 }}>
        Độ bao phủ hồ sơ: {coveragePercent}%
        {coveragePercent < 100
          ? ' (Kết quả phân tích dựa trên các kỹ năng đã có minh chứng thực tế)'
          : ' (Hồ sơ đã đánh giá đầy đủ)'}
      </Text>

      {insight.summaryText ? <Text style={styles.bodyText}>{insight.summaryText}</Text> : null}

      {strengths.length > 0 ? (
        <View style={styles.subBlock}>
          <Text style={[styles.subTitle, { color: '#15803D' }]}>Điểm mạnh đã xác nhận</Text>
          {strengths.map((s, idx) => (
            <Text key={`st-${idx}`} style={styles.bulletText}>
              • {String(s)}
            </Text>
          ))}
        </View>
      ) : null}

      {weaknesses.length > 0 ? (
        <View style={styles.subBlock}>
          <Text style={[styles.subTitle, { color: '#165996' }]}>Kỹ năng &amp; kiến thức cần cải thiện</Text>
          {weaknesses.map((w, idx) => (
            <Text key={`wk-${idx}`} style={styles.bulletText}>
              • {String(w)}
            </Text>
          ))}
        </View>
      ) : null}

      {notAssessedNames.length > 0 ? (
        <View style={styles.subBlock}>
          <Text style={[styles.subTitle, { color: '#475569' }]}>
            Kỹ năng chưa đánh giá ({notAssessedNames.length})
          </Text>
          <Text style={{ fontSize: 12.5, color: '#475569', lineHeight: 18 }}>
            {notAssessedNames.join(', ')} — chưa có bài kiểm tra, hãy hoàn thành đánh giá bổ sung để xác nhận năng lực.
          </Text>
        </View>
      ) : null}

      {recs.length > 0 ? (
        <View style={styles.subBlock}>
          <Text style={[styles.subTitle, { color: '#134878' }]}>Đề xuất học tập từ RAG</Text>
          <View style={{ gap: 6, marginTop: 4 }}>
            {recs.slice(0, 4).map((r, idx) => {
              const hasCourse = Boolean(r.courseId);
              return (
                <Pressable
                  key={`rec-${idx}`}
                  onPress={() => {
                    if (hasCourse) {
                      router.push({
                        pathname: '/course/[id]',
                        params: {
                          id: String(r.courseId),
                          ...(r.lessonId ? { lessonId: String(r.lessonId) } : {}),
                        },
                      });
                    } else if (r.practiceTaskId || r.codingProblemId) {
                      router.push('/learning-path' as any);
                    }
                  }}
                  style={[styles.recRow, { backgroundColor: theme.surface, borderColor: '#BAE0FD' }]}
                >
                  <FontAwesome6 name="book-open-reader" size={13} color={Palette.primary} solid />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F385E' }}>{r.title}</Text>
                    {r.reason ? (
                      <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }} numberOfLines={2}>
                        {r.reason}
                      </Text>
                    ) : null}
                  </View>
                  <FontAwesome6 name="chevron-right" size={12} color="#134878" solid />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  ragPill: {
    backgroundColor: '#1D6FB8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  ragPillText: { color: '#FFFFFF', fontFamily: 'Lexend', fontSize: 11, fontWeight: '700' },
  refreshIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E0EFFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyText: { fontFamily: 'Lexend', fontSize: 13.5, lineHeight: 20, color: '#1E293B' },
  subBlock: { marginTop: 10 },
  subTitle: { fontFamily: 'Lexend', fontSize: 12.5, fontWeight: '800', marginBottom: 3 },
  bulletText: { fontFamily: 'Lexend', fontSize: 13, lineHeight: 19, color: '#334155' },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  retryBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
});
