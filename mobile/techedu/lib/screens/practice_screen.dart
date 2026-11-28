import 'package:flutter/material.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import 'coding_screen.dart';
import 'exam_room_screen.dart';

class PracticeScreen extends StatefulWidget {
  final AppState appState;
  const PracticeScreen({super.key, required this.appState});

  @override
  State<PracticeScreen> createState() => _PracticeScreenState();
}

class _PracticeScreenState extends State<PracticeScreen> {
  List<ExamModel> _exams = [];
  List<ChallengeModel> _challenges = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        widget.appState.api.getExams(),
        widget.appState.api.getChallenges(),
      ]);
      if (mounted) {
        setState(() {
          _exams = results[0] as List<ExamModel>;
          _challenges = results[1] as List<ChallengeModel>;
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  Color _diffColor(String diff) {
    switch (diff.toUpperCase()) {
      case 'HARD':
        return AppTheme.danger;
      case 'MEDIUM':
        return AppTheme.warning;
      default:
        return AppTheme.success;
    }
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Column(
        children: [
          const Material(
            color: Colors.white,
            child: TabBar(
              tabs: [
                Tab(icon: Icon(Icons.quiz_rounded), text: 'Đề thi thử'),
                Tab(icon: Icon(Icons.code_rounded), text: 'Luyện tập Code'),
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : TabBarView(
                    children: [
                      RefreshIndicator(
                        onRefresh: _load,
                        child: _exams.isEmpty
                            ? const Center(child: Text('Chưa có đề thi thử nào.', style: TextStyle(color: AppTheme.muted)))
                            : ListView.separated(
                                padding: const EdgeInsets.all(16),
                                itemCount: _exams.length,
                                separatorBuilder: (_, _) => const SizedBox(height: 10),
                                itemBuilder: (_, i) {
                                  final e = _exams[i];
                                  return Card(
                                    child: ListTile(
                                      contentPadding: const EdgeInsets.all(14),
                                      leading: CircleAvatar(
                                        backgroundColor: AppTheme.primary.withValues(alpha: 0.12),
                                        child: const Icon(Icons.assignment_rounded, color: AppTheme.primary),
                                      ),
                                      title: Text(e.title, style: const TextStyle(fontWeight: FontWeight.w800, color: AppTheme.ink)),
                                      subtitle: Padding(
                                        padding: const EdgeInsets.only(top: 4),
                                        child: Text(
                                          '${e.category} • ${e.totalQuestions} câu • ${e.durationMinutes} phút • Đạt ≥ ${e.passMark}%',
                                          style: const TextStyle(fontSize: 12.5, color: AppTheme.muted),
                                        ),
                                      ),
                                      trailing: ElevatedButton(
                                        onPressed: () => Navigator.push(
                                          context,
                                          MaterialPageRoute(
                                            builder: (_) => ExamRoomScreen(appState: widget.appState, exam: e),
                                          ),
                                        ),
                                        child: const Text('Thi ngay'),
                                      ),
                                    ),
                                  );
                                },
                              ),
                      ),
                      RefreshIndicator(
                        onRefresh: _load,
                        child: _challenges.isEmpty
                            ? const Center(child: Text('Chưa có bài tập lập trình nào.', style: TextStyle(color: AppTheme.muted)))
                            : ListView.separated(
                                padding: const EdgeInsets.all(16),
                                itemCount: _challenges.length,
                                separatorBuilder: (_, _) => const SizedBox(height: 10),
                                itemBuilder: (_, i) {
                                  final c = _challenges[i];
                                  final dc = _diffColor(c.difficulty);
                                  return Card(
                                    child: ListTile(
                                      contentPadding: const EdgeInsets.all(14),
                                      leading: Icon(
                                        c.solved ? Icons.check_circle_rounded : Icons.terminal_rounded,
                                        color: c.solved ? AppTheme.success : AppTheme.primary,
                                        size: 28,
                                      ),
                                      title: Text(c.title, style: const TextStyle(fontWeight: FontWeight.w800, color: AppTheme.ink)),
                                      subtitle: Padding(
                                        padding: const EdgeInsets.only(top: 4),
                                        child: Row(
                                          children: [
                                            Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                              decoration: BoxDecoration(
                                                color: dc.withValues(alpha: 0.12),
                                                borderRadius: BorderRadius.circular(999),
                                              ),
                                              child: Text(c.difficulty, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: dc)),
                                            ),
                                            const SizedBox(width: 8),
                                            Text('+${c.points} điểm • ${c.allowedLanguages.join(', ')}',
                                                style: const TextStyle(fontSize: 12, color: AppTheme.muted)),
                                          ],
                                        ),
                                      ),
                                      trailing: const Icon(Icons.chevron_right_rounded),
                                      onTap: () async {
                                        await Navigator.push(
                                          context,
                                          MaterialPageRoute(
                                            builder: (_) => CodingScreen(appState: widget.appState, challenge: c),
                                          ),
                                        );
                                        _load();
                                      },
                                    ),
                                  );
                                },
                              ),
                      ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}
