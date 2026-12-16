import { FontAwesome6 } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Palette, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { formatShortDate, getCompetencyLevelMeta } from './competencyUtils';

export function StatusDistributionBar({
  proficient,
  needsImprovement,
  notAssessed,
}: {
  proficient: number;
  needsImprovement: number;
  notAssessed: number;
}) {
  const theme = useTheme();
  const total = proficient + needsImprovement + notAssessed;
  if (total === 0) return null;

  const pPct = (proficient * 100) / total;
  const nPct = (needsImprovement * 100) / total;
  const uPct = (notAssessed * 100) / total;

  return (
    <View style={{ marginTop: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.textSecondary }}>
          Phân bố trạng thái năng lực
        </Text>
        <Text style={{ fontSize: 12, color: theme.textMuted }}>{total} kỹ năng</Text>
      </View>
      <View style={[styles.distTrack, { backgroundColor: theme.surfaceSoft }]}>
        {pPct > 0 ? <View style={{ width: `${pPct}%`, backgroundColor: '#16A34A', height: '100%' }} /> : null}
        {nPct > 0 ? <View style={{ width: `${nPct}%`, backgroundColor: '#1D6FB8', height: '100%' }} /> : null}
        {uPct > 0 ? <View style={{ width: `${uPct}%`, backgroundColor: '#CBD5E1', height: '100%' }} /> : null}
      </View>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Đạt ngưỡng ({proficient})</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#1D6FB8' }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Cần cải thiện ({needsImprovement})</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#94A3B8' }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Chưa đánh giá ({notAssessed})</Text>
        </View>
      </View>
    </View>
  );
}

