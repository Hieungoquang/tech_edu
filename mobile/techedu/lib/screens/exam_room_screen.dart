import 'dart:async';
import 'package:flutter/material.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';

class ExamRoomScreen extends StatefulWidget {
  final AppState appState;
  final ExamModel exam;

  const ExamRoomScreen({super.key, required this.appState, required this.exam});

  @override
  State<ExamRoomScreen> createState() => _ExamRoomScreenState();
}

class _ExamRoomScreenState extends State<ExamRoomScreen> {
  bool _loading = true;
  bool _submitting = false;
  List<ExamQuestionModel> _questions = [];
  final Map<String, String> _answers = {};
  Map<String, dynamic>? _result;
  int _currentIndex = 0;
  int _secondsLeft = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _loadQuestions();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _loadQuestions() async {
    try {
      final data = await widget.appState.api.getExamQuestions(widget.exam.id);
      final raw = (data['questions'] as List?) ?? [];
      final list = raw.map((e) => ExamQuestionModel.fromJson(e as Map<String, dynamic>)).toList();
      final mins = (data['durationMinutes'] as num?)?.toInt() ?? widget.exam.durationMinutes;
      if (mounted) {
        setState(() {
          _questions = list;
          _secondsLeft = mins * 60;
          _loading = false;
        });
        _startTimer();
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _startTimer() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      if (_secondsLeft <= 1) {
        t.cancel();
        _submit();
      } else {
        setState(() => _secondsLeft--);
      }
    });
  }

