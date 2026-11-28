import 'package:flutter/material.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import 'classrooms_screen.dart';
import 'clippy_ai_sheet.dart';
import 'courses_screen.dart';
import 'home_screen.dart';
import 'practice_screen.dart';
import 'profile_screen.dart';

class ShellScreen extends StatefulWidget {
  final AppState appState;
  const ShellScreen({super.key, required this.appState});

  @override
  State<ShellScreen> createState() => _ShellScreenState();
}

class _ShellScreenState extends State<ShellScreen> {
  int _tab = 0;

  static const _titles = [
    'TechEdu',
    'Khóa học',
    'Luyện tập & Thi thử',
    'Lớp học trực tuyến',
    'Hồ sơ & Xếp hạng',
  ];

  void _openGlobalSearch() {
    showDialog(
      context: context,
      builder: (_) => _GlobalSearchDialog(
        appState: widget.appState,
        onGoTab: (tab) {
          Navigator.pop(context);
          setState(() => _tab = tab);
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      HomeScreen(appState: widget.appState, onNavigateTab: (i) => setState(() => _tab = i)),
      CoursesScreen(appState: widget.appState),
      PracticeScreen(appState: widget.appState),
      ClassroomsScreen(appState: widget.appState),
      ProfileScreen(appState: widget.appState),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final isTablet = constraints.maxWidth >= 768;

        return Scaffold(
          appBar: AppBar(
            title: Row(
              children: [
                if (!isTablet) ...[
                  Container(
                    width: 30,
                    height: 30,
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(colors: [AppTheme.primaryLight, AppTheme.primary]),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Icon(Icons.school_rounded, color: Colors.white, size: 18),
                  ),
                  const SizedBox(width: 10),
                ],
                Text(_titles[_tab]),
              ],
            ),
            actions: [
              IconButton(
                tooltip: 'Tìm kiếm toàn hệ thống',
                icon: const Icon(Icons.search_rounded),
                onPressed: _openGlobalSearch,
              ),
              const SizedBox(width: 4),
            ],
          ),
          body: isTablet
              ? Row(
                  children: [
                    NavigationRail(
                      selectedIndex: _tab,
                      onDestinationSelected: (i) => setState(() => _tab = i),
                      labelType: NavigationRailLabelType.all,
                      backgroundColor: Colors.white,
                      leading: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        child: Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            gradient: const LinearGradient(colors: [AppTheme.primaryLight, AppTheme.primary]),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.school_rounded, color: Colors.white, size: 22),
                        ),
                      ),
                      destinations: const [
                        NavigationRailDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded), label: Text('Trang chủ')),
                        NavigationRailDestination(icon: Icon(Icons.menu_book_outlined), selectedIcon: Icon(Icons.menu_book_rounded), label: Text('Khóa học')),
                        NavigationRailDestination(icon: Icon(Icons.code_rounded), selectedIcon: Icon(Icons.code_rounded), label: Text('Luyện tập')),
                        NavigationRailDestination(icon: Icon(Icons.video_camera_front_outlined), selectedIcon: Icon(Icons.video_camera_front_rounded), label: Text('Lớp học')),
                        NavigationRailDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person_rounded), label: Text('Hồ sơ')),
                      ],
                    ),
                    const VerticalDivider(width: 1),
                    Expanded(child: IndexedStack(index: _tab, children: pages)),
                  ],
                )
              : IndexedStack(index: _tab, children: pages),
          bottomNavigationBar: isTablet
              ? null
              : NavigationBar(
                  selectedIndex: _tab,
                  onDestinationSelected: (i) => setState(() => _tab = i),
                  destinations: const [
                    NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded), label: 'Trang chủ'),
                    NavigationDestination(icon: Icon(Icons.menu_book_outlined), selectedIcon: Icon(Icons.menu_book_rounded), label: 'Khóa học'),
                    NavigationDestination(icon: Icon(Icons.code_rounded), selectedIcon: Icon(Icons.code_rounded), label: 'Luyện tập'),
                    NavigationDestination(icon: Icon(Icons.video_camera_front_outlined), selectedIcon: Icon(Icons.video_camera_front_rounded), label: 'Lớp học'),
                    NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person_rounded), label: 'Hồ sơ'),
                  ],
                ),
          floatingActionButton: Tooltip(
            message: 'Trợ giảng AI Clippy',
            child: GestureDetector(
              onTap: () => ClippyAiSheet.open(context, widget.appState),
              child: Container(
                width: 60,
                height: 60,
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                  border: Border.all(color: AppTheme.primaryLight, width: 1.8),
                  boxShadow: [
                    BoxShadow(
                      color: AppTheme.primary.withValues(alpha: 0.28),
                      blurRadius: 16,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: Image.asset('assets/images/ai-clippy.png', fit: BoxFit.contain),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _GlobalSearchDialog extends StatefulWidget {
  final AppState appState;
  final ValueChanged<int> onGoTab;
  const _GlobalSearchDialog({required this.appState, required this.onGoTab});

  @override
  State<_GlobalSearchDialog> createState() => _GlobalSearchDialogState();
}

class _GlobalSearchDialogState extends State<_GlobalSearchDialog> {
  final _ctrl = TextEditingController();
  bool _loading = false;
  Map<String, dynamic> _res = {};

  Future<void> _search(String q) async {
    if (q.trim().isEmpty) {
      setState(() => _res = {});
      return;
    }
    setState(() => _loading = true);
    try {
      final data = await widget.appState.api.globalSearch(q.trim());
      if (mounted) setState(() => _res = data);
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final courses = (_res['courses'] as List?) ?? [];
    final exams = (_res['exams'] as List?) ?? [];
    final challenges = (_res['challenges'] as List?) ?? [];

    return AlertDialog(
      title: TextField(
        controller: _ctrl,
        autofocus: true,
        onSubmitted: _search,
        decoration: InputDecoration(
          hintText: 'Tìm khóa học, đề thi, bài code...',
          prefixIcon: const Icon(Icons.search_rounded),
          suffixIcon: IconButton(
            icon: const Icon(Icons.arrow_forward_rounded),
            onPressed: () => _search(_ctrl.text),
          ),
        ),
      ),
      content: SizedBox(
        width: 440,
        height: 320,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : (courses.isEmpty && exams.isEmpty && challenges.isEmpty)
                ? const Center(
                    child: Text('Nhập từ khóa và nhấn Enter để tìm kiếm.', style: TextStyle(color: AppTheme.muted)),
                  )
                : ListView(
                    children: [
                      if (courses.isNotEmpty) ...[
                        const Text('Khóa học', style: TextStyle(fontWeight: FontWeight.w800, color: AppTheme.primary)),
                        ...courses.map((c) => ListTile(
                              dense: true,
                              leading: const Icon(Icons.menu_book_rounded, size: 18),
                              title: Text((c['title'] ?? '').toString()),
                              onTap: () => widget.onGoTab(1),
                            )),
                      ],
                      if (exams.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        const Text('Đề thi thử', style: TextStyle(fontWeight: FontWeight.w800, color: AppTheme.primary)),
                        ...exams.map((e) => ListTile(
                              dense: true,
                              leading: const Icon(Icons.quiz_rounded, size: 18),
                              title: Text((e['title'] ?? '').toString()),
                              onTap: () => widget.onGoTab(2),
                            )),
                      ],
                      if (challenges.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        const Text('Bài tập Code', style: TextStyle(fontWeight: FontWeight.w800, color: AppTheme.primary)),
                        ...challenges.map((ch) => ListTile(
                              dense: true,
                              leading: const Icon(Icons.code_rounded, size: 18),
                              title: Text((ch['title'] ?? '').toString()),
                              onTap: () => widget.onGoTab(2),
                            )),
                      ],
                    ],
                  ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Đóng')),
      ],
    );
  }
}
