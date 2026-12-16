import { useRouter } from 'expo-router';
import React, { useState } from 'react';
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

import { AuthBackground } from '@/components/ui/auth-background';
import { Card, PrimaryButton } from '@/components/ui/common';
import { TechEduBrand } from '@/components/ui/web-components';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';

export default function RegisterScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đầy đủ họ tên và email.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Mật khẩu quá ngắn', 'Mật khẩu phải có tối thiểu 6 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Mật khẩu không khớp', 'Mật khẩu xác nhận không trùng khớp.');
      return;
    }
    setSubmitting(true);
    try {
      await register(fullName.trim(), email.trim().toLowerCase(), password);
      Alert.alert('Đăng ký thành công!', 'Chào mừng bạn đến với TechEdu.');
      router.replace('/');
    } catch (e: unknown) {
      Alert.alert('Đăng ký thất bại', e instanceof Error ? e.message : 'Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthBackground>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          <View style={styles.brandBox}>
            <TechEduBrand />
            <Text style={[styles.title, { color: theme.ink, marginTop: 16 }]}>
              Tạo tài khoản mới
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Bắt đầu hành trình học tập CNTT cùng TechEdu
            </Text>
          </View>

          <Card style={{ gap: Spacing.md, padding: Spacing.xl }}>
            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.text }]}>Họ và tên</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.text }]}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.text }]}>Mật khẩu (tối thiểu 6 ký tự)</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.text }]}>Xác nhận mật khẩu</Text>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}
              />
            </View>

            <PrimaryButton
              title="Đăng ký tài khoản"
              icon="circle-check"
              loading={submitting}
              onPress={handleRegister}
              style={{ marginTop: 4 }}
            />

            <View style={styles.footerRow}>
              <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
                Đã có tài khoản?
              </Text>
              <Pressable onPress={() => router.replace('/(auth)/login')}>
                <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 14 }}>
                  Đăng nhập
                </Text>
              </Pressable>
            </View>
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
    padding: Spacing.xl,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontFamily: 'Lexend',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'Lexend',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Lexend',
    fontSize: 15,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
});
