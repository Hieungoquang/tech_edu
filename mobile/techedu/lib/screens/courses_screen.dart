import 'package:flutter/material.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import 'clippy_ai_sheet.dart';

class CoursesScreen extends StatefulWidget {
  final AppState appState;
  const CoursesScreen({super.key, required this.appState});

  @override
  State<CoursesScreen> createState() => _CoursesScreenState();
}

class _CoursesScreenState extends State<CoursesScreen> {
  List<CourseModel> _courses = [];
  bool _loading = true;
  String _search = '';
  String _category = 'all';

  final _categories = const [
    ('all', 'Tất cả'),
    ('Lập trình', 'Lập trình'),
    ('Tin học', 'Tin học VP'),
    ('Web', 'Web'),
    ('CSDL', 'CSDL'),
  ];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await widget.appState.api.getCourses(
        search: _search.isEmpty ? null : _search,
        category: _category == 'all' ? null : _category,
      );
      if (mounted) setState(() => _courses = list);
    } catch (_) {
      // Ignore transient network errors
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _enroll(CourseModel c) async {
    final ok = await widget.appState.api.enrollCourse(c.id);
    if (!mounted) return;
    if (ok) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Đã đăng ký khóa "${c.title}"!'), backgroundColor: AppTheme.success),
      );
      await _load();
      widget.appState.refreshDashboard();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
          child: TextField(
            onChanged: (v) {
              _search = v.trim();
              _load();
            },
            decoration: const InputDecoration(
              hintText: 'Tìm khóa học theo tên...',
              prefixIcon: Icon(Icons.search_rounded),
              contentPadding: EdgeInsets.symmetric(vertical: 12),
            ),
          ),
        ),
        SizedBox(
          height: 44,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: _categories.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, i) {
              final (val, label) = _categories[i];
              final selected = _category == val;
              return ChoiceChip(
                label: Text(label),
                selected: selected,
                onSelected: (_) {
                  setState(() => _category = val);
                  _load();
                },
              );
            },
          ),
        ),
        const SizedBox(height: 8),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _courses.isEmpty
                    ? const Center(
                        child: Text('Không tìm thấy khóa học nào.', style: TextStyle(color: AppTheme.muted)),
                      )
                    : LayoutBuilder(
                        builder: (context, constraints) {
                          final cols = constraints.maxWidth >= 1024
                              ? 3
                              : constraints.maxWidth >= 680
                                  ? 2
                                  : 1;
                          if (cols == 1) {
                            return ListView.separated(
                              padding: const EdgeInsets.all(16),
                              itemCount: _courses.length,
                              separatorBuilder: (_, _) => const SizedBox(height: 12),
                              itemBuilder: (_, i) => _CourseCard(
                                course: _courses[i],
                                onEnroll: () => _enroll(_courses[i]),
                                onOpen: () => _openDetail(_courses[i]),
                              ),
                            );
                          }
                          return GridView.builder(
                            padding: const EdgeInsets.all(16),
                            gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: cols,
                              crossAxisSpacing: 14,
                              mainAxisSpacing: 14,
                              childAspectRatio: 1.45,
                            ),
                            itemCount: _courses.length,
                            itemBuilder: (_, i) => _CourseCard(
                              course: _courses[i],
                              onEnroll: () => _enroll(_courses[i]),
                              onOpen: () => _openDetail(_courses[i]),
                            ),
                          );
                        },
                      ),
          ),
        ),
      ],
    );
  }

  Future<void> _openDetail(CourseModel c) async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => CourseDetailScreen(appState: widget.appState, courseId: c.id, title: c.title),
      ),
    );
    _load();
  }
}

class _CourseCard extends StatelessWidget {
  final CourseModel course;
  final VoidCallback onEnroll;
  final VoidCallback onOpen;

