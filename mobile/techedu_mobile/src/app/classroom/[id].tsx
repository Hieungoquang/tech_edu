import { FontAwesome6 } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  formatScheduleInfo,
  getClassroomStatusMeta,
  getClassroomSubjectVisual,
  getPlatformLabel,
  loadSavedReminders,
  toggleSavedReminder,
} from '@/components/classrooms/classroomUtils';
import { Badge, Card, EmptyState, PrimaryButton } from '@/components/ui/common';
import { MaxContentWidth, Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { loadServerUrl, mobileApi } from '@/services/api';
import type { ClassroomItem } from '@/types/api';

async function openExternalUrl(rawUrl?: string | null) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    Alert.alert('Thông báo', 'Chưa có liên kết hợp lệ.');
    return;
  }
  let target = trimmed;
  if (!/^https?:\/\//i.test(trimmed)) {
    const base = (await loadServerUrl()).replace(/\/+$/, '');
    target = trimmed.startsWith('/') ? `${base}${trimmed}` : `${base}/${trimmed}`;
  }
  try {
    const canOpen = await Linking.canOpenURL(target);
    if (canOpen) {
      await Linking.openURL(target);
      return;
    }
  } catch {
    // fallback to WebBrowser
  }
  await WebBrowser.openBrowserAsync(target);
}

