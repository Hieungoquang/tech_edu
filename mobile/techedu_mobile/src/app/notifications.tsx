import { FontAwesome6 } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Card, EmptyState } from '@/components/ui/common';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { NotificationItem } from '@/types/api';

function getNotifIconStyle(type?: string) {
  switch (type) {
    case 'EXAM':
      return { bg: '#fef3c7', color: '#d97706', icon: 'trophy' };
    case 'LESSON':
      return { bg: '#e0effe', color: '#4a9dec', icon: 'book-open' };
    case 'COURSE':
      return { bg: '#e0effe', color: '#2b84d8', icon: 'graduation-cap' };
    case 'SYSTEM':
      return { bg: '#f3e8ff', color: '#7e22ce', icon: 'gear' };
    default:
      return { bg: '#edf6ff', color: '#2b5b7c', icon: 'bell' };
  }
}

export default function NotificationsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { horizontalPadding } = useResponsive();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(
    async (isRefresh = false) => {
      if (!user) {
        setItems([]);
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const data = await mobileApi.getNotifications();
        setItems(data);
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user]
  );

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  if (!user) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <EmptyState
          icon="bell-slash"
          title="Đăng nhập để xem thông báo"
          subtitle="Nhận thông báo về khóa học, kết quả đánh giá năng lực và lịch lớp học trực tuyến."
          actionLabel="Đăng nhập"
          onAction={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{
        padding: horizontalPadding,
        paddingBottom: 40,
        alignItems: 'center',
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadNotifications(true)}
          tintColor={theme.primary}
        />
      }>
      <View style={{ width: '100%', maxWidth: 760, gap: Spacing.sm }}>
        {loading && items.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            icon="bell"
            title="Chưa có thông báo nào"
            subtitle="Mọi cập nhật mới từ TechEdu sẽ xuất hiện tại đây."
          />
        ) : (
          items.map((item) => {
            const ic = getNotifIconStyle(item.type);
            return (
            <Card
              key={item.id}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 12,
                borderColor: item.isRead ? theme.border : theme.primary,
              }}>
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: item.isRead ? theme.backgroundElement : ic.bg,
                  },
                ]}>
                <FontAwesome6
                  name={ic.icon}
                  size={16}
                  color={item.isRead ? theme.textMuted : ic.color}
                  solid
                />
              </View>
              <View style={{ flex: 1 }}>
                {item.title ? (
                  <Text style={[styles.itemTitle, { color: theme.text }]}>{item.title}</Text>
                ) : null}
                <Text style={[styles.itemMsg, { color: theme.textSecondary }]}>
                  {item.message || 'Bạn có thông báo mới từ TechEdu.'}
                </Text>
                {item.createdAt ? (
                  <Text style={[styles.itemDate, { color: theme.textMuted }]}>
                    {String(item.createdAt).replace('T', ' ').slice(0, 16)}
                  </Text>
                ) : null}
              </View>
            </Card>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontFamily: 'Lexend',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  itemMsg: {
    fontFamily: 'Lexend',
    fontSize: 14,
    lineHeight: 20,
  },
  itemDate: {
    fontFamily: 'Lexend',
    fontSize: 11,
    marginTop: 6,
  },
});