  String _fmtTime(int sec) {
    final m = (sec ~/ 60).toString().padLeft(2, '0');
    final s = (sec % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  Future<void> _submit() async {
    if (_submitting || _result != null) return;
    _timer?.cancel();
    setState(() => _submitting = true);
    try {
      final res = await widget.appState.api.submitExam(widget.exam.id, _answers);
      if (mounted) {
        setState(() {
          _result = res;
          _submitting = false;
        });
        widget.appState.refreshDashboard();
      }
    } catch (_) {
      if (mounted) {
        setState(() => _submitting = false);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Lỗi nộp bài. Vui lòng thử lại.'), backgroundColor: AppTheme.danger),
        );
      }
    }
  }

  Future<void> _explainWithAi(Map<String, dynamic> rev) async {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: CircularProgressIndicator()),
    );
    String explanation;
    try {
      explanation = await widget.appState.api.explainError(
        questionContent: (rev['questionText'] ?? '').toString(),
        selectedAnswer: (rev['userChoice'] ?? 'Không chọn').toString(),
        correctAnswer: (rev['correctAnswer'] ?? '').toString(),
        topic: widget.exam.category,
      );
    } catch (_) {
      explanation = 'Không thể tải giải thích từ Clippy AI.';
    }
    if (!mounted) return;
    Navigator.pop(context);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Row(
          children: [
            Image.asset('assets/images/ai-clippy.png', width: 28, height: 28),
            const SizedBox(width: 8),
            const Expanded(child: Text('Clippy AI giải thích')),
          ],
        ),
        content: SingleChildScrollView(child: SelectableText(explanation)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Đóng')),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return Scaffold(
        appBar: AppBar(title: Text(widget.exam.title)),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    if (_result != null) {
      return _buildResultView();
    }

    if (_questions.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: Text(widget.exam.title)),
        body: const Center(child: Text('Đề thi này chưa có câu hỏi nào.')),
      );
    }

    final q = _questions[_currentIndex];
    final selected = _answers['${q.id}'];
    final options = <(String, String)>[
      ('A', q.optionA),
      ('B', q.optionB),
      if (q.optionC != null && q.optionC!.isNotEmpty) ('C', q.optionC!),
      if (q.optionD != null && q.optionD!.isNotEmpty) ('D', q.optionD!),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.exam.title),
        actions: [
          Container(
            margin: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: _secondsLeft < 180
                  ? AppTheme.danger.withValues(alpha: 0.12)
                  : AppTheme.primary.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              _fmtTime(_secondsLeft),
              style: TextStyle(
                fontWeight: FontWeight.w800,
                color: _secondsLeft < 180 ? AppTheme.danger : AppTheme.primary,
              ),
            ),
          ),
          TextButton(
            onPressed: _submitting ? null : _submit,
            child: const Text('Nộp bài', style: TextStyle(fontWeight: FontWeight.w800)),
          ),
        ],
      ),
      body: Column(
        children: [
          // Question Palette
          SizedBox(
            height: 52,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              itemCount: _questions.length,
              separatorBuilder: (_, _) => const SizedBox(width: 6),
              itemBuilder: (_, i) {
                final qId = '${_questions[i].id}';
                final answered = _answers.containsKey(qId);
                final isCurr = i == _currentIndex;
                return InkWell(
                  onTap: () => setState(() => _currentIndex = i),
                  borderRadius: BorderRadius.circular(8),
                  child: Container(
                    width: 36,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: isCurr
                          ? AppTheme.primary
                          : answered
                              ? AppTheme.success.withValues(alpha: 0.18)
                              : Colors.white,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: isCurr ? AppTheme.primary : AppTheme.border,
                      ),
                    ),
                    child: Text(
                      '${i + 1}',
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: isCurr ? Colors.white : AppTheme.ink,
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(20),
              children: [
                Text(
                  'Câu ${_currentIndex + 1} / ${_questions.length}',
                  style: const TextStyle(color: AppTheme.primary, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 8),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Text(
                      q.questionText,
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppTheme.ink, height: 1.5),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                ...options.map((opt) {
                  final (key, text) = opt;
                  final isSel = selected == key;
                  return Card(
                    margin: const EdgeInsets.only(bottom: 10),
                    color: isSel ? const Color(0xFFE0F2FE) : Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                      side: BorderSide(color: isSel ? AppTheme.primary : AppTheme.border, width: isSel ? 1.5 : 1),
                    ),
                    child: ListTile(
                      leading: CircleAvatar(
                        radius: 16,
                        backgroundColor: isSel ? AppTheme.primary : const Color(0xFFF0F7FF),
                        child: Text(
                          key,
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            color: isSel ? Colors.white : AppTheme.ink,
                          ),
                        ),
                      ),
                      title: Text(text, style: const TextStyle(color: AppTheme.ink, fontSize: 14.5)),
                      onTap: () => setState(() => _answers['${q.id}'] = key),
                    ),
                  );
                }),
              ],
            ),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
              child: Row(
                children: [
                  OutlinedButton.icon(
                    onPressed: _currentIndex > 0 ? () => setState(() => _currentIndex--) : null,
                    icon: const Icon(Icons.chevron_left_rounded),
                    label: const Text('Câu trước'),
                  ),
                  const Spacer(),
                  if (_currentIndex < _questions.length - 1)
                    ElevatedButton.icon(
                      onPressed: () => setState(() => _currentIndex++),
                      icon: const Icon(Icons.chevron_right_rounded),
                      label: const Text('Câu tiếp'),
                    )
                  else
                    ElevatedButton.icon(
                      onPressed: _submitting ? null : _submit,
                      icon: const Icon(Icons.check_rounded),
                      label: const Text('Nộp bài thi'),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildResultView() {
    final score = (_result!['score'] as num?)?.toInt() ?? 0;
    final correct = (_result!['correct'] as num?)?.toInt() ?? 0;
    final total = (_result!['total'] as num?)?.toInt() ?? 0;
    final passed = _result!['passed'] == true;
    final reviews = (_result!['reviews'] as List?) ?? [];

    return Scaffold(
      appBar: AppBar(title: const Text('Kết quả bài thi')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(22),
            decoration: BoxDecoration(
              color: (passed ? AppTheme.success : AppTheme.danger).withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: passed ? AppTheme.success : AppTheme.danger),
            ),
            child: Column(
              children: [
                Text(
                  '$score%',
                  style: TextStyle(
                    fontSize: 42,
                    fontWeight: FontWeight.w900,
                    color: passed ? AppTheme.success : AppTheme.danger,
                  ),
                ),
                Text(
                  passed ? 'ĐẠT YÊU CẦU' : 'CHƯA ĐẠT',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    color: passed ? AppTheme.success : AppTheme.danger,
                  ),
                ),
                const SizedBox(height: 6),
                Text('Đúng $correct / $total câu hỏi', style: const TextStyle(color: AppTheme.ink)),
              ],
            ),
          ),
          const SizedBox(height: 20),
          const Text('Chi tiết từng câu', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppTheme.ink)),
          const SizedBox(height: 10),
          ...reviews.asMap().entries.map((entry) {
            final idx = entry.key;
            final rev = entry.value as Map<String, dynamic>;
            final ok = rev['isCorrect'] == true;
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(ok ? Icons.check_circle_rounded : Icons.cancel_rounded,
                            color: ok ? AppTheme.success : AppTheme.danger, size: 20),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Câu ${idx + 1}: ${rev['questionText'] ?? ''}',
                            style: const TextStyle(fontWeight: FontWeight.w700, color: AppTheme.ink),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Bạn chọn: ${rev['userChoice'] == '' ? '(Bỏ trống)' : rev['userChoice']}  •  Đáp án đúng: ${rev['correctAnswer']}',
                      style: const TextStyle(fontSize: 13, color: AppTheme.muted),
                    ),
                    if (!ok)
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton.icon(
                          onPressed: () => _explainWithAi(rev),
                          icon: const Icon(Icons.auto_awesome_rounded, size: 16),
                          label: const Text('Giải thích với Clippy AI'),
                        ),
                      ),
                  ],
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}