export default function ClassroomDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const classroomId = Number(id);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { horizontalPadding } = useResponsive();

  const [classroom, setClassroom] = useState<ClassroomItem | null>(null);
  const [requireApproval, setRequireApproval] = useState(false);
  const [pendingRequest, setPendingRequest] = useState(false);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [reminded, setReminded] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [joining, setJoining] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(
    async (isRefresh = false) => {
      if (!classroomId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await mobileApi.getClassroomDetail(classroomId);
        setClassroom(res.classroom);
        setRequireApproval(Boolean(res.requireApproval));
        setPendingRequest(Boolean(res.pendingRequest));
        setAnnouncements(Array.isArray(res.announcements) ? res.announcements : []);
        setMaterials(Array.isArray(res.materials) ? res.materials : []);
        setSessions(Array.isArray(res.sessions) ? res.sessions : []);
        const map = await loadSavedReminders();
        setReminded(Boolean(map[classroomId]));
      } catch (e: unknown) {
        // Fallback to mobile classrooms list if web detail endpoint requires session
        try {
          const list = await mobileApi.getClassrooms();
          const found = list.find((c) => c.id === classroomId);
          if (found) {
            setClassroom(found);
            const map = await loadSavedReminders();
            setReminded(Boolean(map[classroomId]));
          } else {
            setError(e instanceof Error ? e.message : 'Không tải được chi tiết lớp học.');
          }
        } catch {
          setError(e instanceof Error ? e.message : 'Không tải được chi tiết lớp học.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [classroomId]
  );

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleJoin = async () => {
    if (!classroom) return;
    if (!user) {
      Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để tham gia lớp học.');
      return;
    }
    setJoining(true);
    try {
      const res = await mobileApi.joinClassroom(classroom.id);
      const url = res.meetingUrl || classroom.meetingUrl;
      if (!url) {
        Alert.alert('Thông báo', res.message || 'Lớp học chưa có liên kết phòng họp.');
        return;
      }
      await openExternalUrl(url);
    } catch (e: unknown) {
      if (classroom.meetingUrl && !requireApproval && !classroom.isLocked) {
        await openExternalUrl(classroom.meetingUrl);
      } else {
        Alert.alert(
          'Không thể tham gia',
          e instanceof Error ? e.message : 'Vui lòng kiểm tra quyền truy cập lớp học.'
        );
      }
    } finally {
      setJoining(false);
    }
  };

  const handleRequestJoin = async () => {
    if (!classroom) return;
    setRequesting(true);
    try {
      const res = await mobileApi.requestJoinClassroom(classroom.id);
      setPendingRequest(true);
      Alert.alert('Đã gửi yêu cầu', res.message || 'Yêu cầu tham gia đang chờ giảng viên duyệt.');
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể gửi yêu cầu.');
    } finally {
      setRequesting(false);
    }
  };

  const handleToggleReminder = async () => {
    if (!classroom) return;
    const next = await toggleSavedReminder(classroom.id);
    const active = Boolean(next[classroom.id]);
    setReminded(active);
    Alert.alert(
      active ? 'Đã bật nhắc lịch' : 'Đã tắt nhắc lịch',
      active
        ? `Hệ thống đã lưu nhắc lịch cho lớp "${classroom.title}".`
        : `Đã hủy nhắc lịch cho lớp "${classroom.title}".`
    );
  };

  if (loading && !classroom) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: 'Chi tiết lớp học' }} />
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  if (error || !classroom) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: 'Chi tiết lớp học' }} />
        <EmptyState
          icon="circle-exclamation"
          title="Không thể mở lớp học"
          subtitle={error ?? 'Lớp học không tồn tại.'}
          actionLabel="Thử lại"
          onAction={() => loadDetail()}
        />
      </View>
    );
  }

  const statusMeta = getClassroomStatusMeta(classroom);
  const visual = getClassroomSubjectVisual(classroom.subject, classroom.title);
  const sched = formatScheduleInfo(classroom);
  const platformLabel = getPlatformLabel(classroom.platform);
  const isCancelled = statusMeta.key === 'CANCELLED';
  const isLocked = Boolean(classroom.isLocked);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{
        padding: horizontalPadding,
        paddingBottom: Math.max(insets.bottom + 24, 36),
        alignItems: 'center',
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadDetail(true)}
          tintColor={Palette.primary}
        />
      }>
      <Stack.Screen options={{ title: classroom.title }} />
      <View style={{ width: '100%', maxWidth: MaxContentWidth, gap: Spacing.md }}>
        {/* 1. Classroom Hero Card */}
        <Card style={{ gap: Spacing.md }}>
          <View style={styles.heroTop}>
            <View style={[styles.subjectAvatar, { backgroundColor: visual.bg }]}>
              <Image source={visual.image} style={{ width: 32, height: 32 }} contentFit="contain" />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.badgeRow}>
                <Badge label={statusMeta.label} tone={statusMeta.tone} />
                <Badge label={platformLabel} tone="neutral" icon="video" />
                {isLocked ? <Badge label="Đang khóa" tone="danger" icon="lock" /> : null}
              </View>
              <Text style={[styles.title, { color: theme.ink }]}>{classroom.title}</Text>
            </View>
          </View>

          <View style={[styles.metaGrid, { borderTopColor: theme.borderSubtle }]}>
            <View style={styles.metaItem}>
              <FontAwesome6 name="chalkboard-user" size={14} color={Palette.primary} solid />
              <Text style={[styles.metaText, { color: theme.text }]}>
                Giảng viên: <Text style={{ fontWeight: '700' }}>{classroom.instructorName || 'Giảng viên TechEdu'}</Text>
              </Text>
            </View>
            <View style={styles.metaItem}>
              <FontAwesome6 name="calendar-days" size={14} color={Palette.primary} solid />
              <Text style={[styles.metaText, { color: theme.text }]}>
                Lịch học: {sched.dateLabel}
                {sched.timeLabel ? ` · ${sched.timeLabel}` : ''}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <FontAwesome6 name="video" size={14} color={Palette.primary} solid />
              <Text style={[styles.metaText, { color: theme.text }]}>
                Nền tảng: {platformLabel}
              </Text>
            </View>
          </View>

          {classroom.description ? (
            <Text style={[styles.desc, { color: theme.textSecondary }]}>
              {classroom.description}
            </Text>
          ) : null}

          {/* Action Buttons by Status */}
          <View style={styles.actionRow}>
            {isCancelled ? (
              <PrimaryButton
                title="Lớp học đã hủy"
                icon="ban"
                variant="outline"
                disabled
                onPress={() => {}}
                style={{ flex: 1 }}
              />
            ) : requireApproval ? (
              <PrimaryButton
                title={pendingRequest ? 'Đang chờ giảng viên duyệt' : 'Gửi yêu cầu tham gia'}
                icon={pendingRequest ? 'clock' : 'user-plus'}
                loading={requesting}
                disabled={pendingRequest}
                onPress={handleRequestJoin}
                style={{ flex: 1 }}
              />
            ) : statusMeta.key === 'LIVE' ? (
              <PrimaryButton
                title="Tham gia ngay"
                icon="video"
                loading={joining}
                disabled={isLocked}
                onPress={handleJoin}
                style={{ flex: 1 }}
              />
            ) : statusMeta.key === 'UPCOMING' ? (
              <>
                <PrimaryButton
                  title={reminded ? 'Đã bật nhắc lịch' : 'Nhắc lịch học'}
                  icon="bell"
                  variant={reminded ? 'outline' : 'solid'}
                  onPress={handleToggleReminder}
                  style={{ flex: 1 }}
                />
                {classroom.meetingUrl ? (
                  <PrimaryButton
                    title="Vào phòng"
                    icon="arrow-up-right-from-square"
                    variant="outline"
                    loading={joining}
                    onPress={handleJoin}
                  />
                ) : null}
              </>
            ) : (
              <>
                {classroom.recordingUrl ? (
                  <PrimaryButton
                    title="Xem bản ghi buổi học"
                    icon="circle-play"
                    onPress={() => openExternalUrl(classroom.recordingUrl)}
                    style={{ flex: 1 }}
                  />
                ) : (
                  <PrimaryButton
                    title="Buổi học đã kết thúc"
                    icon="flag-checkered"
                    variant="outline"
                    disabled
                    onPress={() => {}}
                    style={{ flex: 1 }}
                  />
                )}
              </>
            )}
          </View>
        </Card>

        {/* 2. Danh sách buổi học (nếu có) */}
        {sessions.length > 0 ? (
          <Card style={{ gap: Spacing.sm }}>
            <Text style={[styles.sectionTitle, { color: theme.ink }]}>Danh sách buổi học</Text>
            {sessions.map((s: any, idx: number) => (
              <View
                key={s.id ?? idx}
                style={[styles.subRow, { borderColor: theme.border, backgroundColor: theme.background }]}>
                <FontAwesome6 name="calendar-check" size={14} color={Palette.primary} solid />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.subTitle, { color: theme.ink }]}>
                    {s.title || `Buổi học #${idx + 1}`}
                  </Text>
                  {s.schedule || s.startTime ? (
                    <Text style={[styles.subMeta, { color: theme.textMuted }]}>
                      {s.schedule || s.startTime}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </Card>
        ) : null}

        {/* 3. Tài liệu lớp học (nếu có) */}
        {materials.length > 0 || classroom.materialsUrl ? (
          <Card style={{ gap: Spacing.sm }}>
            <Text style={[styles.sectionTitle, { color: theme.ink }]}>Tài liệu lớp học</Text>
            {classroom.materialsUrl ? (
              <Pressable
                onPress={() => openExternalUrl(classroom.materialsUrl)}
                style={[styles.subRow, { borderColor: theme.border, backgroundColor: theme.background }]}>
                <FontAwesome6 name="folder-open" size={14} color={Palette.primary} solid />
                <Text style={[styles.subTitle, { color: theme.ink, flex: 1 }]}>
                  Thư mục tài liệu chung
                </Text>
                <FontAwesome6 name="arrow-up-right-from-square" size={12} color={Palette.primary} solid />
              </Pressable>
            ) : null}
            {materials.map((m: any, idx: number) => (
              <Pressable
                key={m.id ?? idx}
                onPress={() => openExternalUrl(m.fileUrl || m.url)}
                style={[styles.subRow, { borderColor: theme.border, backgroundColor: theme.background }]}>
                <FontAwesome6 name="file-lines" size={14} color={Palette.primary} regular />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.subTitle, { color: theme.ink }]}>
                    {m.title || m.fileName || `Tài liệu #${idx + 1}`}
                  </Text>
                  {m.description ? (
                    <Text style={[styles.subMeta, { color: theme.textMuted }]}>{m.description}</Text>
                  ) : null}
                </View>
                <FontAwesome6 name="arrow-up-right-from-square" size={12} color={Palette.primary} solid />
              </Pressable>
            ))}
          </Card>
        ) : null}

        {/* 4. Thông báo của giảng viên (nếu có) */}
        {announcements.length > 0 ? (
          <Card style={{ gap: Spacing.sm }}>
            <Text style={[styles.sectionTitle, { color: theme.ink }]}>
              Thông báo của giảng viên
            </Text>
            {announcements.map((a: any, idx: number) => (
              <View
                key={a.id ?? idx}
                style={[styles.subRow, { borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}>
                <FontAwesome6 name="bullhorn" size={14} color={Palette.primaryDark} solid />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.subTitle, { color: theme.ink }]}>
                    {a.title || a.authorName || 'Thông báo'}
                  </Text>
                  <Text style={[styles.subMeta, { color: theme.textSecondary }]}>
                    {a.content || a.message}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  subjectAvatar: {
    width: 54,
    height: 54,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  title: {
    fontFamily: 'Lexend',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 27,
  },
  metaGrid: {
    borderTopWidth: 1,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  metaText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    flex: 1,
  },
  desc: {
    fontFamily: 'Lexend',
    fontSize: 14,
    lineHeight: 21,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: 'Lexend',
    fontSize: 16,
    fontWeight: '800',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  subTitle: {
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '700',
  },
  subMeta: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    lineHeight: 18,
  },
});
