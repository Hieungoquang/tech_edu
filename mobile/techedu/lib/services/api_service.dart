import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/models.dart';

class ApiService {
  String baseUrl;
  int? userId;
  String? sessionCookie;

  ApiService({String? baseUrl})
      : baseUrl = baseUrl ?? _defaultBaseUrl();

  static String _defaultBaseUrl() {
    if (kIsWeb) return 'http://localhost:8081';
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8081';
    }
    return 'http://localhost:8081';
  }

  Map<String, String> _headers() {
    final h = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (userId != null) h['X-User-Id'] = userId.toString();
    if (sessionCookie != null && sessionCookie!.isNotEmpty) {
      h['Cookie'] = sessionCookie!;
    }
    return h;
  }

  void _captureCookie(http.Response res) {
    final raw = res.headers['set-cookie'];
    if (raw != null && raw.contains('JSESSIONID=')) {
      final first = raw.split(';').first.trim();
      if (first.isNotEmpty) sessionCookie = first;
    }
  }

  Uri _uri(String path) => Uri.parse('${baseUrl.replaceAll(RegExp(r'/+$'), '')}$path');

  Future<Map<String, dynamic>> login(String email, String password) async {
    final res = await http
        .post(
          _uri('/api/mobile/auth/login'),
          headers: _headers(),
          body: jsonEncode({'email': email, 'password': password}),
        )
        .timeout(const Duration(seconds: 12));
    _captureCookie(res);
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> register(String fullName, String email, String password) async {
    final res = await http
        .post(
          _uri('/api/mobile/auth/register'),
          headers: _headers(),
          body: jsonEncode({'fullName': fullName, 'email': email, 'password': password}),
        )
        .timeout(const Duration(seconds: 12));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<void> logout() async {
    try {
      await http.post(_uri('/api/mobile/auth/logout'), headers: _headers()).timeout(const Duration(seconds: 5));
    } catch (_) {}
    userId = null;
    sessionCookie = null;
  }

  Future<Map<String, dynamic>> getDashboard() async {
    final res = await http.get(_uri('/api/mobile/dashboard'), headers: _headers()).timeout(const Duration(seconds: 10));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<List<CourseModel>> getCourses({String? search, String? category}) async {
    final params = <String, String>{};
    if (search != null && search.isNotEmpty) params['search'] = search;
    if (category != null && category.isNotEmpty) params['category'] = category;
    final uri = _uri('/api/mobile/courses').replace(queryParameters: params.isEmpty ? null : params);
    final res = await http.get(uri, headers: _headers()).timeout(const Duration(seconds: 10));
    final list = jsonDecode(utf8.decode(res.bodyBytes)) as List;
    return list.map((e) => CourseModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<Map<String, dynamic>> getCourseDetail(int courseId) async {
    final res = await http.get(_uri('/api/mobile/courses/$courseId'), headers: _headers()).timeout(const Duration(seconds: 10));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<bool> enrollCourse(int courseId) async {
    final res = await http.post(_uri('/api/mobile/courses/$courseId/enroll'), headers: _headers()).timeout(const Duration(seconds: 10));
    return res.statusCode == 200;
  }

  Future<bool> completeLesson(int lessonId) async {
    final res = await http.post(_uri('/api/mobile/lessons/$lessonId/complete'), headers: _headers()).timeout(const Duration(seconds: 10));
    return res.statusCode == 200;
  }

  Future<List<ExamModel>> getExams() async {
    final res = await http.get(_uri('/api/mobile/exams'), headers: _headers()).timeout(const Duration(seconds: 10));
    final list = jsonDecode(utf8.decode(res.bodyBytes)) as List;
    return list.map((e) => ExamModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<Map<String, dynamic>> getExamQuestions(int examId) async {
    final res = await http.get(_uri('/api/mobile/exams/$examId/questions'), headers: _headers()).timeout(const Duration(seconds: 10));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> submitExam(int examId, Map<String, String> answers) async {
    final res = await http
        .post(
          _uri('/api/mobile/exams/$examId/submit'),
          headers: _headers(),
          body: jsonEncode({'answers': answers}),
        )
        .timeout(const Duration(seconds: 15));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<List<ChallengeModel>> getChallenges() async {
    final res = await http.get(_uri('/api/mobile/challenges'), headers: _headers()).timeout(const Duration(seconds: 10));
    final list = jsonDecode(utf8.decode(res.bodyBytes)) as List;
    return list.map((e) => ChallengeModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<Map<String, dynamic>> runChallenge(int id, String language, String sourceCode, {String? customInput}) async {
    final res = await http
        .post(
          _uri('/api/challenges/$id/run'),
          headers: _headers(),
          body: jsonEncode({
            'language': language,
            'sourceCode': sourceCode,
            'customInput': customInput,
          }),
        )
        .timeout(const Duration(seconds: 30));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> submitChallenge(int id, String language, String sourceCode) async {
    final res = await http
        .post(
          _uri('/api/challenges/$id/submit'),
          headers: _headers(),
          body: jsonEncode({
            'language': language,
            'sourceCode': sourceCode,
          }),
        )
        .timeout(const Duration(seconds: 35));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<List<ClassroomModel>> getClassrooms() async {
    final res = await http.get(_uri('/api/mobile/classrooms'), headers: _headers()).timeout(const Duration(seconds: 10));
    final list = jsonDecode(utf8.decode(res.bodyBytes)) as List;
    return list.map((e) => ClassroomModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<List<Map<String, dynamic>>> getLeaderboard() async {
    final res = await http.get(_uri('/api/mobile/leaderboard'), headers: _headers()).timeout(const Duration(seconds: 10));
    final list = jsonDecode(utf8.decode(res.bodyBytes)) as List;
    return list.cast<Map<String, dynamic>>();
  }

  Future<Map<String, dynamic>> globalSearch(String query) async {
    final res = await http
        .get(_uri('/api/search').replace(queryParameters: {'q': query}), headers: _headers())
        .timeout(const Duration(seconds: 10));
    return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  Future<ChatMessageModel> askAi(String question, {int? courseId, int? lessonId}) async {
    final res = await http
        .post(
          _uri('/api/ai/ask'),
          headers: _headers(),
          body: jsonEncode({
            'question': question,
            'courseId': courseId,
            'lessonId': lessonId,
          }),
        )
        .timeout(const Duration(seconds: 45));
    final data = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    final sources = <String>[];
    if (data['sources'] is List) {
      for (final s in (data['sources'] as List)) {
        if (s is Map && s['sourceTitle'] != null) {
          sources.add(s['sourceTitle'].toString());
        } else if (s is Map && s['title'] != null) {
          sources.add(s['title'].toString());
        }
      }
    }
    return ChatMessageModel(
      text: (data['answer'] ?? 'Không có phản hồi từ AI.').toString(),
      isUser: false,
      sources: sources,
    );
  }

  Future<String> explainError({
    required String questionContent,
    required String selectedAnswer,
    required String correctAnswer,
    String? topic,
  }) async {
    final res = await http
        .post(
          _uri('/api/ai/explain-error'),
          headers: _headers(),
          body: jsonEncode({
            'questionContent': questionContent,
            'selectedAnswer': selectedAnswer,
            'correctAnswer': correctAnswer,
            'subjectOrTopic': topic ?? 'Tin học',
          }),
        )
        .timeout(const Duration(seconds: 45));
    final data = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    return (data['explanation'] ?? 'Không thể tải lời giải thích.').toString();
  }
}
