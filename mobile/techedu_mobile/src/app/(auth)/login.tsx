import { FontAwesome6 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthBackground } from '@/components/ui/auth-background';
import { Card, PrimaryButton } from '@/components/ui/common';
import { TechEduBrand } from '@/components/ui/web-components';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth, type SocialProvider } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

export default function LoginScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login, loginWithSocial, serverUrl, updateServerUrl, restoreDefaultServerUrl } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<SocialProvider | null>(null);

  // Optional inline Backend URL editor for testing on physical iPhone / iPad
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [testingServer, setTestingServer] = useState(false);
  const urlInput = draftUrl ?? serverUrl;

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập email/tên đăng nhập và mật khẩu.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace('/');
    } catch (e: unknown) {
      Alert.alert('Đăng nhập thất bại', e instanceof Error ? e.message : 'Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialLogin = async (provider: SocialProvider) => {
    if (socialLoading || submitting) return;
    setSocialLoading(provider);
    try {
      const ok = await loginWithSocial(provider);
      if (ok) {
        router.replace('/');
      }
    } catch (e: unknown) {
      Alert.alert(
        `Đăng nhập ${provider === 'google' ? 'Google' : 'Facebook'} thất bại`,
        e instanceof Error ? e.message : 'Không thể hoàn tất đăng nhập.'
      );
    } finally {
      setSocialLoading(null);
    }
  };

  const handleSaveServer = async () => {
    const saved = await updateServerUrl(urlInput);
    setDraftUrl(null);
    setTestingServer(true);
    const ok = await mobileApi.testConnection(saved);
    setTestingServer(false);
    Alert.alert(
      ok ? 'Kết nối thành công' : 'Chưa kết nối được',
      ok
        ? `Đã kết nối tới Backend: ${saved}`
        : `Không thể kết nối tới ${saved}. Hãy đảm bảo Backend đang chạy và chung mạng Wi-Fi.`
    );
  };

  return (
    <AuthBackground>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top + 24, 36),
            paddingBottom: Math.max(insets.bottom + 24, 36),
          },
        ]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          {/* Web Auth Card (.auth-card) */}
          <Card style={styles.authCard}>
            <View style={styles.brandBox}>
              <TechEduBrand />
              <Text style={[styles.title, { color: theme.ink }]}>Đăng nhập</Text>
              <View style={styles.subRow}>
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  Chưa có tài khoản?
                </Text>
                <Pressable onPress={() => router.replace('/(auth)/register')}>
                  <Text style={styles.linkText}>Đăng ký</Text>
                </Pressable>
              </View>
            </View>

            {/* Google & Facebook Social Login Buttons */}
            <View style={styles.socialRow}>
              <Pressable
                onPress={() => handleSocialLogin('google')}
                disabled={Boolean(socialLoading) || submitting}
                style={({ pressed }) => [
                  styles.socialBtn,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    opacity: pressed || socialLoading === 'google' ? 0.75 : 1,
                  },
                ]}>
                {socialLoading === 'google' ? (
                  <ActivityIndicator size="small" color="#EA4335" />
                ) : (
                  <FontAwesome6 name="google" size={16} color="#EA4335" brand />
                )}
                <Text style={[styles.socialText, { color: theme.ink }]}>Google</Text>
              </Pressable>

              <Pressable
                onPress={() => handleSocialLogin('facebook')}
                disabled={Boolean(socialLoading) || submitting}
                style={({ pressed }) => [
                  styles.socialBtn,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    opacity: pressed || socialLoading === 'facebook' ? 0.75 : 1,
                  },
                ]}>
                {socialLoading === 'facebook' ? (
                  <ActivityIndicator size="small" color="#1877F2" />
                ) : (
                  <FontAwesome6 name="facebook" size={17} color="#1877F2" brand />
                )}
                <Text style={[styles.socialText, { color: theme.ink }]}>Facebook</Text>
              </Pressable>
            </View>

            {/* Divider matching LoginPage.jsx */}
            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              <Text style={[styles.dividerText, { color: theme.textMuted }]}>
                hoặc đăng nhập bằng tài khoản
              </Text>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.text }]}>Email hoặc Tên đăng nhập</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={[
                  styles.input,
                  {
                    color: theme.ink,
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[styles.label, { color: theme.text }]}>Mật khẩu</Text>
                <Pressable onPress={() => router.push('/(auth)/forgot-password')} hitSlop={6}>
                  <Text style={[styles.linkText, { fontSize: 13 }]}>Quên mật khẩu?</Text>
                </Pressable>
              </View>
              <View
                style={[
                  styles.passwordWrap,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  style={[styles.passwordInput, { color: theme.ink }]}
                  onSubmitEditing={handleLogin}
                />
                <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  <FontAwesome6
                    name={showPassword ? 'eye-slash' : 'eye'}
                    size={17}
                    color={theme.textMuted}
                    regular
                  />
                </Pressable>
              </View>
            </View>

            <PrimaryButton
              title={submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
              icon="right-to-bracket"
              loading={submitting}
              disabled={Boolean(socialLoading)}
              onPress={handleLogin}
              style={{ marginTop: 6 }}
            />
          </Card>

          {/* Collapsible Server Config for LAN IP */}
          <Pressable
            onPress={() => setShowServerConfig((v) => !v)}
            style={styles.serverToggle}>
            <FontAwesome6 name="server" size={13} color={theme.textMuted} solid />
            <Text style={[styles.serverHint, { color: theme.textMuted }]}>
              Máy chủ: {serverUrl} · {showServerConfig ? 'Ẩn cài đặt' : 'Đổi IP'}
            </Text>
          </Pressable>

          {showServerConfig ? (
            <Card style={{ marginTop: Spacing.sm, gap: 10 }}>
              <Text style={[styles.label, { color: theme.text }]}>Địa chỉ Backend Spring Boot</Text>
              <TextInput
                value={urlInput}
                onChangeText={setDraftUrl}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={[
                  styles.input,
                  {
                    color: theme.ink,
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PrimaryButton
                  title="Lưu & Kiểm tra"
                  loading={testingServer}
                  onPress={handleSaveServer}
                  style={{ flex: 1, minHeight: 40 }}
                />
                <PrimaryButton
                  title="Mặc định"
                  variant="outline"
                  onPress={async () => {
                    await restoreDefaultServerUrl();
                    setDraftUrl(null);
                  }}
                  style={{ minHeight: 40 }}
                />
              </View>
            </Card>
          ) : null}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  authCard: {
    padding: Spacing.xxl,
    gap: Spacing.md,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: 'Lexend',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 18,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  subtitle: {
    fontFamily: 'Lexend',
    fontSize: 14,
  },
  linkText: {
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '700',
    color: Palette.primary,
  },
  socialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  socialBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  socialText: {
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontFamily: 'Lexend',
    fontSize: 12,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '600',
  },
  input: {
    height: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Lexend',
    fontSize: 15,
  },
  passwordWrap: {
    height: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInput: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 15,
  },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: Spacing.lg,
  },
  serverHint: {
    fontFamily: 'Lexend',
    fontSize: 12,
  },
});
