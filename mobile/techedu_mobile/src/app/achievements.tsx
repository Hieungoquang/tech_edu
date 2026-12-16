import { FontAwesome6 } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  formatAchievementDate,
  getBadgeVisual,
  getXpActionMeta,
  normalizeBadgeCategory,
} from '@/components/achievements/achievementUtils';
import { BadgeDetailModal } from '@/components/achievements/BadgeDetailModal';
import { EmptyState } from '@/components/ui/common';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { AchievementsResponse, BadgeCatalogItem, XpLogItem } from '@/types/api';

type Segment = 'badges' | 'xp';
type StatusFilter = 'ALL' | 'EARNED' | 'UNEARNED';
type TimeFilter = 'ALL' | '7D' | '30D';

export default function AchievementsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();

  const isLandscapeTablet = width >= 1100 && width > height;
  const isTablet = width >= 768;
  const numColumns = isLandscapeTablet ? 4 : isTablet ? 3 : 2;
  const isCompact = width < 640;

  const [data, setData] = useState<AchievementsResponse | null>(null);
  const [segment, setSegment] = useState<Segment>('badges');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('ALL');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [selectedBadge, setSelectedBadge] = useState<BadgeCatalogItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!user) {
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await mobileApi.getAchievements();
        setData(res);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu thành tích.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user]
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const badgeCatalog = useMemo(() => data?.badgeCatalog || [], [data]);
  const xpHistory = useMemo(() => data?.xpHistory || [], [data]);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const b of badgeCatalog) {
      const cat = normalizeBadgeCategory(b.category);
      if (!seen.has(cat)) {
        seen.add(cat);
        list.push(cat);
      }
    }
    return list;
  }, [badgeCatalog]);

  const filteredBadges = useMemo(() => {
    return badgeCatalog.filter((b) => {
      const earned = Boolean(b.earned);
      if (statusFilter === 'EARNED' && !earned) return false;
      if (statusFilter === 'UNEARNED' && earned) return false;
      if (categoryFilter !== 'ALL' && normalizeBadgeCategory(b.category) !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [badgeCatalog, statusFilter, categoryFilter]);

  const xpActionTypes = useMemo(() => {
    const seen = new Set<string>();
    const list: { key: string; label: string }[] = [];
    for (const log of xpHistory) {
      const key = (log.actionType || 'OTHER').toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({ key, label: getXpActionMeta(key).label });
      }
    }
    return list;
  }, [xpHistory]);

  const filteredXp = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    return xpHistory.filter((log) => {
      if (actionFilter !== 'ALL' && (log.actionType || 'OTHER').toUpperCase() !== actionFilter) {
        return false;
      }
      if (timeFilter !== 'ALL' && log.createdAt) {
        const ts = new Date(log.createdAt).getTime();
        if (!Number.isNaN(ts)) {
          const days = timeFilter === '7D' ? 7 : 30;
          if (now - ts > days * dayMs) return false;
        }
      }
      return true;
    });
  }, [xpHistory, actionFilter, timeFilter]);

  if (!user) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <EmptyState
          icon="medal"
          title="Đăng nhập để xem Thành tích"
          subtitle="Theo dõi điểm XP, chuỗi ngày học và bộ sưu tập huy hiệu cá nhân của bạn."
          actionLabel="Đăng nhập"
          onAction={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  const earnedCount = Number(data?.earnedCount ?? 0);
  const totalBadges = Number(data?.totalBadges ?? badgeCatalog.length);
  const unearnedCount = Math.max(0, totalBadges - earnedCount);
  const collectionPct = totalBadges > 0 ? Math.round((earnedCount * 100) / totalBadges) : 0;
  const totalXp = Number(data?.totalXp ?? 0);
  const level = Number(data?.level ?? 1);
  const levelProgress = Number(data?.levelProgress ?? 0);
  const xpPct = Math.max(4, Math.min(100, Math.round((levelProgress / 200) * 100)));
  const currentStreak = Number(data?.streak ?? 0);
  const longestStreak = Number(data?.longestStreak ?? currentStreak);

  const renderBadgeCard = ({ item }: { item: BadgeCatalogItem }) => {
    const earned = Boolean(item.earned);
    const visual = getBadgeVisual(item);
    const name = item.badgeName || item.name || 'Huy hiệu';
    const desc = item.badgeDescription || item.description || '';
    const hasProgress =
      typeof item.currentValue === 'number' &&
      typeof item.targetValue === 'number' &&
      item.targetValue > 0;
    const progPct = hasProgress
      ? Math.min(100, Math.round((item.currentValue! * 100) / item.targetValue!))
      : earned
        ? 100
        : 0;

    return (
      <Pressable
        onPress={() => setSelectedBadge(item)}
        style={({ pressed }) => [
          styles.badgeCard,
          {
            backgroundColor: earned ? '#F0F7FF' : theme.surface,
            borderColor: earned ? '#7CC4FA' : theme.border,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
      >
        <View style={styles.badgeTop}>
          <View
            style={[
              styles.badgeIconBox,
              {
                backgroundColor: earned ? visual.bg : theme.surfaceSoft,
                opacity: earned ? 1 : 0.72,
              },
            ]}
          >
            <FontAwesome6
              name={visual.icon}
              size={18}
              color={earned ? visual.color : theme.textMuted}
              solid
            />
          </View>
          <View
            style={[
              styles.badgeStatusPill,
              {
                backgroundColor: earned ? '#DCFCE7' : theme.surfaceSoft,
                borderColor: earned ? '#86EFAC' : theme.border,
              },
            ]}
          >
            <Text style={{ fontSize: 10.5, fontWeight: '800', color: earned ? '#15803D' : theme.textSecondary }}>
              {earned ? 'Đã đạt' : `+${item.xpReward ?? 0} XP`}
            </Text>
          </View>
        </View>

        <Text style={[styles.badgeName, { color: theme.text }]} numberOfLines={2}>
          {name}
        </Text>
        <Text style={[styles.badgeDesc, { color: theme.textSecondary }]} numberOfLines={2}>
          {desc}
        </Text>

        {hasProgress ? (
          <View style={{ marginTop: 'auto', paddingTop: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                {item.currentValue}/{item.targetValue}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '800', color: earned ? '#16A34A' : Palette.primary }}>
                {progPct}%
              </Text>
            </View>
            <View style={[styles.miniTrack, { backgroundColor: theme.surfaceSoft }]}>
              <View
                style={[
                  styles.miniFill,
                  { width: `${progPct}%`, backgroundColor: earned ? '#16A34A' : Palette.primary },
                ]}
              />
            </View>
          </View>
        ) : (
          <View style={{ marginTop: 'auto', paddingTop: 10 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: earned ? '#16A34A' : theme.textMuted }}>
              {earned ? 'Đã mở khóa' : 'Chưa đạt'}
            </Text>
          </View>
        )}
      </Pressable>
    );
  };

  const OverviewHeader = data ? (
    <View style={{ gap: 12, marginBottom: 14 }}>
      {/* Clean Pastel Overview Card */}
      <View style={[styles.overviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[styles.headerRow, isCompact && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.pageTitle, { color: theme.text }]}>Thành tích &amp; Huy hiệu</Text>
            <Text style={{ fontSize: 13.5, color: theme.textSecondary, marginTop: 3, lineHeight: 19 }}>
              Ghi nhận huy hiệu đạt được, điểm kinh nghiệm XP và chuỗi ngày học tập của bạn.
            </Text>
          </View>
          <View style={styles.levelBadgeBox}>
            <FontAwesome6 name="bolt" size={14} color="#1D6FB8" solid />
            <Text style={{ fontSize: 14, fontWeight: '900', color: '#134878' }}>
              Cấp {level} · {totalXp} XP
            </Text>
          </View>
        </View>

        {/* XP Progress */}
        <View style={styles.xpBox}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#134878' }}>
              Tiến độ lên Cấp {level + 1}
            </Text>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#1D6FB8' }}>
              {levelProgress}/200 XP
            </Text>
          </View>
          <View style={styles.xpTrack}>
            <View style={[styles.xpFill, { width: `${xpPct}%` }]} />
          </View>
        </View>

        {/* 4 Summary Stats */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border, minWidth: isCompact ? '47%' : 150 }]}>
            <Text style={[styles.statVal, { color: Palette.primary }]}>
              {earnedCount}/{totalBadges}
            </Text>
            <Text style={[styles.statLbl, { color: theme.text }]}>Huy hiệu đã đạt</Text>
            <Text style={[styles.statSub, { color: theme.textSecondary }]}>
              Hoàn thành {collectionPct}%
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border, minWidth: isCompact ? '47%' : 150 }]}>
            <Text style={[styles.statVal, { color: theme.text }]}>{unearnedCount}</Text>
            <Text style={[styles.statLbl, { color: theme.text }]}>Huy hiệu chưa đạt</Text>
            <Text style={[styles.statSub, { color: theme.textSecondary }]}>Đang chờ mở khóa</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border, minWidth: isCompact ? '47%' : 150 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <FontAwesome6 name="fire" size={16} color="#1D6FB8" solid />
              <Text style={[styles.statVal, { color: '#1D6FB8' }]}>{currentStreak} ngày</Text>
            </View>
            <Text style={[styles.statLbl, { color: theme.text }]}>Chuỗi ngày học</Text>
            <Text style={[styles.statSub, { color: theme.textSecondary }]}>
              {currentStreak > 0 ? 'Đang duy trì tích cực' : 'Sẵn sàng bắt đầu hôm nay'}
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.surfaceSoft, borderColor: theme.border, minWidth: isCompact ? '47%' : 150 }]}>
            <Text style={[styles.statVal, { color: '#16A34A' }]}>{longestStreak} ngày</Text>
            <Text style={[styles.statLbl, { color: theme.text }]}>Chuỗi dài nhất</Text>
            <Text style={[styles.statSub, { color: theme.textSecondary }]}>Kỷ lục cá nhân</Text>
          </View>
        </View>
      </View>

      {/* Segment Switcher */}
      <View style={[styles.segmentBar, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
        {(
          [
            { key: 'badges', label: `Bộ sưu tập huy hiệu (${earnedCount}/${totalBadges})` },
            { key: 'xp', label: `Lịch sử XP (${xpHistory.length})` },
          ] as const
        ).map((s) => {
          const active = segment === s.key;
          return (
            <Pressable
              key={s.key}
              onPress={() => setSegment(s.key)}
              style={[styles.segmentBtn, active && { backgroundColor: theme.surface }]}
            >
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '800',
                  color: active ? Palette.primary : theme.textSecondary,
                  textAlign: 'center',
                }}
              >
                {s.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Filters */}
      {segment === 'badges' ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(
              [
                { key: 'ALL', label: 'Tất cả' },
                { key: 'EARNED', label: 'Đã đạt' },
                { key: 'UNEARNED', label: 'Chưa đạt' },
              ] as const
            ).map((sf) => {
              const active = statusFilter === sf.key;
              return (
                <Pressable
                  key={sf.key}
                  onPress={() => setStatusFilter(sf.key)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? Palette.primary : theme.surface,
                      borderColor: active ? Palette.primary : theme.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                    {sf.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {categories.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => setCategoryFilter('ALL')}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: categoryFilter === 'ALL' ? '#F0F7FF' : theme.surface,
                      borderColor: categoryFilter === 'ALL' ? Palette.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: categoryFilter === 'ALL' ? '#165996' : theme.textSecondary,
                    }}
                  >
                    Tất cả danh mục
                  </Text>
                </Pressable>
                {categories.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setCategoryFilter(cat)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? '#F0F7FF' : theme.surface,
                          borderColor: active ? Palette.primary : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: '700',
                          color: active ? '#165996' : theme.textSecondary,
                        }}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(
              [
                { key: 'ALL', label: 'Tất cả thời gian' },
                { key: '7D', label: '7 ngày qua' },
                { key: '30D', label: '30 ngày qua' },
              ] as const
            ).map((tf) => {
              const active = timeFilter === tf.key;
              return (
                <Pressable
                  key={tf.key}
                  onPress={() => setTimeFilter(tf.key)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? Palette.primary : theme.surface,
                      borderColor: active ? Palette.primary : theme.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                    {tf.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {xpActionTypes.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => setActionFilter('ALL')}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: actionFilter === 'ALL' ? '#F0F7FF' : theme.surface,
                      borderColor: actionFilter === 'ALL' ? Palette.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: actionFilter === 'ALL' ? '#165996' : theme.textSecondary,
                    }}
                  >
                    Tất cả hoạt động
                  </Text>
                </Pressable>
                {xpActionTypes.map((at) => {
                  const active = actionFilter === at.key;
                  return (
                    <Pressable
                      key={at.key}
                      onPress={() => setActionFilter(at.key)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? '#F0F7FF' : theme.surface,
                          borderColor: active ? Palette.primary : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: '700',
                          color: active ? '#165996' : theme.textSecondary,
                        }}
                      >
                        {at.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          ) : null}
        </View>
      )}
    </View>
  ) : null;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={[styles.container, { paddingHorizontal: isCompact ? 12 : 24 }]}>
        {loading && !data ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={Palette.primary} />
            <Text style={{ color: theme.textSecondary, marginTop: 10 }}>Đang tải thành tích &amp; huy hiệu...</Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <EmptyState
              icon="triangle-exclamation"
              title="Không tải được thành tích"
              subtitle={error}
              actionLabel="Thử lại"
              onAction={() => loadData()}
            />
          </View>
        ) : segment === 'badges' ? (
          <FlatList
            key={`badge-grid-${numColumns}`}
            data={filteredBadges}
            numColumns={numColumns}
            keyExtractor={(item, idx) => String(item.code || item.badgeCode || idx)}
            renderItem={renderBadgeCard}
            columnWrapperStyle={{ gap: 12 }}
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 88, gap: 12 }}
            ListHeaderComponent={OverviewHeader ?? undefined}
            ListEmptyComponent={
              <EmptyState
                icon="medal"
                title="Không có huy hiệu phù hợp"
                subtitle="Thử thay đổi bộ lọc trạng thái hoặc danh mục để xem các huy hiệu khác."
              />
            }
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor={Palette.primary} />
            }
          />
        ) : (
          <FlatList
            key="xp-timeline"
            data={filteredXp}
            keyExtractor={(item: XpLogItem, idx) => String(item.id ?? idx)}
            ListHeaderComponent={OverviewHeader ?? undefined}
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 88 }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor={Palette.primary} />
            }
            ListEmptyComponent={
              <EmptyState
                icon="bolt"
                title="Chưa có giao dịch XP phù hợp"
                subtitle="Hoàn thành bài học hoặc bài đánh giá năng lực để tích lũy điểm XP."
              />
            }
            renderItem={({ item, index }) => {
              const meta = getXpActionMeta(item.actionType);
              const isLast = index === filteredXp.length - 1;
              return (
                <View style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View style={[styles.timelineDot, { backgroundColor: '#F0F7FF', borderColor: meta.color }]}>
                      <FontAwesome6 name={meta.icon} size={13} color={meta.color} solid />
                    </View>
                    {!isLast ? <View style={[styles.timelineLine, { backgroundColor: theme.border }]} /> : null}
                  </View>

                  <View style={[styles.timelineCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: meta.color }}>{meta.label}</Text>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, marginTop: 2 }}>
                          {item.description || meta.label}
                        </Text>
                        {item.createdAt ? (
                          <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 4 }}>
                            {formatAchievementDate(item.createdAt)}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.xpGainPill}>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#15803D' }}>
                          +{item.xpAmount} XP
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>

      <BadgeDetailModal badge={selectedBadge} onClose={() => setSelectedBadge(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { flex: 1, maxWidth: 1240, width: '100%', alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  overviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pageTitle: { fontFamily: 'Lexend', fontSize: 22, fontWeight: '900' },
  levelBadgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F0F7FF',
    borderColor: '#7CC4FA',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  xpBox: {
    marginTop: 14,
    backgroundColor: '#F0F7FF',
    borderColor: '#BAE0FD',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  xpTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E0EFFE',
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Palette.primary,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  statVal: { fontFamily: 'Lexend', fontSize: 19, fontWeight: '900' },
  statLbl: { fontFamily: 'Lexend', fontSize: 12.5, fontWeight: '700', marginTop: 4 },
  statSub: { fontFamily: 'Lexend', fontSize: 11.5, marginTop: 2 },
  segmentBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  badgeCard: {
    flex: 1,
    minHeight: 178,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  badgeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  badgeIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  badgeName: { fontFamily: 'Lexend', fontSize: 14.5, fontWeight: '800', lineHeight: 20 },
  badgeDesc: { fontFamily: 'Lexend', fontSize: 12.5, lineHeight: 17, marginTop: 4 },
  miniTrack: { height: 6, borderRadius: 999, overflow: 'hidden' },
  miniFill: { height: '100%', borderRadius: 999 },
  timelineRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineRail: {
    alignItems: 'center',
    width: 34,
  },
  timelineDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginVertical: 4,
  },
  timelineCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  xpGainPill: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
});
