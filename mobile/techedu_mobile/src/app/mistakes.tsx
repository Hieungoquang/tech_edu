import { FontAwesome6 } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { MistakeDetailPanel } from '@/components/mistakes/MistakeDetailPanel';
import {
  formatMistakeDate,
  getMistakeDisplayTitle,
  getMistakeStatusMeta,
  getMistakeTypeLabel,
  stripHtmlText,
} from '@/components/mistakes/mistakeUtils';
import { SmartReviewModal } from '@/components/mistakes/SmartReviewModal';
import { Palette, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

const PAGE_SIZE = 15;

const TYPE_FILTERS = [
  { key: 'ALL', label: 'Tất cả loại' },
  { key: 'THEORY_MCQ', label: 'Trắc nghiệm lý thuyết' },
  { key: 'WORD_FORMAT', label: 'Thực hành Word (Web)' },
  { key: 'EXCEL_FORMULA', label: 'Thực hành Excel (Web)' },
  { key: 'PPT_DESIGN', label: 'Thực hành PowerPoint (Web)' },
];

const STATUS_FILTERS = [
  { key: 'ALL', label: 'Tất cả trạng thái' },
  { key: 'UNRESOLVED', label: 'Chưa khắc phục' },
  { key: 'REVIEWING', label: 'Đang ôn tập' },
  { key: 'RESOLVED', label: 'Đã khắc phục' },
  { key: 'REOPENED', label: 'Cần ôn lại' },
];

const SORT_OPTIONS = [
  { key: 'PRIORITY', label: 'Ưu tiên cao' },
  { key: 'OCCURRENCE_DESC', label: 'Sai nhiều nhất' },
  { key: 'RECENT', label: 'Mới nhất' },
  { key: 'OLDEST', label: 'Cũ nhất' },
];

export default function MistakesScreen() {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isMasterDetail = width >= 900 && width > height;
  const isCompact = width < 640;

  const [stats, setStats] = useState<Record<string, any>>({});
  const [subjects, setSubjects] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState<Record<string, any>[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('PRIORITY');
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Detail & Selection
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<Record<string, any> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  // Smart Review Modal
  const [reviewOpen, setReviewOpen] = useState(false);
  const [retryMistakeId, setRetryMistakeId] = useState<number | null>(null);

  const selectedIdRef = useRef<number | null>(null);
  selectedIdRef.current = selectedId;

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadDetail = useCallback(async (id: number, openModalOnMobile = false) => {
    setSelectedId(id);
    if (openModalOnMobile) setMobileModalOpen(true);
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await mobileApi.getMistakeDetail(id);
      setDetail(res);
    } catch (e: any) {
      setDetailError(e?.message || 'Không thể tải chi tiết lỗi sai.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const fetchList = useCallback(
    async (targetPage: number, append: boolean, isRefresh = false) => {
      if (append) setLoadingMore(true);
      else if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const res = await mobileApi.getMistakes({
          subjectName: subjectFilter,
          mistakeType: typeFilter,
          status: statusFilter,
          search: searchQuery,
          sortBy,
          page: targetPage,
          size: PAGE_SIZE,
        });

        const incoming: Record<string, any>[] = Array.isArray(res?.mistakes) ? res.mistakes : [];
        const safeSubjects: string[] = (Array.isArray(res?.subjects) ? res.subjects : []).filter(
          (s: string) => !String(s).toLowerCase().includes('lập trình')
        );

        setStats(res?.stats || {});
        setSubjects(safeSubjects);
        setTotalElements(Number(res?.totalElements ?? incoming.length));
        setPage(targetPage);

        const nextList = append ? [...mistakes, ...incoming] : incoming;
        setMistakes(nextList);

        // Auto-select first / keep previous selection on Master-Detail
        if (!append && isMasterDetail) {
          const prevStillExists =
            selectedIdRef.current != null && nextList.some((m) => m.id === selectedIdRef.current);
          if (prevStillExists && selectedIdRef.current != null) {
            loadDetail(selectedIdRef.current, false);
          } else if (nextList.length > 0) {
            loadDetail(nextList[0].id, false);
          } else {
            setSelectedId(null);
            setDetail(null);
          }
        }
      } catch (e: any) {
        setError(e?.message || 'Không thể tải Sổ tay lỗi sai.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subjectFilter, typeFilter, statusFilter, searchQuery, sortBy, isMasterDetail, loadDetail]
  );

  useEffect(() => {
    fetchList(0, false);
  }, [fetchList]);

  // If rotated to Master-Detail with data but no detail loaded yet, auto-load first item
  useEffect(() => {
    if (isMasterDetail && mistakes.length > 0 && !selectedId && !detailLoading) {
      loadDetail(mistakes[0].id, false);
    }
  }, [isMasterDetail, mistakes, selectedId, detailLoading, loadDetail]);

  const totalCount = Number(stats.totalGroups ?? 0);
  const unresolvedCount = Number(stats.unresolvedCount ?? 0);
  const reviewingCount = Number(stats.reviewingCount ?? 0);
  const resolvedCount = Number(stats.resolvedCount ?? 0);
  const resolvedPercent = totalCount > 0 ? Math.round((resolvedCount * 100) / totalCount) : 0;

  const hasActiveFilters =
    subjectFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    sortBy !== 'PRIORITY' ||
    searchQuery.length > 0;

  const resetFilters = () => {
    setSubjectFilter('ALL');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setSortBy('PRIORITY');
    setSearchInput('');
    setSearchQuery('');
  };

  const statCards = useMemo(
    () => [
      {
        key: 'ALL',
        label: 'Tổng số lỗi sai',
        value: totalCount,
        icon: 'layer-group' as const,
        color: '#1D6FB8',
        bg: '#F0F7FF',
      },
      {
        key: 'UNRESOLVED',
        label: 'Chưa khắc phục',
        value: unresolvedCount,
        icon: 'circle-exclamation' as const,
        color: '#DC2626',
        bg: '#FEF2F2',
      },
      {
        key: 'REVIEWING',
        label: 'Đang ôn tập',
        value: reviewingCount,
        icon: 'rotate' as const,
        color: '#2563EB',
        bg: '#EFF6FF',
      },
      {
        key: 'RESOLVED',
        label: 'Đã khắc phục',
        value: resolvedCount,
        icon: 'circle-check' as const,
        color: '#16A34A',
        bg: '#F0FDF4',
      },
    ],
    [totalCount, unresolvedCount, reviewingCount, resolvedCount]
  );

  const renderMistakeItem = ({ item }: { item: Record<string, any> }) => {
    const st = getMistakeStatusMeta(item.status);
    const isSelected = selectedId === item.id;
    const title = getMistakeDisplayTitle(item);
    const snippet = stripHtmlText(item.shortDescription);
    const subjectLabel = item.subjectName || 'Chưa phân loại';
    const typeLabel = getMistakeTypeLabel(item.mistakeType, item.domain);
    const lastAt = formatMistakeDate(item.lastOccurredAt);

    return (
      <Pressable
        onPress={() => loadDetail(item.id, !isMasterDetail)}
        style={({ pressed }) => [
          styles.itemCard,
          {
            backgroundColor: isSelected ? '#F0F7FF' : theme.surface,
            borderColor: isSelected ? Palette.primary : theme.border,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
      >
        <View style={styles.itemTopRow}>
          <Text style={[styles.itemTitle, { color: isSelected ? '#134878' : theme.text }]} numberOfLines={2}>
            {title}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: st.bg, borderColor: st.border }]}>
            <Text style={[styles.statusBadgeText, { color: st.color }]}>{st.label}</Text>
          </View>
        </View>

        {snippet ? (
          <Text style={[styles.itemSnippet, { color: theme.textSecondary }]} numberOfLines={2}>
            {snippet}
          </Text>
        ) : null}

        <View style={styles.itemMetaRow}>
          <View style={styles.itemTag}>
            <Text style={styles.itemTagText}>{subjectLabel}</Text>
          </View>
          <Text style={[styles.itemMetaText, { color: theme.textMuted }]}>{typeLabel}</Text>
          <Text style={[styles.itemMetaText, { color: '#1D6FB8', fontWeight: '700' }]}>
            Sai {item.occurrenceCount ?? 1} lần
          </Text>
          {lastAt ? <Text style={[styles.itemMetaText, { color: theme.textMuted }]}>{lastAt}</Text> : null}
        </View>
      </Pressable>
    );
  };

  const ListHeader = (
    <View style={{ marginBottom: 12 }}>
      {/* Top Header: Single Title + Short Description + Start Review CTA */}
      <View style={[styles.headerCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[styles.headerTop, isCompact && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.pageTitle, { color: theme.text }]}>Sổ tay lỗi sai</Text>
            <Text style={[styles.pageSub, { color: theme.textSecondary }]}>
              Phân tích nguyên nhân bằng AI + RAG và ôn tập theo đúng lỗ hổng kiến thức.
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setRetryMistakeId(null);
              setReviewOpen(true);
            }}
            style={({ pressed }) => [styles.reviewCta, { opacity: pressed ? 0.9 : 1 }]}
          >
            <FontAwesome6 name="play" size={13} color="#FFFFFF" solid />
            <Text style={styles.reviewCtaText}>Bắt đầu ôn tập</Text>
          </Pressable>
        </View>

        {/* 4 Stat Cards */}
        <View style={styles.statsGrid}>
          {statCards.map((sc) => {
            const active = statusFilter === sc.key;
            return (
              <Pressable
                key={sc.key}
                onPress={() => setStatusFilter((prev) => (prev === sc.key ? 'ALL' : sc.key))}
                style={[
                  styles.statCard,
                  {
                    backgroundColor: active ? sc.bg : theme.surfaceSoft,
                    borderColor: active ? sc.color : theme.border,
                    minWidth: isCompact ? '47%' : 140,
                  },
                ]}
              >
                <View style={styles.statTop}>
                  <View style={[styles.statIconWrap, { backgroundColor: sc.bg }]}>
                    <FontAwesome6 name={sc.icon} size={13} color={sc.color} solid />
                  </View>
                  <Text style={[styles.statNum, { color: theme.text }]}>{sc.value}</Text>
                </View>
                <Text style={[styles.statLbl, { color: active ? sc.color : theme.textSecondary }]}>
                  {sc.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Resolution Progress Bar */}
        <View style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.textSecondary }}>
              Tiến độ khắc phục lỗi sai
            </Text>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#16A34A' }}>
              {resolvedCount}/{totalCount} ({resolvedPercent}%)
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.surfaceSoft }]}>
            <View style={[styles.progressFill, { width: `${resolvedPercent}%` }]} />
          </View>
        </View>
      </View>

      {/* Search + Filter Toggle */}
      <View style={styles.searchRow}>
        <View style={[styles.searchBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <FontAwesome6 name="magnifying-glass" size={14} color={theme.textMuted} solid />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Tìm theo nội dung câu hỏi, chủ đề..."
            placeholderTextColor={theme.textMuted}
            style={[styles.searchInput, { color: theme.text }]}
          />
          {searchInput.length > 0 ? (
            <Pressable onPress={() => setSearchInput('')}>
              <FontAwesome6 name="circle-xmark" size={15} color={theme.textMuted} solid />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => setFiltersOpen((v) => !v)}
          style={[
            styles.filterToggleBtn,
            {
              backgroundColor: filtersOpen || hasActiveFilters ? '#F0F7FF' : theme.surface,
              borderColor: filtersOpen || hasActiveFilters ? Palette.primary : theme.border,
            },
          ]}
        >
          <FontAwesome6
            name="sliders"
            size={14}
            color={filtersOpen || hasActiveFilters ? Palette.primary : theme.text}
            solid
          />
          <Text
            style={{
              fontSize: 13,
              fontWeight: '700',
              color: filtersOpen || hasActiveFilters ? '#165996' : theme.text,
            }}
          >
            Bộ lọc
          </Text>
        </Pressable>
      </View>

      {/* Separate Filter Groups */}
      {filtersOpen ? (
        <View style={[styles.filterPanel, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {/* Subject Filter */}
          <Text style={[styles.filterGroupLabel, { color: theme.textSecondary }]}>MÔN HỌC</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setSubjectFilter('ALL')}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: subjectFilter === 'ALL' ? '#F0F7FF' : theme.surfaceSoft,
                    borderColor: subjectFilter === 'ALL' ? Palette.primary : theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: subjectFilter === 'ALL' ? '#165996' : theme.text }]}>
                  Tất cả môn
                </Text>
              </Pressable>
              {subjects.map((sub) => {
                const active = subjectFilter === sub;
                return (
                  <Pressable
                    key={sub}
                    onPress={() => setSubjectFilter(sub)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? '#F0F7FF' : theme.surfaceSoft,
                        borderColor: active ? Palette.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? '#165996' : theme.text }]}>{sub}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {/* Mistake Type Filter (Separate from Subject!) */}
          <Text style={[styles.filterGroupLabel, { color: theme.textSecondary }]}>LOẠI LỖI SAI</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={styles.chipRow}>
              {TYPE_FILTERS.map((tf) => {
                const active = typeFilter === tf.key;
                return (
                  <Pressable
                    key={tf.key}
                    onPress={() => setTypeFilter(tf.key)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? '#F0F7FF' : theme.surfaceSoft,
                        borderColor: active ? Palette.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? '#165996' : theme.text }]}>{tf.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {/* Status Filter */}
          <Text style={[styles.filterGroupLabel, { color: theme.textSecondary }]}>TRẠNG THÁI</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={styles.chipRow}>
              {STATUS_FILTERS.map((sf) => {
                const active = statusFilter === sf.key;
                return (
                  <Pressable
                    key={sf.key}
                    onPress={() => setStatusFilter(sf.key)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? '#F0F7FF' : theme.surfaceSoft,
                        borderColor: active ? Palette.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? '#165996' : theme.text }]}>{sf.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {/* Sort */}
          <Text style={[styles.filterGroupLabel, { color: theme.textSecondary }]}>SẮP XẾP</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {SORT_OPTIONS.map((so) => {
              const active = sortBy === so.key;
              return (
                <Pressable
                  key={so.key}
                  onPress={() => setSortBy(so.key)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? Palette.primary : theme.surfaceSoft,
                      borderColor: active ? Palette.primary : theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? '#FFFFFF' : theme.text }]}>{so.label}</Text>
                </Pressable>
              );
            })}
            {hasActiveFilters ? (
              <Pressable onPress={resetFilters} style={{ marginLeft: 'auto', paddingHorizontal: 8, paddingVertical: 6 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#DC2626' }}>Xóa bộ lọc</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );

  const listEmptyOrError = loading ? (
    <View style={styles.centerState}>
      <ActivityIndicator size="large" color={Palette.primary} />
      <Text style={{ color: theme.textSecondary, marginTop: 10 }}>Đang tải danh sách lỗi sai...</Text>
    </View>
  ) : error ? (
    <View style={[styles.stateCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <FontAwesome6 name="circle-exclamation" size={28} color="#DC2626" solid />
      <Text style={{ color: theme.text, fontWeight: '700', marginTop: 8 }}>{error}</Text>
      <Pressable style={styles.retryBtn} onPress={() => fetchList(0, false)}>
        <Text style={styles.retryBtnText}>Thử lại</Text>
      </Pressable>
    </View>
  ) : (
    <View style={[styles.stateCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <FontAwesome6 name="book-open" size={28} color={theme.textMuted} solid />
      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15, marginTop: 10 }}>
        {hasActiveFilters ? 'Không có lỗi sai phù hợp' : 'Chưa có lỗi sai nào được ghi nhận'}
      </Text>
      <Text style={{ color: theme.textSecondary, fontSize: 13, marginTop: 4, textAlign: 'center' }}>
        {hasActiveFilters
          ? 'Thử thay đổi từ khóa tìm kiếm hoặc bỏ bớt điều kiện lọc.'
          : 'Các lỗi sai từ bài đánh giá trắc nghiệm sẽ tự động được đồng bộ tại đây.'}
      </Text>
      {hasActiveFilters ? (
        <Pressable style={styles.retryBtn} onPress={resetFilters}>
          <Text style={styles.retryBtnText}>Đặt lại bộ lọc</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const listFooter =
    mistakes.length < totalElements ? (
      <Pressable
        onPress={() => fetchList(page + 1, true)}
        disabled={loadingMore}
        style={[styles.loadMoreBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        {loadingMore ? (
          <ActivityIndicator size="small" color={Palette.primary} />
        ) : (
          <Text style={{ color: Palette.primary, fontWeight: '700', fontSize: 13.5 }}>
            Tải thêm ({mistakes.length}/{totalElements})
          </Text>
        )}
      </Pressable>
    ) : (
      <View style={{ height: 24 }} />
    );

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={[styles.container, { paddingHorizontal: isCompact ? 12 : 24 }]}>
        {isMasterDetail ? (
          <View style={styles.masterDetailRoot}>
            {/* Top summary + filters */}
            {ListHeader}
            {/* Master-Detail Split: 40% List | 60% Detail */}
            <View style={styles.splitRow}>
              <View style={styles.masterCol}>
                <FlatList
                  data={mistakes}
                  keyExtractor={(item) => String(item.id)}
                  renderItem={renderMistakeItem}
                  ListEmptyComponent={listEmptyOrError}
                  ListFooterComponent={mistakes.length > 0 ? listFooter : undefined}
                  showsVerticalScrollIndicator={false}
                  refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={() => fetchList(0, false, true)} />
                  }
                />
              </View>

              <View style={[styles.detailCol, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <MistakeDetailPanel
                  detail={detail}
                  loading={detailLoading}
                  error={detailError}
                  onRetryLoad={selectedId ? () => loadDetail(selectedId, false) : undefined}
                  onExplainUpdated={(exp) => setDetail((p) => (p ? { ...p, aiExplanation: exp } : p))}
                  onRetryQuestion={(mistakeId) => {
                    setRetryMistakeId(mistakeId);
                    setReviewOpen(true);
                  }}
                />
              </View>
            </View>
          </View>
        ) : (
          <FlatList
            data={mistakes}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderMistakeItem}
            ListHeaderComponent={ListHeader}
            ListEmptyComponent={listEmptyOrError}
            ListFooterComponent={mistakes.length > 0 ? listFooter : undefined}
            contentContainerStyle={{ paddingVertical: 16 }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => fetchList(0, false, true)} />
            }
          />
        )}
      </View>

      {/* Phone & Portrait Tablet Detail Screen */}
      <Modal
        visible={!isMasterDetail && mobileModalOpen}
        animationType="slide"
        onRequestClose={() => setMobileModalOpen(false)}
      >
        <View style={[styles.mobileDetailScreen, { backgroundColor: theme.surface }]}>
          <MistakeDetailPanel
            detail={detail}
            loading={detailLoading}
            error={detailError}
            showCloseButton
            onClose={() => setMobileModalOpen(false)}
            onRetryLoad={selectedId ? () => loadDetail(selectedId, false) : undefined}
            onExplainUpdated={(exp) => setDetail((p) => (p ? { ...p, aiExplanation: exp } : p))}
            onRetryQuestion={(mistakeId) => {
              setMobileModalOpen(false);
              setRetryMistakeId(mistakeId);
              setReviewOpen(true);
            }}
          />
        </View>
      </Modal>

      {/* Smart Review Modal */}
      <SmartReviewModal
        visible={reviewOpen}
        subjects={subjects}
        initialMistakeId={retryMistakeId}
        onClose={() => {
          setReviewOpen(false);
          setRetryMistakeId(null);
        }}
        onCompleted={() => {
          fetchList(0, false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { flex: 1, maxWidth: 1280, width: '100%', alignSelf: 'center' },
  masterDetailRoot: { flex: 1, paddingTop: 16, paddingBottom: 12 },
  splitRow: { flex: 1, flexDirection: 'row', gap: 16 },
  masterCol: { flex: 4 },
  detailCol: { flex: 6, borderRadius: 16, borderWidth: 1, padding: 16 },

  headerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pageTitle: { fontFamily: 'Lexend', fontSize: 22, fontWeight: '900' },
  pageSub: { fontFamily: 'Lexend', fontSize: 13.5, marginTop: 3, lineHeight: 19 },
  reviewCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  reviewCtaText: { color: '#FFFFFF', fontWeight: '800', fontFamily: 'Lexend', fontSize: 13.5 },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  statCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNum: { fontFamily: 'Lexend', fontSize: 19, fontWeight: '900' },
  statLbl: { fontFamily: 'Lexend', fontSize: 12, fontWeight: '700' },
  progressTrack: { height: 8, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 999 },

  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontFamily: 'Lexend', fontSize: 13.5 },
  filterToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterPanel: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 4,
  },
  filterGroupLabel: { fontFamily: 'Lexend', fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginBottom: 6 },
  chipRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  chipText: { fontFamily: 'Lexend', fontSize: 12.5, fontWeight: '700' },

  itemCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    gap: 6,
  },
  itemTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  itemTitle: { flex: 1, fontFamily: 'Lexend', fontSize: 15, fontWeight: '800', lineHeight: 21 },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  statusBadgeText: { fontFamily: 'Lexend', fontSize: 11, fontWeight: '700' },
  itemSnippet: { fontFamily: 'Lexend', fontSize: 13, lineHeight: 18 },
  itemMetaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 2 },
  itemTag: {
    backgroundColor: '#F0F7FF',
    borderColor: '#7CC4FA',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  itemTagText: { fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '700', color: '#165996' },
  itemMetaText: { fontFamily: 'Lexend', fontSize: 12 },

  centerState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  stateCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: Palette.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Lexend', fontSize: 13 },
  loadMoreBtn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  mobileDetailScreen: { flex: 1, paddingHorizontal: 16, paddingTop: 48, paddingBottom: 16 },
});