export function CompetencyRadarOrBarChart({
  skills,
  chartSize = 230,
}: {
  skills: Record<string, any>[];
  chartSize?: number;
}) {
  const theme = useTheme();

  const assessed = useMemo(
    () =>
      skills.filter(
        (s) => s.level && s.level !== 'NOT_ASSESSED' && s.score != null && !Number.isNaN(Number(s.score))
      ),
    [skills]
  );

  if (assessed.length === 0) {
    return (
      <View style={[styles.emptyBox, { borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}>
        <FontAwesome6 name="chart-simple" size={24} color={theme.textMuted} solid />
        <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text, marginTop: 8 }}>
          Chưa đủ dữ liệu biểu đồ năng lực
        </Text>
        <Text style={{ fontSize: 12.5, color: theme.textSecondary, textAlign: 'center', marginTop: 4 }}>
          Hãy hoàn thành ít nhất một bài đánh giá năng lực để hệ thống ghi nhận điểm số thực tế (0–10).
        </Text>
      </View>
    );
  }

  // Fallback to clean horizontal bar chart when fewer than 3 assessed skills
  if (assessed.length < 3) {
    return (
      <View>
        <Text style={{ fontSize: 12, color: theme.textSecondary, marginBottom: 10 }}>
          Hiện có {assessed.length} kỹ năng đã đánh giá (cần tối thiểu 3 kỹ năng để vẽ biểu đồ Radar; hiển thị biểu đồ thanh 0–10 thay thế).
        </Text>
        <View style={{ gap: 10 }}>
          {assessed.map((sk) => {
            const val = Math.max(0, Math.min(10, Number(sk.score)));
            const meta = getCompetencyLevelMeta(sk.level);
            return (
              <View key={String(sk.competencyId)} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                    {sk.name}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: meta.color }}>
                    {val.toFixed(1)}/10
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: theme.surfaceSoft }]}>
                  <View style={[styles.barFill, { width: `${val * 10}%`, backgroundColor: meta.color }]} />
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  }

  // Geometric Radar Chart (0 - 10) for >= 3 assessed skills
  const pad = 42;
  const boxSize = chartSize + pad * 2;
  const cx = boxSize / 2;
  const cy = boxSize / 2;
  const maxR = chartSize / 2;
  const n = assessed.length;

  const points = assessed.map((sk, idx) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * idx) / n;
    const score = Math.max(0, Math.min(10, Number(sk.score)));
    const r = (score / 10) * maxR;
    return {
      sk,
      score,
      angle,
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      axX: cx + maxR * Math.cos(angle),
      axY: cy + maxR * Math.sin(angle),
      lblX: cx + (maxR + 22) * Math.cos(angle),
      lblY: cy + (maxR + 18) * Math.sin(angle),
    };
  });

  const rings = [0.25, 0.5, 0.75, 1];

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: boxSize, height: boxSize, position: 'relative' }}>
        {/* Concentric Grid Rings */}
        {rings.map((ratio) => {
          const d = maxR * 2 * ratio;
          return (
            <View
              key={`ring-${ratio}`}
              style={{
                position: 'absolute',
                left: cx - d / 2,
                top: cy - d / 2,
                width: d,
                height: d,
                borderRadius: d / 2,
                borderWidth: 1,
                borderColor: ratio === 1 ? '#CBD5E1' : '#E2E8F0',
                borderStyle: ratio === 1 ? 'solid' : 'dashed',
              }}
            />
          );
        })}

        {/* Radial Axes */}
        {points.map((p, idx) => {
          const deg = (p.angle * 180) / Math.PI;
          return (
            <View
              key={`ax-${idx}`}
              style={{
                position: 'absolute',
                left: cx,
                top: cy,
                width: maxR,
                height: 1,
                backgroundColor: '#E2E8F0',
                transformOrigin: 'left center',
                transform: [{ rotate: `${deg}deg` }],
              }}
            />
          );
        })}

        {/* Polygon Segments connecting assessed points */}
        {points.map((p, idx) => {
          const next = points[(idx + 1) % points.length];
          const dx = next.x - p.x;
          const dy = next.y - p.y;
          const len = Math.sqrt(dx * dx + dy * dy);
          const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
          return (
            <View
              key={`seg-${idx}`}
              style={{
                position: 'absolute',
                left: p.x,
                top: p.y,
                width: len,
                height: 2.5,
                backgroundColor: Palette.primary,
                transformOrigin: 'left center',
                transform: [{ rotate: `${deg}deg` }],
              }}
            />
          );
        })}

        {/* Data Nodes */}
        {points.map((p, idx) => (
          <View
            key={`pt-${idx}`}
            style={{
              position: 'absolute',
              left: p.x - 5,
              top: p.y - 5,
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: Palette.primary,
              borderWidth: 2,
              borderColor: '#FFFFFF',
            }}
          />
        ))}

        {/* Axis Labels */}
        {points.map((p, idx) => {
          const shortName = String(p.sk.name || '').length > 14 ? `${String(p.sk.name).slice(0, 13)}…` : p.sk.name;
          return (
            <View
              key={`lbl-${idx}`}
              style={{
                position: 'absolute',
                left: p.lblX - 44,
                top: p.lblY - 14,
                width: 88,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.text, textAlign: 'center' }} numberOfLines={1}>
                {shortName}
              </Text>
              <Text style={{ fontSize: 10, fontWeight: '800', color: Palette.primary }}>
                {p.score.toFixed(1)}
              </Text>
            </View>
          );
        })}
      </View>

      <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 4, textAlign: 'center' }}>
        Thang điểm 0–10 · Chỉ hiển thị {assessed.length} kỹ năng đã có kết quả đánh giá
      </Text>
    </View>
  );
}

