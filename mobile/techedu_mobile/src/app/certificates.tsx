import { FontAwesome6 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Badge,
  Card,
  EmptyState,
  PrimaryButton,
  ProgressBar,
  SectionHeader,
} from '@/components/ui/common';
import { MaxContentWidth, Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { CertificatesResponse } from '@/types/api';

export default function CertificatesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { columns, horizontalPadding } = useResponsive();

  const [data, setData] = useState<CertificatesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [claimingId, setClaimingId] = useState<number | null>(null);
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
        const res = await mobileApi.getCertificates();
        setData(res);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Không thể tải danh sách chứng chỉ.');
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

  const handleClaim = async (courseId: number) => {
    setClaimingId(courseId);
    try {
      const res = await mobileApi.claimCertificate(courseId);
      Alert.alert('Chúc mừng!', res.message || 'Đã cấp chứng chỉ thành công!');
      await loadData();
    } catch (e: unknown) {
      Alert.alert('Chưa thể cấp chứng chỉ', e instanceof Error ? e.message : 'Vui lòng thử lại.');
    } finally {
      setClaimingId(null);
    }
  };

  const openUrl = async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      Alert.alert('Lỗi', 'Không thể mở trang xem chứng chỉ.');
    }
  };

  if (!user) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <EmptyState
          icon="award"
          title="Đăng nhập để xem Chứng chỉ"
          subtitle="Hoàn thành khóa học để nhận chứng chỉ xác thực có mã QR từ TechEdu."
          actionLabel="Đăng nhập"
          onAction={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  const cardWidth = columns === 3 ? '31.8%' : columns === 2 ? '48.5%' : '100%';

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
          onRefresh={() => loadData(true)}
          tintColor={Palette.primary}
        />
      }>
      <View style={{ width: '100%', maxWidth: MaxContentWidth, gap: Spacing.xl }}>
        {loading && !data ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={Palette.primary} />
          </View>
        ) : error ? (
          <EmptyState
            icon="triangle-exclamation"
            title="Không tải được chứng chỉ"
            subtitle={error}
            actionLabel="Thử lại"
            onAction={() => loadData()}
          />
        ) : data ? (
          <>
            {/* Summary Banner */}
            <LinearGradient
              colors={['#111111', '#292524']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroBanner}>
              <View style={styles.heroIcon}>
                <FontAwesome6 name="award" size={24} color="#FFFFFF" solid />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroTitle}>
                  Chứng chỉ của tôi ({data.totalCertificates})
                </Text>
                <Text style={styles.heroSub}>
                  Mỗi chứng chỉ hoàn thành khóa học đều có mã xác thực và QR tra cứu công khai.
                </Text>
              </View>
            </LinearGradient>

            {/* Issued Certificates */}
            <View>
              <SectionHeader title="Chứng chỉ đã đạt được" />
              {data.certificates.length === 0 ? (
                <Card>
                  <EmptyState
                    icon="award"
                    title="Bạn chưa có chứng chỉ nào"
                    subtitle="Hoàn thành 100% bài học trong một khóa học để nhận chứng chỉ TechEdu."
                    actionLabel="Xem khóa học"
                    onAction={() => router.replace('/(tabs)/courses')}
                  />
                </Card>
              ) : (
                <View style={styles.grid}>
                  {data.certificates.map((cert) => (
                    <Card
                      key={cert.id}
                      style={{ width: cardWidth, borderColor: Palette.primary, gap: Spacing.sm }}>
                      <View style={styles.certTop}>
                        <Badge label="Đã xác thực" tone="success" icon="circle-check" />
                        <Text style={[styles.certCode, { color: theme.textMuted }]}>
                          {cert.certificateCode}
                        </Text>
                      </View>
                      <Text style={[styles.certTitle, { color: theme.ink }]}>
                        {cert.courseTitle}
                      </Text>
                      <Text style={[styles.certMeta, { color: theme.textSecondary }]}>
                        Học viên: {cert.studentName}
                      </Text>
                      <Text style={[styles.certMeta, { color: theme.textMuted }]}>
                        Ngày cấp: {cert.issuedAt ? cert.issuedAt.slice(0, 10) : '—'}
                      </Text>
                      <View style={styles.certBtns}>
                        <PrimaryButton
                          title="Xem & Tải PDF"
                          icon="arrow-up-right-from-square"
                          onPress={() => openUrl(cert.viewUrl)}
                          style={{ flex: 1, minHeight: 40 }}
                        />
                        <PrimaryButton
                          title="Xác thực"
                          variant="outline"
                          onPress={() => openUrl(cert.verifyUrl)}
                          style={{ minHeight: 40 }}
                        />
                      </View>
                    </Card>
                  ))}
                </View>
              )}
            </View>

            {/* Eligible / In-Progress Courses */}
            {data.courseProgressList.length > 0 ? (
              <View>
                <SectionHeader title="Tiến độ nhận chứng chỉ theo khóa học" />
                <View style={styles.grid}>
                  {data.courseProgressList.map((cp) => {
                    const pct = Math.round(cp.progressPercent ?? cp.percentage ?? 0);
                    return (
                      <Card key={cp.courseId} style={{ width: cardWidth, gap: Spacing.sm }}>
                        <View style={styles.certTop}>
                          <Badge
                            label={
                              cp.hasCertificate
                                ? 'Đã nhận chứng chỉ'
                                : cp.eligible
                                  ? 'Đủ điều kiện'
                                  : 'Đang học'
                            }
                            tone={
                              cp.hasCertificate ? 'success' : cp.eligible ? 'primary' : 'neutral'
                            }
                          />
                          <Text style={{ fontWeight: '700', color: Palette.primary }}>{pct}%</Text>
                        </View>
                        <Text style={[styles.certTitle, { color: theme.ink }]}>
                          {cp.courseTitle}
                        </Text>
                        <ProgressBar progress={pct} />
                        {!cp.hasCertificate && cp.eligible ? (
                          <PrimaryButton
                            title="Nhận chứng chỉ ngay"
                            icon="award"
                            loading={claimingId === cp.courseId}
                            onPress={() => handleClaim(cp.courseId)}
                            style={{ marginTop: 4, minHeight: 40 }}
                          />
                        ) : !cp.hasCertificate ? (
                          <PrimaryButton
                            title="Tiếp tục học"
                            variant="outline"
                            onPress={() =>
                              router.push({
                                pathname: '/course/[id]',
                                params: { id: String(cp.courseId) },
                              })
                            }
                            style={{ marginTop: 4, minHeight: 40 }}
                          />
                        ) : null}
                      </Card>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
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
    paddingVertical: 60,
  },
  heroBanner: {
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 21,
    fontWeight: '800',
  },
  heroSub: {
    color: 'rgba(255,255,255,0.88)',
    fontFamily: 'Lexend',
    fontSize: 13.5,
    marginTop: 4,
    lineHeight: 19,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  certTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  certCode: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '600',
  },
  certTitle: {
    fontFamily: 'Lexend',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  certMeta: {
    fontFamily: 'Lexend',
    fontSize: 13,
  },
  certBtns: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
});
