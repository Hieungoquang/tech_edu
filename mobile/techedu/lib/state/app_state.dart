import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';
import '../services/api_service.dart';

class AppState extends ChangeNotifier {
  static const _kUserKey = 'techedu_user';
  static const _kCookieKey = 'techedu_cookie';
  static const _kBaseUrlKey = 'techedu_base_url';

  final ApiService api = ApiService();
  UserProfile? user;
  Map<String, dynamic> dashboard = {};
  bool initialized = false;
  bool loadingDashboard = false;

  bool get isLoggedIn => user != null;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final savedUrl = prefs.getString(_kBaseUrlKey);
    if (savedUrl != null && savedUrl.trim().isNotEmpty) {
      api.baseUrl = savedUrl.trim();
    }
    final savedCookie = prefs.getString(_kCookieKey);
    if (savedCookie != null && savedCookie.isNotEmpty) {
      api.sessionCookie = savedCookie;
    }
    final savedUser = prefs.getString(_kUserKey);
    if (savedUser != null && savedUser.isNotEmpty) {
      try {
        final decoded = jsonDecode(savedUser) as Map<String, dynamic>;
        user = UserProfile.fromJson(decoded);
        api.userId = user!.id;
      } catch (_) {
        await prefs.remove(_kUserKey);
      }
    }
    initialized = true;
    notifyListeners();
    if (isLoggedIn) {
      await refreshDashboard();
    }
  }

  Future<void> setBaseUrl(String newUrl) async {
    final cleaned = newUrl.trim().replaceAll(RegExp(r'/+$'), '');
    if (cleaned.isEmpty) return;
    api.baseUrl = cleaned;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kBaseUrlKey, cleaned);
    notifyListeners();
  }

  Future<String?> login(String email, String password) async {
    try {
      final res = await api.login(email, password);
      if (res['success'] == true && res['user'] is Map<String, dynamic>) {
        user = UserProfile.fromJson(res['user'] as Map<String, dynamic>);
        api.userId = user!.id;
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString(_kUserKey, jsonEncode(user!.toJson()));
        if (api.sessionCookie != null) {
          await prefs.setString(_kCookieKey, api.sessionCookie!);
        }
        notifyListeners();
        await refreshDashboard();
        return null;
      }
      return (res['message'] ?? 'Đăng nhập thất bại.').toString();
    } catch (e) {
      return 'Không kết nối được máy chủ (${api.baseUrl}). Kiểm tra Backend đang chạy và địa chỉ IP.';
    }
  }

  Future<String?> register(String fullName, String email, String password) async {
    try {
      final res = await api.register(fullName, email, password);
      if (res['success'] == true) {
        return null;
      }
      return (res['message'] ?? 'Đăng ký thất bại.').toString();
    } catch (e) {
      return 'Không kết nối được máy chủ (${api.baseUrl}).';
    }
  }

  Future<void> refreshDashboard() async {
    loadingDashboard = true;
    notifyListeners();
    try {
      dashboard = await api.getDashboard();
    } catch (_) {
      // Keep existing dashboard data on transient network error
    } finally {
      loadingDashboard = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    await api.logout();
    user = null;
    dashboard = {};
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kUserKey);
    await prefs.remove(_kCookieKey);
    notifyListeners();
  }
}
