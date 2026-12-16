import { FontAwesome6 } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { formatMinutes } from '@/components/learning-path/roadmapUtils';
import { Badge, PrimaryButton } from '@/components/ui/common';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function AiRoadmapAssistantCard({
  recommendations,
  analytics,
  adapting,
  respondingId,
  onAdapt,
  onRespond,
}: {
  recommendations: any[];
  analytics?: Record<string, any>;
  adapting: boolean;
  respondingId: number | null;
  onAdapt: () => void;
  onRespond: (recId: number, action: 'ACCEPT' | 'DISMISS') => void;
}) {
  const theme = useTheme();
  const [previewRec, setPreviewRec] = useState<any | null>(null);

  const latestAssessment = Array.isArray(analytics?.assessments)
    ? analytics.assessments[0]
    : null;
  const weakAreas: string[] = Array.isArray(analytics?.weakAreas) ? analytics.weakAreas : [];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View style={[styles.aiIconBox, { backgroundColor: theme.primarySoft }]}>
            <FontAwesome6 name="wand-magic-sparkles" size={14} color={Palette.primary} solid />
          </View>
          <Text style={[styles.title, { color: theme.ink }]}>Trợ lý lộ trình AI</Text>
        </View>
        <Pressable
          onPress={onAdapt}
          disabled={adapting}
          style={({ pressed }) => [
            styles.refreshBtn,
            {
              borderColor: theme.border,
              backgroundColor: theme.surfaceSoft,
              opacity: pressed || adapting ? 0.7 : 1,
            },
          ]}>
          {adapting ? (
            <ActivityIndicator size="small" color={Palette.primary} />
          ) : (
            <FontAwesome6 name="arrows-rotate" size={12} color={Palette.primary} solid />
          )}
          <Text style={styles.refreshText}>
            {adapting ? 'Đang phân tích' : 'Cập nhật'}
          </Text>
        </Pressable>
      </View>

      {/* Assessment & Weak Areas Context */}
      {latestAssessment || weakAreas.length > 0 ? (
        <View
          style={[
            styles.contextBox,
            { backgroundColor: theme.surfaceSoft, borderColor: theme.borderSubtle },
          ]}>
          {latestAssessment ? (
            <View style={styles.contextRow}>
              <FontAwesome6 name="clipboard-check" size={13} color={Palette.primaryDark} solid />
              <Text style={[styles.contextText, { color: theme.text }]}>
                Đánh giá gần nhất ({latestAssessment.examTitle || 'Bài đánh giá'}):{' '}
                <Text style={{ fontWeight: '800', color: Palette.primaryDark }}>
                  {Number(latestAssessment.totalScore ?? 0).toFixed(1)}/10
                </Text>
              </Text>
            </View>
          ) : null}
          {weakAreas.length > 0 ? (
            <View style={styles.contextRow}>
              <FontAwesome6 name="circle-exclamation" size={13} color={Palette.warningDark} solid />
              <Text style={[styles.contextText, { color: theme.textSecondary }]}>
                Cần củng cố: {weakAreas.slice(0, 3).join(', ')}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Pending Recommendations */}
      {recommendations.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: theme.background }]}>
          <FontAwesome6 name="circle-check" size={20} color={Palette.success} regular />
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Lộ trình hiện đang phù hợp. AI sẽ tự động đề xuất điều chỉnh sau khi bạn làm bài luyện tập hoặc đánh giá năng lực mới.
          </Text>
        </View>
      ) : (
        <View style={{ gap: Spacing.md }}>
          {recommendations.map((rec) => {
            const busy = respondingId === rec.id;
            return (
              <View
                key={rec.id}
                style={[
                  styles.recCard,
                  {
                    backgroundColor: theme.surfaceSoft,
                    borderColor: Palette.primaryBorder,
                  },
                ]}>
                <View style={styles.recTopRow}>
                  <Badge label="Đề xuất điều chỉnh" tone="primary" icon="wand-magic-sparkles" />
                </View>

                <Text style={[styles.recTitle, { color: theme.ink }]}>{rec.title}</Text>
                {rec.reason ? (
                  <Text style={[styles.recReason, { color: theme.textSecondary }]}>
                    {rec.reason}
                  </Text>
                ) : null}

                <View style={styles.recActions}>
                  <Pressable
                    onPress={() => setPreviewRec(rec)}
                    disabled={busy}
                    style={[
                      styles.previewBtn,
                      { borderColor: Palette.primary, backgroundColor: theme.surface },
                    ]}>
                    <FontAwesome6 name="eye" size={12} color={Palette.primary} regular />
                    <Text style={[styles.previewBtnText, { color: Palette.primary }]}>
                      Xem trước
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => onRespond(rec.id, 'ACCEPT')}
                    disabled={busy}
                    style={[styles.acceptBtn, { opacity: busy ? 0.6 : 1 }]}>
                    {busy ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.acceptBtnText}>Áp dụng đề xuất</Text>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => onRespond(rec.id, 'DISMISS')}
                    disabled={busy}
                    style={[styles.dismissBtn, { borderColor: theme.border }]}>
                    <Text style={[styles.dismissBtnText, { color: theme.textSecondary }]}>
                      Bỏ qua
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Preview Modal */}
      <Modal
        visible={Boolean(previewRec)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewRec(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.borderSubtle }]}>
              <Text style={[styles.modalTitle, { color: theme.ink }]}>
                Xem trước thay đổi lộ trình
              </Text>
              <Pressable onPress={() => setPreviewRec(null)} hitSlop={10}>
                <FontAwesome6 name="xmark" size={18} color={theme.textSecondary} solid />
              </Pressable>
            </View>

            {previewRec ? (
              <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: Spacing.md, paddingVertical: Spacing.md }}>
                <View style={{ gap: 4 }}>
                  <Text style={[styles.previewLabel, { color: theme.textMuted }]}>
                    NỘI DUNG ĐỀ XUẤT
                  </Text>
                  <Text style={[styles.recTitle, { color: theme.ink, fontSize: 16 }]}>
                    {previewRec.title}
                  </Text>
                </View>

                {previewRec.reason ? (
                  <View style={[styles.contextBox, { backgroundColor: theme.surfaceSoft, borderColor: Palette.primaryBorder }]}>
                    <Text style={[styles.previewLabel, { color: Palette.primaryDark }]}>
                      NGUYÊN NHÂN TỪ KẾT QUẢ HỌC TẬP
                    </Text>
                    <Text style={[styles.recReason, { color: theme.text, marginTop: 2 }]}>
                      {previewRec.reason}
                    </Text>
                  </View>
                ) : null}

                {previewRec.estimatedMinutesChange != null ? (
                  <View style={styles.contextRow}>
                    <FontAwesome6 name="clock" size={13} color={Palette.primary} regular />
                    <Text style={[styles.contextText, { color: theme.text }]}>
                      Thời lượng bổ sung dự kiến: {formatMinutes(previewRec.estimatedMinutesChange)}
                    </Text>
                  </View>
                ) : null}

                <View style={[styles.safeNote, { backgroundColor: theme.successSoft }]}>
                  <FontAwesome6 name="shield-halved" size={14} color={Palette.success} solid />
                  <Text style={[styles.safeNoteText, { color: Palette.successText }]}>
                    Khi áp dụng, tiến độ các bài học bạn đã hoàn thành vẫn được giữ nguyên.
                  </Text>
                </View>
              </ScrollView>
            ) : null}

            <View style={styles.modalFooter}>
              <PrimaryButton
                title="Bỏ qua"
                variant="outline"
                onPress={() => {
                  const id = previewRec?.id;
                  setPreviewRec(null);
                  if (id) onRespond(id, 'DISMISS');
                }}
                style={{ flex: 1, minHeight: 42 }}
              />
              <PrimaryButton
                title="Áp dụng đề xuất"
                icon="circle-check"
                onPress={() => {
                  const id = previewRec?.id;
                  setPreviewRec(null);
                  if (id) onRespond(id, 'ACCEPT');
                }}
                style={{ flex: 1.4, minHeight: 42 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  aiIconBox: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Lexend',
    fontSize: 16,
    fontWeight: '800',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  refreshText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '700',
    color: Palette.primary,
  },
  contextBox: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  contextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contextText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    lineHeight: 18,
    flex: 1,
  },
  emptyBox: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyText: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 13,
    lineHeight: 19,
  },
  recCard: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  recTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recTitle: {
    fontFamily: 'Lexend',
    fontSize: 14.5,
    fontWeight: '800',
    lineHeight: 20,
  },
  recReason: {
    fontFamily: 'Lexend',
    fontSize: 13,
    lineHeight: 19,
  },
  recActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: 4,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  previewBtnText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '700',
  },
  acceptBtn: {
    backgroundColor: Palette.primary,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '700',
  },
  dismissBtn: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissBtnText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    maxWidth: 500,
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
    fontSize: 16.5,
    fontWeight: '800',
  },
  previewLabel: {
    fontFamily: 'Lexend',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  safeNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  safeNoteText: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
});
