import { FontAwesome6 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Palette, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { BadgeCatalogItem } from '@/types/api';

import {
  formatAchievementDate,
  getBadgeTargetRoute,
  getBadgeVisual,
  normalizeBadgeCategory,
} from './achievementUtils';

interface BadgeDetailModalProps {
  badge: BadgeCatalogItem | null;
  onClose: () => void;
}

export function BadgeDetailModal({ badge, onClose }: BadgeDetailModalProps) {
  const theme = useTheme();
  const router = useRouter();

  if (!badge) return null;

  const earned = Boolean(badge.earned);
  const visual = getBadgeVisual(badge);
  const name = badge.badgeName || badge.name || 'Huy hiệu';
  const desc = badge.badgeDescription || badge.description || '';
  const category = normalizeBadgeCategory(badge.category);
  const hasProgress =
    typeof badge.currentValue === 'number' &&
    typeof badge.targetValue === 'number' &&
    badge.targetValue > 0;
  const pct = hasProgress
    ? Math.min(100, Math.round((badge.currentValue! * 100) / badge.targetValue!))
    : earned
      ? 100
      : 0;
  const targetNav = getBadgeTargetRoute(badge);

  return (
    <Modal visible={Boolean(badge)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.topActions}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: earned ? '#F0FDF4' : theme.surfaceSoft,
                  borderColor: earned ? '#86EFAC' : theme.border,
                },
              ]}
            >
              <FontAwesome6
                name={earned ? 'circle-check' : 'clock'}
                size={12}
                color={earned ? '#16A34A' : theme.textSecondary}
                solid
              />
              <Text style={{ fontSize: 12, fontWeight: '700', color: earned ? '#15803D' : theme.textSecondary }}>
                {earned ? 'Đã đạt được' : 'Chưa đạt'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
            >
              <FontAwesome6 name="xmark" size={16} color={theme.text} solid />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', paddingBottom: 8 }}>
            {/* Large Badge Icon */}
            <View
              style={[
                styles.bigIconWrap,
                {
                  backgroundColor: earned ? visual.bg : theme.surfaceSoft,
                  borderColor: earned ? visual.color : theme.border,
                  opacity: earned ? 1 : 0.72,
                },
              ]}
            >
              <FontAwesome6
                name={visual.icon}
                size={36}
                color={earned ? visual.color : theme.textMuted}
                solid
              />
            </View>

            <Text style={[styles.badgeTitle, { color: theme.text }]}>{name}</Text>

            <View style={[styles.catPill, { backgroundColor: '#F0F7FF', borderColor: '#7CC4FA' }]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#165996' }}>{category}</Text>
            </View>

            {desc ? (
              <View style={[styles.infoBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>ĐIỀU KIỆN &amp; Ý NGHĨA</Text>
                <Text style={[styles.infoText, { color: theme.text }]}>{desc}</Text>
              </View>
            ) : null}

            {/* Quantitative Progress if available from Backend */}
            {hasProgress ? (
              <View style={[styles.infoBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={[styles.infoLabel, { color: theme.textMuted, marginBottom: 0 }]}>TIẾN ĐỘ THỰC HIỆN</Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: earned ? '#16A34A' : Palette.primary }}>
                    {badge.currentValue}/{badge.targetValue} ({pct}%)
                  </Text>
                </View>
                <View style={[styles.track, { backgroundColor: theme.surface }]}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${pct}%`, backgroundColor: earned ? '#16A34A' : Palette.primary },
                    ]}
                  />
                </View>
              </View>
            ) : null}

            {/* Metadata row */}
            <View style={[styles.metaRow, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <View style={styles.metaCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>XP THƯỞNG</Text>
                <Text style={{ fontSize: 16, fontWeight: '900', color: Palette.primary }}>
                  +{badge.xpReward ?? 0} XP
                </Text>
              </View>
              <View style={styles.metaCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>NGÀY ĐẠT ĐƯỢC</Text>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}>
                  {earned && badge.earnedAt ? formatAchievementDate(badge.earnedAt) : 'Chưa mở khóa'}
                </Text>
              </View>
            </View>

            <Pressable
              style={styles.navBtn}
              onPress={() => {
                onClose();
                router.push(targetNav.route as any);
              }}
            >
              <Text style={styles.navBtnText}>{targetNav.label}</Text>
              <FontAwesome6 name="arrow-right" size={13} color="#FFFFFF" solid />
            </Pressable>
          </ScrollView>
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
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigIconWrap: {
    width: 84,
    height: 84,
    borderRadius: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  badgeTitle: {
    fontFamily: 'Lexend',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8,
  },
  catPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    marginBottom: 14,
  },
  infoBox: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  infoLabel: {
    fontFamily: 'Lexend',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  infoText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    lineHeight: 20,
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  metaRow: {
    width: '100%',
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
    gap: 12,
  },
  metaCol: { flex: 1 },
  navBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Palette.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  navBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontFamily: 'Lexend',
    fontSize: 14,
  },
});
