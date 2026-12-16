import { FontAwesome6 } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Palette, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { MobileUser } from '@/types/api';

interface EditProfileModalProps {
  visible: boolean;
  user: MobileUser | null;
  serverUrl: string;
  onClose: () => void;
  onSaved: (updatedUser: MobileUser) => Promise<void>;
}

export function getRoleLabel(role?: string): string {
  switch ((role || 'STUDENT').toUpperCase()) {
    case 'ADMIN':
      return 'Quản trị viên';
    case 'INSTRUCTOR':
    case 'TEACHER':
      return 'Giảng viên';
    default:
      return 'Học viên';
  }
}

export function resolveAvatarUri(avatarUrl?: string | null, serverUrl?: string): string | null {
  const raw = (avatarUrl || '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/') && serverUrl) {
    return `${serverUrl.replace(/\/+$/, '')}${raw}`;
  }
  return null;
}

export function EditProfileModal({
  visible,
  user,
  serverUrl,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const theme = useTheme();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !user) return;
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
    setAvatarUrl(user.avatarUrl || '');
    setError(null);
  }, [visible, user]);

  if (!user) return null;

  const previewUri = resolveAvatarUri(avatarUrl, serverUrl);

  const handleSave = async () => {
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanAvatar = avatarUrl.trim();

    if (!cleanName || cleanName.length < 2) {
      setError('Vui lòng nhập họ và tên hợp lệ (tối thiểu 2 ký tự).');
      return;
    }
    if (cleanPhone && !/^[0-9+\-\s]{8,20}$/.test(cleanPhone)) {
      setError('Số điện thoại không hợp lệ.');
      return;
    }
    if (cleanAvatar && !/^https?:\/\//i.test(cleanAvatar) && !cleanAvatar.startsWith('/')) {
      setError('Đường dẫn ảnh đại diện phải bắt đầu bằng https:// hoặc /uploads/...');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await mobileApi.updateMobileProfile({
        fullName: cleanName,
        phone: cleanPhone,
        avatarUrl: cleanAvatar || undefined,
      });
      if (res?.success && res.user) {
        await onSaved(res.user);
        Alert.alert('Thành công', res.message || 'Đã cập nhật hồ sơ cá nhân.');
        onClose();
      } else {
        setError(res?.message || 'Không thể cập nhật hồ sơ.');
      }
    } catch (e: any) {
      setError(e?.message || 'Lỗi kết nối khi cập nhật hồ sơ.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>Chỉnh sửa hồ sơ cá nhân</Text>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
            >
              <FontAwesome6 name="xmark" size={16} color={theme.text} solid />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* Avatar Preview */}
            <View style={styles.avatarRow}>
              {previewUri ? (
                <Image source={{ uri: previewUri }} style={styles.avatarImg} contentFit="cover" />
              ) : (
                <View style={[styles.avatarFallback, { backgroundColor: Palette.primary }]}>
                  <Text style={styles.avatarFallbackText}>
                    {(fullName || user.fullName || 'H').charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}>Ảnh đại diện</Text>
                <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2, lineHeight: 17 }}>
                  Nhập liên kết ảnh đại diện (HTTPS) hoặc đường dẫn nội bộ hệ thống. Tải ảnh trực tiếp từ thư viện thiết bị cần gói native image-picker.
                </Text>
              </View>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <FontAwesome6 name="circle-exclamation" size={14} color="#DC2626" solid />
                <Text style={{ flex: 1, fontSize: 13, color: '#991B1B' }}>{error}</Text>
              </View>
            ) : null}

            <Text style={[styles.label, { color: theme.textSecondary }]}>HỌ VÀ TÊN *</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Nhập họ và tên của bạn"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>SỐ ĐIỆN THOẠI</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="VD: 0912345678"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>URL ẢNH ĐẠI DIỆN</Text>
            <TextInput
              value={avatarUrl}
              onChangeText={setAvatarUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://..."
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>EMAIL ĐĂNG NHẬP (Cần xác thực khi thay đổi)</Text>
            <View style={[styles.readOnlyBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <Text style={{ fontSize: 14, color: theme.textMuted }}>{user.email}</Text>
            </View>

            <Text style={[styles.label, { color: theme.textSecondary }]}>VAI TRÒ TÀI KHOẢN (Chỉ xem)</Text>
            <View style={[styles.readOnlyBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: Palette.primary }}>
                {getRoleLabel(user.role)}
              </Text>
            </View>

            <View style={styles.actions}>
              <Pressable
                onPress={onClose}
                style={[styles.cancelBtn, { borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}
              >
                <Text style={{ fontWeight: '700', color: theme.text }}>Hủy</Text>
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={saving}
                style={[styles.saveBtn, saving && { opacity: 0.7 }]}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ fontWeight: '800', color: '#FFFFFF' }}>Lưu thay đổi</Text>
                )}
              </Pressable>
            </View>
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
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontFamily: 'Lexend', fontSize: 17, fontWeight: '800' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 18 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  avatarImg: { width: 64, height: 64, borderRadius: 32 },
  avatarFallback: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: { color: '#FFFFFF', fontFamily: 'Lexend', fontSize: 24, fontWeight: '900' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    marginBottom: 12,
  },
  label: { fontFamily: 'Lexend', fontSize: 11, fontWeight: '800', letterSpacing: 0.5, marginBottom: 6, marginTop: 8 },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Lexend',
    fontSize: 14,
    marginBottom: 4,
  },
  readOnlyBox: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    justifyContent: 'center',
    marginBottom: 4,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