export function CompetencyHistoryChart({
  history,
  skills,
}: {
  history: Record<string, any>[];
  skills: Record<string, any>[];
}) {
  const theme = useTheme();
  const [selectedSkillId, setSelectedSkillId] = useState<number | 'ALL'>('ALL');

  const skillNameMap = useMemo(() => {
    const map: Record<number, string> = {};
    skills.forEach((s) => {
      if (s.competencyId != null) map[Number(s.competencyId)] = String(s.name || '');
    });
    return map;
  }, [skills]);

  const filteredHistory = useMemo(() => {
    const validIds = new Set(skills.map((s) => Number(s.competencyId)));
    const groupScoped = history.filter((h) => validIds.has(Number(h.competencyId)));
    if (selectedSkillId === 'ALL') return groupScoped.slice(-12);
    return groupScoped.filter((h) => Number(h.competencyId) === selectedSkillId).slice(-12);
  }, [history, skills, selectedSkillId]);

  const skillsWithHistory = useMemo(() => {
    const ids = new Set(history.map((h) => Number(h.competencyId)));
    return skills.filter((s) => ids.has(Number(s.competencyId)));
  }, [history, skills]);

  return (
    <View>
      {skillsWithHistory.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={() => setSelectedSkillId('ALL')}
              style={[
                styles.histChip,
                {
                  backgroundColor: selectedSkillId === 'ALL' ? '#F0F7FF' : theme.surfaceSoft,
                  borderColor: selectedSkillId === 'ALL' ? Palette.primary : theme.border,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: selectedSkillId === 'ALL' ? '#165996' : theme.text }}>
                Tất cả kỹ năng
              </Text>
            </Pressable>
            {skillsWithHistory.map((sk) => {
              const active = selectedSkillId === Number(sk.competencyId);
              return (
                <Pressable
                  key={String(sk.competencyId)}
                  onPress={() => setSelectedSkillId(Number(sk.competencyId))}
                  style={[
                    styles.histChip,
                    {
                      backgroundColor: active ? '#F0F7FF' : theme.surfaceSoft,
                      borderColor: active ? Palette.primary : theme.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#165996' : theme.text }}>
                    {sk.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      ) : null}

      {filteredHistory.length === 0 ? (
        <View style={[styles.emptyBox, { borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}>
          <FontAwesome6 name="clock-rotate-left" size={22} color={theme.textMuted} solid />
          <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text, marginTop: 8 }}>
            Chưa có lịch sử phát triển năng lực
          </Text>
          <Text style={{ fontSize: 12.5, color: theme.textSecondary, textAlign: 'center', marginTop: 4 }}>
            Biểu đồ sẽ hiển thị khi bạn hoàn thành các lần đánh giá hoặc ôn tập thực tế theo thời gian.
          </Text>
        </View>
      ) : (
        <View style={styles.histCols}>
          {filteredHistory.map((h, idx) => {
            const val = Math.max(0, Math.min(10, Number(h.score ?? 0)));
            const meta = getCompetencyLevelMeta(h.level);
            return (
              <View key={`h-${h.id ?? idx}`} style={styles.histBarWrap}>
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: meta.color }}>{val.toFixed(1)}</Text>
                <View style={[styles.histColTrack, { backgroundColor: theme.surfaceSoft }]}>
                  <View style={[styles.histColFill, { height: `${Math.max(8, val * 10)}%`, backgroundColor: meta.color }]} />
                </View>
                <Text style={{ fontSize: 9.5, color: theme.textMuted }} numberOfLines={1}>
                  {formatShortDate(h.recordedAt).slice(0, 5) || `#${idx + 1}`}
                </Text>
                <Text style={{ fontSize: 9.5, color: theme.textSecondary, fontWeight: '600' }} numberOfLines={1}>
                  {skillNameMap[Number(h.competencyId)] || ''}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  distTrack: {
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontFamily: 'Lexend', fontSize: 12, fontWeight: '600' },
  emptyBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barTrack: { height: 10, borderRadius: 999, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 999 },
  histChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  histCols: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingTop: 8,
  },
  histBarWrap: { flex: 1, alignItems: 'center', gap: 4, minWidth: 34 },
  histColTrack: {
    width: 18,
    height: 92,
    borderRadius: 999,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  histColFill: { width: '100%', borderRadius: 999 },
});
