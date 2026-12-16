import { FontAwesome6 } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { getRoleLabel } from '@/components/profile/EditProfileModal';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import {
  type AppLanguage,
  type LessonFontSize,
  type LessonLineHeight,
  type ThemeMode,
  useSettings,
} from '@/context/SettingsContext';
import { useTheme } from '@/hooks/use-theme';
import { isDevServerOverrideAllowed, mobileApi } from '@/services/api';

type SettingsSection =
  | 'appearance'
  | 'language'
  | 'notifications'
  | 'study'
  | 'clippy'
  | 'security'
  | 'privacy'
  | 'about';

export default function SettingsScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ section?: string }>();
  const { width, height } = useWindowDimensions();
  const isMasterDetail = width >= 900 && width > height;
  const isCompact = width < 640;

  const {
    themeMode,
    setThemeMode,
    language,
    setLanguage,
    lessonFontSize,
    lessonLineHeight,
    focusReadingMode,
    setStudyPrefs,
    resetStudyPrefs,
    clippyPrefs,
    setClippyPrefs,
    notificationPrefs,
    setNotificationPrefs,
    t,
  } = useSettings();

  const { user, serverUrl, updateServerUrl, restoreDefaultServerUrl } = useAuth();

  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  // Change password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Dev server state (only active when isDevServerOverrideAllowed === true)
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connStatus, setConnStatus] = useState<'idle' | 'ok' | 'fail'>('idle');
  const urlInput = draftUrl ?? serverUrl;

  useEffect(() => {
    const req = params?.section as SettingsSection | undefined;
    if (req) {
      setActiveSection(req);
      if (!isMasterDetail) setMobileModalOpen(true);
    }
  }, [params?.section, isMasterDetail]);

  const appVersion = Constants.expoConfig?.version || '1.0.0';
  const buildNumber =
    Constants.expoConfig?.ios?.buildNumber ||
    (Constants.expoConfig?.android?.versionCode != null
      ? String(Constants.expoConfig.android.versionCode)
      : '1');

  const customizationCategories: {
    key: SettingsSection;
    title: string;
    icon: 'palette' | 'language' | 'bell' | 'book-open-reader' | 'wand-magic-sparkles';
    color: string;
  }[] = [
    { key: 'appearance', title: t('appearanceTitle'), icon: 'palette', color: '#1D6FB8' },
    { key: 'language', title: t('languageTitle'), icon: 'language', color: '#2563EB' },
    { key: 'notifications', title: t('notificationsTitle'), icon: 'bell', color: '#D97706' },
    { key: 'study', title: t('studyExpTitle'), icon: 'book-open-reader', color: '#16A34A' },
    { key: 'clippy', title: t('clippyTitle'), icon: 'wand-magic-sparkles', color: '#7C3AED' },
  ];

  const systemCategories: {
    key: SettingsSection;
    title: string;
    icon: 'shield-halved' | 'user-shield' | 'circle-info';
    color: string;
  }[] = [
    { key: 'security', title: t('securityTitle'), icon: 'shield-halved', color: '#2563EB' },
    { key: 'privacy', title: t('privacyTitle'), icon: 'user-shield', color: '#059669' },
    { key: 'about', title: t('appInfoTitle'), icon: 'circle-info', color: '#64748B' },
  ];

  const handleSelectSection = (sec: SettingsSection) => {
    setActiveSection(sec);
    if (!isMasterDetail) setMobileModalOpen(true);
  };

  const handleChangePassword = async () => {
    setPwdError(null);
    if (!oldPassword) {
      setPwdError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdError('Mật khẩu mới phải có tối thiểu 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setPwdSaving(true);
    try {
      const res = await mobileApi.changeMobilePassword({
        oldPassword,
        newPassword,
        confirmPassword,
      });
      if (res?.success) {
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        Alert.alert('Thành công', res.message || 'Đã đổi mật khẩu thành công.');
      } else {
        setPwdError(res?.message || 'Không thể đổi mật khẩu.');
      }
    } catch (e: any) {
      setPwdError(e?.message || 'Không thể đổi mật khẩu.');
    } finally {
      setPwdSaving(false);
    }
  };

  const handleSaveServer = async () => {
    if (!isDevServerOverrideAllowed) return;
    const saved = await updateServerUrl(urlInput);
    setDraftUrl(null);
    setTestingConn(true);
    const ok = await mobileApi.testConnection(saved);
    setTestingConn(false);
    setConnStatus(ok ? 'ok' : 'fail');
    Alert.alert(
      ok ? t('connected') : t('connectionFailed'),
      ok ? `Backend: ${saved}` : `Không thể kết nối tới ${saved}.`
    );
  };

  const handleResetServer = async () => {
    if (!isDevServerOverrideAllowed) return;
    const def = await restoreDefaultServerUrl();
    setDraftUrl(null);
    setConnStatus('idle');
    Alert.alert(t('resetDefault'), def);
  };

  const renderSectionBody = () => {
    switch (activeSection) {
      case 'appearance': {
        const themeOptions: {
          key: ThemeMode;
          title: string;
          desc: string;
          previewBg: string;
          previewBar: string;
          previewText: string;
        }[] = [
          {
            key: 'system',
            title: t('themeSystem'),
            desc: t('themeSystemDesc'),
            previewBg: '#F1F5F9',
            previewBar: '#1E293B',
            previewText: '#0F172A',
          },
          {
            key: 'light',
            title: t('themeLight'),
            desc: t('themeLightDesc'),
            previewBg: '#FFFFFF',
            previewBar: '#4A9DEC',
            previewText: '#111827',
          },
          {
            key: 'dark',
            title: t('themeDark'),
            desc: t('themeDarkDesc'),
            previewBg: '#18181B',
            previewBar: '#4A9DEC',
            previewText: '#F4F4F5',
          },
        ];
        return (
          <View style={{ gap: 12 }}>
            <Text style={[styles.detailTitle, { color: theme.text }]}>{t('appearanceTitle')}</Text>
            <Text style={[styles.detailSub, { color: theme.textSecondary }]}>{t('appearanceSub')}</Text>

            <View style={{ flexDirection: isCompact ? 'column' : 'row', gap: 12, marginTop: 4 }}>
              {themeOptions.map((opt) => {
                const active = themeMode === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setThemeMode(opt.key)}
                    style={[
                      styles.themeCard,
                      !isCompact && { flex: 1 },
                      {
                        backgroundColor: active ? '#F0F7FF' : theme.surfaceSoft,
                        borderColor: active ? Palette.primary : theme.border,
                      },
                    ]}
                  >
                    {/* Visual Theme Preview */}
                    <View style={[styles.themePreview, { backgroundColor: opt.previewBg, borderColor: theme.border }]}>
                      <View style={{ height: 8, width: '55%', borderRadius: 4, backgroundColor: opt.previewBar }} />
                      <View style={{ height: 6, width: '80%', borderRadius: 3, backgroundColor: opt.previewText, opacity: 0.2 }} />
                      <View style={{ height: 6, width: '65%', borderRadius: 3, backgroundColor: opt.previewText, opacity: 0.15 }} />
                    </View>
                    <Text style={{ fontSize: 14.5, fontWeight: '800', color: active ? '#165996' : theme.text }}>
                      {opt.title}
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textSecondary, lineHeight: 17 }}>{opt.desc}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      }

      case 'language': {
        const langs: { key: AppLanguage; code: string; title: string; sub: string }[] = [
          { key: 'vi', code: 'VI', title: t('langVi'), sub: t('langViSub') },
          { key: 'en', code: 'EN', title: t('langEn'), sub: t('langEnSub') },
        ];
        return (
          <View style={{ gap: 12 }}>
            <Text style={[styles.detailTitle, { color: theme.text }]}>{t('languageTitle')}</Text>
            <Text style={[styles.detailSub, { color: theme.textSecondary }]}>{t('languageSub')}</Text>
            {langs.map((l) => {
              const active = language === l.key;
              return (
                <Pressable
                  key={l.key}
                  onPress={() => setLanguage(l.key)}
                  style={[
                    styles.selectRow,
                    {
                      backgroundColor: active ? '#F0F7FF' : theme.surfaceSoft,
                      borderColor: active ? Palette.primary : theme.border,
                    },
                  ]}
                >
                  <View style={[styles.langCodeBox, { backgroundColor: active ? Palette.primary : theme.surface }]}>
                    <Text style={{ fontWeight: '900', color: active ? '#FFFFFF' : theme.text }}>{l.code}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '700', color: active ? '#165996' : theme.text }}>
                      {l.title}
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textSecondary }}>{l.sub}</Text>
                  </View>
                  <FontAwesome6
                    name={active ? 'circle-check' : 'circle'}
                    size={18}
                    color={active ? Palette.primary : theme.textMuted}
                    solid={active}
                  />
                </Pressable>
              );
            })}
            <Text style={{ fontSize: 12, color: theme.textMuted, lineHeight: 18 }}>
              Lưu ý: Nội dung bài giảng và câu hỏi do giảng viên biên soạn được giữ nguyên ngôn ngữ gốc.
            </Text>
          </View>
        );
      }

      case 'notifications': {
        const items: { key: keyof typeof notificationPrefs; label: string; sub: string }[] = [
          { key: 'classrooms', label: 'Nhắc lịch lớp học trực tuyến', sub: 'Hiển thị nhắc nhở trước giờ học trực tuyến' },
          { key: 'courses', label: 'Cập nhật khóa học', sub: 'Thông báo bài giảng hoặc tài liệu mới trong khóa đã đăng ký' },
          { key: 'exams', label: 'Kết quả đánh giá', sub: 'Thông báo khi có điểm bài đánh giá năng lực' },
          { key: 'achievements', label: 'Thành tích và huy hiệu', sub: 'Thông báo khi mở khóa huy hiệu hoặc chứng chỉ mới' },
          { key: 'aiReview', label: 'Gợi ý ôn tập từ AI', sub: 'Đề xuất ôn tập lỗi sai và điều chỉnh lộ trình học tập' },
        ];
        return (
          <View style={{ gap: 12 }}>
            <Text style={[styles.detailTitle, { color: theme.text }]}>{t('notificationsTitle')}</Text>
            <Text style={[styles.detailSub, { color: theme.textSecondary }]}>{t('notificationsSub')}</Text>
            <View style={styles.noticeBanner}>
              <FontAwesome6 name="circle-info" size={14} color="#B45309" solid />
              <Text style={{ flex: 1, fontSize: 12, color: '#78350F', lineHeight: 17 }}>
                Các tùy chọn này áp dụng cho trung tâm thông báo trong ứng dụng. Push Notification cấp hệ điều hành chưa được tích hợp gói native `expo-notifications`.
              </Text>
            </View>
            {items.map((it) => (
              <View key={it.key} style={[styles.switchRow, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{it.label}</Text>
                  <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>{it.sub}</Text>
                </View>
                <Switch
                  value={notificationPrefs[it.key]}
                  onValueChange={(v) => setNotificationPrefs({ [it.key]: v })}
                  trackColor={{ false: '#CBD5E1', true: '#7CC4FA' }}
                  thumbColor={notificationPrefs[it.key] ? Palette.primary : '#F8FAFC'}
                />
              </View>
            ))}
          </View>
        );
      }

      case 'study': {
        const fontSizes: LessonFontSize[] = [14, 16, 18, 20];
        const lineHeights: { key: LessonLineHeight; label: string }[] = [
          { key: 1.5, label: 'Gọn (1.5)' },
          { key: 1.7, label: 'Chuẩn (1.7)' },
          { key: 1.9, label: 'Thoáng (1.9)' },
        ];
        return (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.detailTitle, { color: theme.text }]}>{t('studyExpTitle')}</Text>
                <Text style={[styles.detailSub, { color: theme.textSecondary }]}>{t('studyExpSub')}</Text>
              </View>
              <Pressable onPress={resetStudyPrefs} style={[styles.resetChip, { borderColor: theme.border }]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: Palette.primary }}>Khôi phục mặc định</Text>
              </Pressable>
            </View>

            <Text style={[styles.groupLabel, { color: theme.textSecondary }]}>KÍCH THƯỚC CHỮ BÀI GIẢNG</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {fontSizes.map((sz) => {
                const active = lessonFontSize === sz;
                return (
                  <Pressable
                    key={sz}
                    onPress={() => setStudyPrefs({ lessonFontSize: sz })}
                    style={[
                      styles.chipBtn,
                      {
                        backgroundColor: active ? Palette.primary : theme.surfaceSoft,
                        borderColor: active ? Palette.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>{sz} px</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.groupLabel, { color: theme.textSecondary }]}>KHOẢNG CÁCH DÒNG</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {lineHeights.map((lh) => {
                const active = lessonLineHeight === lh.key;
                return (
                  <Pressable
                    key={lh.key}
                    onPress={() => setStudyPrefs({ lessonLineHeight: lh.key })}
                    style={[
                      styles.chipBtn,
                      {
                        backgroundColor: active ? Palette.primary : theme.surfaceSoft,
                        borderColor: active ? Palette.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>{lh.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Live Preview */}
            <View style={[styles.previewBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, marginBottom: 6 }}>
                XEM TRƯỚC NỘI DUNG BÀI GIẢNG
              </Text>
              <Text
                style={{
                  fontSize: lessonFontSize,
                  lineHeight: Math.round(lessonFontSize * lessonLineHeight),
                  color: theme.text,
                }}
              >
                Microsoft Word hỗ trợ sao chép định dạng nhanh bằng Format Painter để đồng bộ phông chữ và bố cục văn bản.
              </Text>
            </View>

            <View style={[styles.switchRow, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>Chế độ đọc tập trung</Text>
                <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                  Ưu tiên không gian đọc toàn màn hình khi mở bài giảng
                </Text>
              </View>
              <Switch
                value={focusReadingMode}
                onValueChange={(v) => setStudyPrefs({ focusReadingMode: v })}
                trackColor={{ false: '#CBD5E1', true: '#7CC4FA' }}
                thumbColor={focusReadingMode ? Palette.primary : '#F8FAFC'}
              />
            </View>
          </View>
        );
      }

      case 'clippy':
        return (
          <View style={{ gap: 12 }}>
            <Text style={[styles.detailTitle, { color: theme.text }]}>{t('clippyTitle')}</Text>
            <Text style={[styles.detailSub, { color: theme.textSecondary }]}>
              Trợ lý AI Clippy hỗ trợ giải thích bài giảng, tra cứu kiến thức và ôn tập lỗi sai trên Mobile.
            </Text>

            <View style={[styles.switchRow, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>Hiển thị biểu tượng Clippy</Text>
                <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                  Ẩn biểu tượng nổi vẫn giữ nguyên tính năng Hỏi AI trong bài học và Sổ tay lỗi sai
                </Text>
              </View>
              <Switch
                value={clippyPrefs.visible}
                onValueChange={(v) => setClippyPrefs({ visible: v })}
                trackColor={{ false: '#CBD5E1', true: '#7CC4FA' }}
                thumbColor={clippyPrefs.visible ? Palette.primary : '#F8FAFC'}
              />
            </View>

            <View style={[styles.switchRow, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>Lời chào tự động</Text>
                <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                  Mặc định tắt để tránh che nội dung khi chuyển màn hình
                </Text>
              </View>
              <Switch
                value={clippyPrefs.autoGreet}
                onValueChange={(v) => setClippyPrefs({ autoGreet: v })}
                trackColor={{ false: '#CBD5E1', true: '#7CC4FA' }}
                thumbColor={clippyPrefs.autoGreet ? Palette.primary : '#F8FAFC'}
              />
            </View>

            <View style={[styles.switchRow, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>Gợi ý câu hỏi theo bài học</Text>
                <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                  Hiển thị các câu hỏi gợi ý nhanh phù hợp với bài giảng đang học
                </Text>
              </View>
              <Switch
                value={clippyPrefs.lessonSuggestions}
                onValueChange={(v) => setClippyPrefs({ lessonSuggestions: v })}
                trackColor={{ false: '#CBD5E1', true: '#7CC4FA' }}
                thumbColor={clippyPrefs.lessonSuggestions ? Palette.primary : '#F8FAFC'}
              />
            </View>
          </View>
        );

      case 'security': {
        const provider = (user?.authProvider || 'LOCAL').toUpperCase();
        const isSocial = provider !== 'LOCAL';
        return (
          <View style={{ gap: 12 }}>
            <Text style={[styles.detailTitle, { color: theme.text }]}>{t('securityTitle')}</Text>
            <Text style={[styles.detailSub, { color: theme.textSecondary }]}>{t('securitySub')}</Text>

            {user ? (
              <View style={[styles.previewBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
                <Text style={{ fontSize: 13, color: theme.textSecondary }}>
                  Tài khoản: <Text style={{ fontWeight: '700', color: theme.text }}>{user.email}</Text>
                </Text>
                <Text style={{ fontSize: 13, color: theme.textSecondary, marginTop: 4 }}>
                  Phương thức đăng nhập:{' '}
                  <Text style={{ fontWeight: '700', color: Palette.primary }}>
                    {isSocial ? `Tài khoản liên kết ${provider}` : 'Email & Mật khẩu'}
                  </Text>
                </Text>
                <Text style={{ fontSize: 13, color: theme.textSecondary, marginTop: 4 }}>
                  Vai trò (Chỉ xem): <Text style={{ fontWeight: '700', color: theme.text }}>{getRoleLabel(user.role)}</Text>
                </Text>
              </View>
            ) : null}

            {isSocial ? (
              <View style={styles.noticeBanner}>
                <FontAwesome6 name="shield-halved" size={15} color="#B45309" solid />
                <Text style={{ flex: 1, fontSize: 13, color: '#78350F', lineHeight: 19 }}>
                  Bạn đang đăng nhập bằng {provider}, không sử dụng mật khẩu nội bộ trên TechEdu. Vui lòng quản lý bảo mật trực tiếp trên tài khoản {provider} của bạn.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {pwdError ? (
                  <View style={styles.errorBanner}>
                    <Text style={{ color: '#991B1B', fontSize: 13 }}>{pwdError}</Text>
                  </View>
                ) : null}

                <Text style={[styles.groupLabel, { color: theme.textSecondary }]}>MẬT KHẨU HIỆN TẠI</Text>
                <TextInput
                  value={oldPassword}
                  onChangeText={setOldPassword}
                  secureTextEntry
                  placeholder="Nhập mật khẩu hiện tại"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
                />

                <Text style={[styles.groupLabel, { color: theme.textSecondary }]}>MẬT KHẨU MỚI (TỐI THIỂU 8 KÝ TỰ)</Text>
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                  placeholder="Nhập mật khẩu mới"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
                />

                <Text style={[styles.groupLabel, { color: theme.textSecondary }]}>XÁC NHẬN MẬT KHẨU MỚI</Text>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  placeholder="Nhập lại mật khẩu mới"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
                />

                <Pressable
                  onPress={handleChangePassword}
                  disabled={pwdSaving}
                  style={[styles.primaryBtn, pwdSaving && { opacity: 0.7 }]}
                >
                  {pwdSaving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Cập nhật mật khẩu</Text>
                  )}
                </Pressable>
              </View>
            )}
          </View>
        );
      }

      case 'privacy':
        return (
          <View style={{ gap: 12 }}>
            <Text style={[styles.detailTitle, { color: theme.text }]}>{t('privacyTitle')}</Text>
            <Text style={[styles.detailSub, { color: theme.textSecondary }]}>{t('privacySub')}</Text>

            <View style={[styles.previewBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border, gap: 8 }]}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>Bảo vệ dữ liệu học viên</Text>
              <Text style={{ fontSize: 13, color: theme.textSecondary, lineHeight: 19 }}>
                • Thông tin hồ sơ, tiến độ bài học, hồ sơ năng lực và sổ tay lỗi sai chỉ hiển thị cho chính tài khoản của bạn.
              </Text>
              <Text style={{ fontSize: 13, color: theme.textSecondary, lineHeight: 19 }}>
                • Dữ liệu gửi tới Trợ lý AI &amp; RAG được ẩn danh (không gửi email hoặc thông tin định danh cá nhân).
              </Text>
              <Text style={{ fontSize: 13, color: theme.textSecondary, lineHeight: 19 }}>
                • Quyền thông báo và ảnh đại diện có thể điều chỉnh bất kỳ lúc nào trong mục Cài đặt hoặc Hồ sơ cá nhân.
              </Text>
            </View>
          </View>
        );

      case 'about':
        return (
          <View style={{ gap: 12 }}>
            <Text style={[styles.detailTitle, { color: theme.text }]}>{t('appInfoTitle')}</Text>
            <Text style={[styles.detailSub, { color: theme.textSecondary }]}>{t('appInfoSub')}</Text>

            <View style={[styles.aboutHero, { backgroundColor: '#F0F7FF', borderColor: '#7CC4FA' }]}>
              <Image
                source={require('../../assets/images/icon.png')}
                style={{ width: 52, height: 52, borderRadius: 14 }}
                contentFit="cover"
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: '900', color: '#134878' }}>TechEdu Learning Hub</Text>
                <Text style={{ fontSize: 12.5, color: '#0F385E', marginTop: 2 }}>
                  Hệ thống học tập Tin học &amp; Luyện thi chứng chỉ thông minh
                </Text>
              </View>
            </View>

            <View style={[styles.previewBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border, gap: 8 }]}>
              <View style={styles.infoRow}>
                <Text style={{ fontSize: 13, color: theme.textSecondary }}>{t('appVersion')}</Text>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}>
                  {appVersion} (Build {buildNumber})
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={{ fontSize: 13, color: theme.textSecondary }}>{t('appPlatform')}</Text>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}>
                  {Platform.OS === 'ios' ? 'iOS / iPadOS' : Platform.OS === 'android' ? 'Android' : 'Web'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={{ fontSize: 13, color: theme.textSecondary }}>Trạng thái hệ thống</Text>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#16A34A' }}>
                  {connStatus === 'fail' ? 'Chưa phản hồi' : 'Sẵn sàng đồng bộ'}
                </Text>
              </View>
            </View>

            {/* Developer LAN Server Config: ONLY visible in Development / Testing */}
            {isDevServerOverrideAllowed ? (
              <View style={[styles.previewBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border, gap: 10 }]}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>{t('serverTitle')}</Text>
                <Text style={{ fontSize: 12, color: theme.textSecondary }}>{t('serverSub')}</Text>
                <TextInput
                  value={urlInput}
                  onChangeText={setDraftUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border }]}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable
                    onPress={handleSaveServer}
                    disabled={testingConn}
                    style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}
                  >
                    <Text style={styles.primaryBtnText}>{testingConn ? 'Đang kiểm tra...' : t('saveAndTest')}</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleResetServer}
                    style={[styles.resetChip, { borderColor: theme.border, paddingHorizontal: 14, justifyContent: 'center' }]}
                  >
                    <Text style={{ fontWeight: '700', color: theme.text }}>{t('resetDefault')}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        );
    }
  };

  const CategorySidebar = (
    <View style={{ gap: 14 }}>
      <View>
        <Text style={[styles.groupLabel, { color: theme.textMuted }]}>TÙY CHỈNH ỨNG DỤNG</Text>
        <View style={[styles.catCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {customizationCategories.map((c, idx) => {
            const active = isMasterDetail && activeSection === c.key;
            return (
              <React.Fragment key={c.key}>
                {idx > 0 ? <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} /> : null}
                <Pressable
                  onPress={() => handleSelectSection(c.key)}
                  style={[styles.catItem, active && { backgroundColor: '#F0F7FF' }]}
                >
                  <View style={[styles.catIcon, { backgroundColor: active ? Palette.primary : theme.surfaceSoft }]}>
                    <FontAwesome6 name={c.icon} size={14} color={active ? '#FFFFFF' : c.color} solid />
                  </View>
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 14,
                      fontWeight: active ? '800' : '600',
                      color: active ? '#165996' : theme.text,
                    }}
                  >
                    {c.title}
                  </Text>
                  <FontAwesome6 name="chevron-right" size={12} color={active ? Palette.primary : theme.textMuted} solid />
                </Pressable>
              </React.Fragment>
            );
          })}
        </View>
      </View>

      <View>
        <Text style={[styles.groupLabel, { color: theme.textMuted }]}>HỆ THỐNG</Text>
        <View style={[styles.catCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {systemCategories.map((c, idx) => {
            const active = isMasterDetail && activeSection === c.key;
            return (
              <React.Fragment key={c.key}>
                {idx > 0 ? <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} /> : null}
                <Pressable
                  onPress={() => handleSelectSection(c.key)}
                  style={[styles.catItem, active && { backgroundColor: '#F0F7FF' }]}
                >
                  <View style={[styles.catIcon, { backgroundColor: active ? Palette.primary : theme.surfaceSoft }]}>
                    <FontAwesome6 name={c.icon} size={14} color={active ? '#FFFFFF' : c.color} solid />
                  </View>
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 14,
                      fontWeight: active ? '800' : '600',
                      color: active ? '#165996' : theme.text,
                    }}
                  >
                    {c.title}
                  </Text>
                  <FontAwesome6 name="chevron-right" size={12} color={active ? Palette.primary : theme.textMuted} solid />
                </Pressable>
              </React.Fragment>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: isCompact ? 12 : 24,
          paddingTop: 16,
          paddingBottom: 88,
          maxWidth: 1200,
          width: '100%',
          alignSelf: 'center',
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ marginBottom: 16 }}>
          <Text style={[styles.pageTitle, { color: theme.ink }]}>{t('settingsTitle')}</Text>
          <Text style={{ fontSize: 13.5, color: theme.textSecondary, marginTop: 3 }}>{t('settingsSubtitle')}</Text>
        </View>

        {isMasterDetail ? (
          <View style={styles.masterDetailRow}>
            {/* Left 30%: Categories */}
            <View style={{ flex: 30 }}>{CategorySidebar}</View>
            {/* Right 70%: Active Category Content */}
            <View style={[styles.detailCard, { flex: 70, backgroundColor: theme.surface, borderColor: theme.border }]}>
              {renderSectionBody()}
            </View>
          </View>
        ) : (
          CategorySidebar
        )}
      </ScrollView>

      {/* Portrait Tablet & Phone Detail Screen */}
      <Modal
        visible={!isMasterDetail && mobileModalOpen}
        animationType="slide"
        onRequestClose={() => setMobileModalOpen(false)}
      >
        <View style={[styles.mobileModal, { backgroundColor: theme.surface }]}>
          <View style={[styles.mobileModalHeader, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => setMobileModalOpen(false)} style={styles.backRow}>
              <FontAwesome6 name="chevron-left" size={14} color={Palette.primary} solid />
              <Text style={{ fontSize: 14, fontWeight: '700', color: Palette.primary }}>{t('back')}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
            {renderSectionBody()}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pageTitle: { fontFamily: 'Lexend', fontSize: 24, fontWeight: '900' },
  masterDetailRow: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  groupLabel: { fontFamily: 'Lexend', fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginBottom: 6 },
  catCard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  catItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  catIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, marginLeft: 58 },
  detailCard: { borderRadius: 16, borderWidth: 1, padding: 20 },
  detailTitle: { fontFamily: 'Lexend', fontSize: 19, fontWeight: '800' },
  detailSub: { fontFamily: 'Lexend', fontSize: 13, lineHeight: 18 },

  themeCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    gap: 6,
  },
  themePreview: {
    height: 54,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  langCodeBox: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  errorBanner: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  chipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  resetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  previewBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Lexend',
    fontSize: 14,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontFamily: 'Lexend', fontSize: 14 },
  aboutHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mobileModal: { flex: 1, paddingTop: 48 },
  mobileModalHeader: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
