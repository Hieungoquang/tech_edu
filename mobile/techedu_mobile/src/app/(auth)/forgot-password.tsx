import { FontAwesome6 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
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
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [step, setStep] = useState<'email' | 'verify'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (!email.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập địa chỉ email.');
      return;
    }
    setLoading(true);
    try {
      const res = await mobileApi.forgotPasswordSendOtp(email.trim());
      if (res.success) {
        Alert.alert('Đã gửi OTP', res.message || 'Mã OTP đã được gửi đến email của bạn.');
        setCooldown(res.cooldownSeconds || 180);
        setStep('verify');
      } else {
        if (res.cooldownSeconds) setCooldown(res.cooldownSeconds);
        Alert.alert('Thông báo', res.error || 'Vui lòng chờ trước khi gửi lại.');
        setStep('verify');
      }
    } catch (e: unknown) {
      Alert.alert('Không thể gửi OTP', e instanceof Error ? e.message : 'Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim() || !newPassword || !confirmPassword) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập mã OTP và mật khẩu mới.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Mật khẩu yếu', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Không khớp', 'Mật khẩu xác nhận chưa khớp.');
      return;
    }
    setLoading(true);
    try {
      const res = await mobileApi.forgotPasswordVerify(
        email.trim(),
        otp.trim(),
        newPassword,
        confirmPassword
      );
      Alert.alert('Thành công', res.message || 'Đặt lại mật khẩu thành công!');
      router.replace('/(auth)/login');
    } catch (e: unknown) {
      Alert.alert('Xác thực thất bại', e instanceof Error ? e.message : 'Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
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
            <Card style={styles.authCard}>
              <View style={styles.brandBox}>
                <TechEduBrand />
                <Text style={[styles.title, { color: theme.ink }]}>Quên mật khẩu</Text>
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  {step === 'email'
                    ? 'Nhập email tài khoản để nhận mã xác thực OTP'
                    : `Nhập mã OTP đã gửi tới ${email}`}
                </Text>
              </View>

              {step === 'email' ? (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.text }]}>Email tài khoản</Text>
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      onSubmitEditing={handleSendOtp}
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

                  <PrimaryButton
                    title={loading ? 'Đang gửi mã...' : 'Gửi mã OTP'}
                    icon="paper-plane"
                    loading={loading}
                    onPress={handleSendOtp}
                    style={{ marginTop: 4 }}
                  />
                </>
              ) : (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.text }]}>Mã OTP</Text>
                    <TextInput
                      value={otp}
                      onChangeText={setOtp}
                      keyboardType="number-pad"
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
                    <Text style={[styles.label, { color: theme.text }]}>
                      Mật khẩu mới (tối thiểu 6 ký tự)
                    </Text>
                    <View
                      style={[
                        styles.passwordWrap,
                        { backgroundColor: theme.background, borderColor: theme.border },
                      ]}>
                      <TextInput
                        value={newPassword}
                        onChangeText={setNewPassword}
                        secureTextEntry={!showNewPwd}
                        style={[styles.passwordInput, { color: theme.ink }]}
                      />
                      <Pressable onPress={() => setShowNewPwd((v) => !v)} hitSlop={8}>
                        <FontAwesome6
                          name={showNewPwd ? 'eye-slash' : 'eye'}
                          size={16}
                          color={theme.textMuted}
                          regular
                        />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.text }]}>Xác nhận mật khẩu mới</Text>
                    <View
                      style={[
                        styles.passwordWrap,
                        { backgroundColor: theme.background, borderColor: theme.border },
                      ]}>
                      <TextInput
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry={!showConfirmPwd}
                        style={[styles.passwordInput, { color: theme.ink }]}
                      />
                      <Pressable onPress={() => setShowConfirmPwd((v) => !v)} hitSlop={8}>
                        <FontAwesome6
                          name={showConfirmPwd ? 'eye-slash' : 'eye'}
                          size={16}
                          color={theme.textMuted}
                          regular
                        />
                      </Pressable>
                    </View>
                  </View>

                  <PrimaryButton
                    title={loading ? 'Đang xác thực...' : 'Đặt lại mật khẩu'}
                    icon="circle-check"
                    loading={loading}
                    onPress={handleVerifyOtp}
                    style={{ marginTop: 4 }}
                  />

                  <Pressable
                    disabled={cooldown > 0 || loading}
                    onPress={handleSendOtp}
                    style={{ alignSelf: 'center', marginTop: 4 }}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '600',
                        color: cooldown > 0 ? theme.textMuted : Palette.primary,
                      }}>
                      {cooldown > 0 ? `Gửi lại mã sau ${cooldown}s` : 'Gửi lại mã OTP'}
                    </Text>
                  </Pressable>
                </>
              )}

              <Pressable
                onPress={() => router.replace('/(auth)/login')}
                style={styles.backRow}>
                <FontAwesome6 name="arrow-left" size={12} color={Palette.primary} solid />
                <Text style={styles.linkText}>Quay lại đăng nhập</Text>
              </Pressable>
            </Card>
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
  subtitle: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: 6,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Lexend',
    fontSize: 15,
  },
  passwordWrap: {
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 15,
    height: '100%',
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  linkText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '700',
    color: Palette.primary,
  },
});
