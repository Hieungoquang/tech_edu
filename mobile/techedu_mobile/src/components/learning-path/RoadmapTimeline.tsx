import { FontAwesome6 } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  formatMinutes,
  getItemTypeMeta,
  getStageVisual,
  getStatusMeta,
} from '@/components/learning-path/roadmapUtils';
import { Badge, ProgressBar } from '@/components/ui/common';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function RoadmapTimeline({
  stages,
  expandedId,
  onToggleStage,
  onOpenItem,
}: {
  stages: any[];
  expandedId: number | null;
  onToggleStage: (stageId: number) => void;
  onOpenItem: (item: any) => void;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionTitle, { color: theme.ink }]}>Hành trình học tập</Text>
        <Text style={[styles.sectionHint, { color: theme.textMuted }]}>
          Nhấn vào chặng để xem chi tiết
        </Text>
      </View>

      <View style={styles.timeline}>
        {stages.map((stage, idx) => {
          const isOpen = expandedId === stage.id;
          const isLast = idx === stages.length - 1;
          const status = (stage.status || 'NOT_STARTED').toUpperCase();
          const isCompleted = status === 'COMPLETED';
          const isInProgress = status === 'IN_PROGRESS';
          const stMeta = getStatusMeta(status);
          const visual = getStageVisual(stage.title);
          const pct = Math.max(0, Math.min(100, Math.round(Number(stage.progressPercent || 0))));
          const items = Array.isArray(stage.items) ? stage.items : [];
          const doneItems = items.filter((i: any) => i.status === 'COMPLETED').length;

          return (
            <View key={stage.id} style={styles.stageRow}>
              {/* Left Timeline Track + Node */}
              <View style={styles.railCol}>
                <View
                  style={[
                    styles.nodeDot,
                    isCompleted
                      ? { backgroundColor: Palette.success, borderColor: Palette.success }
                      : isInProgress
                        ? { backgroundColor: Palette.primary, borderColor: Palette.primary }
                        : {
                            backgroundColor: theme.backgroundElement,
                            borderColor: theme.border,
                          },
                  ]}>
                  {isCompleted ? (
                    <FontAwesome6 name="check" size={12} color="#FFFFFF" solid />
                  ) : (
                    <Text
                      style={[
                        styles.nodeNum,
                        { color: isInProgress ? '#FFFFFF' : theme.textSecondary },
                      ]}>
                      {stage.stageOrder ?? idx + 1}
                    </Text>
                  )}
                </View>
                {!isLast ? (
                  <View
                    style={[
                      styles.connector,
                      {
                        backgroundColor: isCompleted ? Palette.success : theme.border,
                      },
                    ]}
                  />
                ) : null}
              </View>

              {/* Stage Card */}
              <View
                style={[
                  styles.stageCard,
                  {
                    backgroundColor: isInProgress ? theme.surfaceSoft : theme.surface,
                    borderColor: isInProgress ? Palette.primary : theme.border,
                  },
                ]}>
                <Pressable
                  onPress={() => onToggleStage(stage.id)}
                  style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
                  <View style={styles.stageTopRow}>
                    <View
                      style={[
                        styles.subjectIcon,
                        { backgroundColor: `${visual.color}18` },
                      ]}>
                      {visual.image ? (
                        <Image
                          source={visual.image}
                          style={{ width: 22, height: 22 }}
                          contentFit="contain"
                        />
                      ) : (
                        <FontAwesome6 name={visual.icon} size={15} color={visual.color} solid />
                      )}
                    </View>

                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.stageTitleRow}>
                        <Text style={[styles.stageTitle, { color: theme.ink }]}>
                          {stage.title}
                        </Text>
                      </View>
                      <View style={styles.stageMetaRow}>
                        <Badge label={stMeta.label} tone={stMeta.tone} />
                        <Text style={[styles.stageMetaText, { color: theme.textMuted }]}>
                          {formatMinutes(stage.estimatedMinutes)} · {doneItems}/{items.length} mục
                        </Text>
                      </View>
                    </View>

                    <FontAwesome6
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={13}
                      color={theme.textSecondary}
                      solid
                    />
                  </View>

                  {/* Stage Progress Bar */}
                  <View style={styles.stageProgressWrap}>
                    <View style={{ flex: 1 }}>
                      <ProgressBar
                        progress={pct}
                        color={isCompleted ? Palette.success : Palette.primary}
                        height={6}
                      />
                    </View>
                    <Text
                      style={[
                        styles.stagePct,
                        { color: isCompleted ? Palette.success : Palette.primary },
                      ]}>
                      {pct}%
                    </Text>
                  </View>
                </Pressable>

                {/* Accordion Items */}
                {isOpen ? (
                  <View style={[styles.itemsWrap, { borderTopColor: theme.borderSubtle }]}>
                    {stage.reason ? (
                      <View
                        style={[
                          styles.reasonBox,
                          { backgroundColor: theme.backgroundElement },
                        ]}>
                        <Text style={[styles.reasonText, { color: theme.textSecondary }]}>
                          <Text style={{ fontWeight: '700', color: theme.ink }}>Lý do: </Text>
                          {stage.reason}
                        </Text>
                      </View>
                    ) : null}

                    {items.map((item: any) => {
                      const typeMeta = getItemTypeMeta(item.itemType);
                      const itemStatus = getStatusMeta(item.status);
                      const itemDone = item.status === 'COMPLETED';
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => onOpenItem(item)}
                          style={({ pressed }) => [
                            styles.itemRow,
                            {
                              backgroundColor: theme.background,
                              borderColor:
                                item.status === 'IN_PROGRESS' ? Palette.primary : theme.border,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}>
                          <View
                            style={[
                              styles.itemIconBox,
                              {
                                backgroundColor: itemDone
                                  ? theme.successSoft
                                  : `${typeMeta.color}16`,
                              },
                            ]}>
                            <FontAwesome6
                              name={itemDone ? 'check' : typeMeta.icon}
                              size={13}
                              color={itemDone ? Palette.success : typeMeta.color}
                              solid
                            />
                          </View>

                          <View style={{ flex: 1, gap: 3 }}>
                            <Text style={[styles.itemTitle, { color: theme.ink }]}>
                              {item.title}
                            </Text>
                            <View style={styles.itemMetaRow}>
                              <Text style={[styles.itemMetaText, { color: theme.textMuted }]}>
                                {typeMeta.label} · {formatMinutes(item.estimatedMinutes)}
                              </Text>
                              {item.lastScore != null ? (
                                <Text style={[styles.itemScore, { color: Palette.primaryDark }]}>
                                  · {Number(item.lastScore).toFixed(1)}/10
                                </Text>
                              ) : null}
                            </View>
                          </View>

                          <Badge label={itemStatus.label} tone={itemStatus.tone} />
                          <FontAwesome6
                            name="chevron-right"
                            size={12}
                            color={theme.textMuted}
                            solid
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  sectionHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontFamily: 'Lexend',
    fontSize: 17,
    fontWeight: '800',
  },
  sectionHint: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '500',
  },
  timeline: {
    gap: 0,
  },
  stageRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  railCol: {
    width: 28,
    alignItems: 'center',
  },
  nodeDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  nodeNum: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '800',
  },
  connector: {
    width: 2,
    flex: 1,
    minHeight: 16,
    marginVertical: 4,
    borderRadius: 1,
  },
  stageCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  stageTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  subjectIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stageTitle: {
    fontFamily: 'Lexend',
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 21,
  },
  stageMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stageMetaText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '500',
  },
  stageProgressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  stagePct: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '800',
    minWidth: 36,
    textAlign: 'right',
  },
  itemsWrap: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    gap: Spacing.sm,
  },
  reasonBox: {
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  reasonText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    lineHeight: 18,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.sm + 2,
  },
  itemIconBox: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  itemMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  itemMetaText: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
  },
  itemScore: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