  const _CourseCard({
    required this.course,
    required this.onEnroll,
    required this.onOpen,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppTheme.primary.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      course.category,
                      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppTheme.primary),
                    ),
                  ),
                  const Spacer(),
                  Text(
                    '${course.totalLessons} bài',
                    style: const TextStyle(fontSize: 12, color: AppTheme.muted, fontWeight: FontWeight.w600),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                course.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppTheme.ink),
              ),
              const SizedBox(height: 6),
              Text(
                course.description,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 13, color: AppTheme.muted),
              ),
              const SizedBox(height: 12),
              if (course.enrolled) ...[
                Row(
                  children: [
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(6),
                        child: LinearProgressIndicator(
                          value: course.progressPct / 100.0,
                          minHeight: 7,
                          backgroundColor: const Color(0xFFE0F2FE),
                          color: AppTheme.success,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Text(
                      '${course.progressPct}%',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppTheme.success),
                    ),
                  ],
                ),
              ] else
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      course.instructor,
                      style: const TextStyle(fontSize: 12, color: AppTheme.muted),
                    ),
                    TextButton(
                      onPressed: onEnroll,
                      child: const Text('Đăng ký ngay'),
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class CourseDetailScreen extends StatefulWidget {
  final AppState appState;
  final int courseId;
  final String title;

  const CourseDetailScreen({
    super.key,
    required this.appState,
    required this.courseId,
    required this.title,
  });

  @override
  State<CourseDetailScreen> createState() => _CourseDetailScreenState();
}

class _CourseDetailScreenState extends State<CourseDetailScreen> {
  bool _loading = true;
  bool _enrolled = false;
  String _description = '';
  List<LessonModel> _lessons = [];
  LessonModel? _selected;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final data = await widget.appState.api.getCourseDetail(widget.courseId);
      final rawLessons = (data['lessons'] as List?) ?? [];
      final parsed = rawLessons.map((e) => LessonModel.fromJson(e as Map<String, dynamic>)).toList();
      if (mounted) {
        setState(() {
          _enrolled = data['enrolled'] == true;
          _description = (data['description'] ?? '').toString();
          _lessons = parsed;
          if (_selected == null && parsed.isNotEmpty) {
            _selected = parsed.first;
          } else if (_selected != null) {
            _selected = parsed.where((l) => l.id == _selected!.id).firstOrNull ?? (parsed.isNotEmpty ? parsed.first : null);
          }
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  String _stripHtml(String raw) {
    return raw
        .replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'</p>|</div>|</li>|</h[1-6]>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'<[^>]*>'), '')
        .replaceAll('&nbsp;', ' ')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&amp;', '&')
        .replaceAll(RegExp(r'\n{3,}'), '\n\n')
        .trim();
  }

  Future<void> _markComplete(LessonModel lesson) async {
    final ok = await widget.appState.api.completeLesson(lesson.id);
    if (!mounted) return;
    if (ok) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã hoàn thành bài học (+XP)!'), backgroundColor: AppTheme.success),
      );
      await _load();
      widget.appState.refreshDashboard();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title),
        actions: [
          if (!_enrolled && !_loading)
            TextButton(
              onPressed: () async {
                await widget.appState.api.enrollCourse(widget.courseId);
                _load();
              },
              child: const Text('Đăng ký'),
            ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : LayoutBuilder(
              builder: (context, constraints) {
                final isWide = constraints.maxWidth >= 820;
                final listWidget = ListView.builder(
                  padding: const EdgeInsets.all(14),
                  itemCount: _lessons.length + 1,
                  itemBuilder: (_, i) {
                    if (i == 0) {
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Text(_description, style: const TextStyle(color: AppTheme.muted, fontSize: 13.5)),
                      );
                    }
                    final l = _lessons[i - 1];
                    final active = _selected?.id == l.id;
                    return Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      color: active ? const Color(0xFFE0F2FE) : Colors.white,
                      child: ListTile(
                        leading: Icon(
                          l.completed ? Icons.check_circle_rounded : Icons.play_circle_outline_rounded,
                          color: l.completed ? AppTheme.success : AppTheme.primary,
                        ),
                        title: Text(
                          l.title,
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: AppTheme.ink),
                        ),
                        onTap: () {
                          setState(() => _selected = l);
                          if (!isWide) _openLessonReader(l);
                        },
                      ),
                    );
                  },
                );

                if (!isWide) return listWidget;

                return Row(
                  children: [
                    SizedBox(width: 340, child: listWidget),
                    const VerticalDivider(width: 1),
                    Expanded(
                      child: _selected == null
                          ? const Center(child: Text('Chọn một bài học để xem nội dung.'))
                          : _LessonContentPane(
                              lesson: _selected!,
                              plainText: _stripHtml(_selected!.content),
                              onComplete: () => _markComplete(_selected!),
                              onAskAi: () => ClippyAiSheet.open(
                                context,
                                widget.appState,
                                courseId: widget.courseId,
                                lessonId: _selected!.id,
                                initialPrompt: 'Tóm tắt trọng tâm bài học "${_selected!.title}" giúp mình.',
                              ),
                            ),
                    ),
                  ],
                );
              },
            ),
    );
  }

  void _openLessonReader(LessonModel lesson) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => Scaffold(
          appBar: AppBar(title: Text(lesson.title)),
          body: _LessonContentPane(
            lesson: lesson,
            plainText: _stripHtml(lesson.content),
            onComplete: () async {
              await _markComplete(lesson);
              if (mounted) Navigator.pop(context);
            },
            onAskAi: () => ClippyAiSheet.open(
              context,
              widget.appState,
              courseId: widget.courseId,
              lessonId: lesson.id,
              initialPrompt: 'Giải thích dễ hiểu nội dung bài "${lesson.title}" giúp mình.',
            ),
          ),
        ),
      ),
    );
  }
}

class _LessonContentPane extends StatelessWidget {
  final LessonModel lesson;
  final String plainText;
  final VoidCallback onComplete;
  final VoidCallback onAskAi;

  const _LessonContentPane({
    required this.lesson,
    required this.plainText,
    required this.onComplete,
    required this.onAskAi,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Text(
          lesson.title,
          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppTheme.ink),
        ),
        if (lesson.description.isNotEmpty) ...[
          const SizedBox(height: 6),
          Text(lesson.description, style: const TextStyle(color: AppTheme.muted, fontSize: 14)),
        ],
        if (lesson.videoUrl.isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFF0F7FF),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppTheme.border),
            ),
            child: Row(
              children: [
                const Icon(Icons.ondemand_video_rounded, color: AppTheme.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: SelectableText(
                    lesson.videoUrl,
                    style: const TextStyle(color: AppTheme.primary, fontSize: 13),
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: SelectableText(
              plainText.isEmpty ? 'Bài học chưa có nội dung văn bản.' : plainText,
              style: const TextStyle(fontSize: 15, height: 1.65, color: AppTheme.ink),
            ),
          ),
        ),
        const SizedBox(height: 18),
        Wrap(
          spacing: 12,
          runSpacing: 10,
          children: [
            ElevatedButton.icon(
              onPressed: lesson.completed ? null : onComplete,
              icon: Icon(lesson.completed ? Icons.check_circle_rounded : Icons.done_all_rounded),
              label: Text(lesson.completed ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành'),
            ),
            OutlinedButton.icon(
              onPressed: onAskAi,
              icon: const Icon(Icons.auto_awesome_rounded),
              label: const Text('Hỏi Clippy về bài này'),
            ),
          ],
        ),
      ],
    );
  }
}
