import 'package:flutter/material.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import 'clippy_ai_sheet.dart';

class HomeScreen extends StatelessWidget {
  final AppState appState;
  final ValueChanged<int> onNavigateTab;

  const HomeScreen({
    super.key,
    required this.appState,
    required this.onNavigateTab,
  });

  @override
  Widget build(BuildContext context) {
    final user = appState.user;
    final d = appState.dashboard;
    final xp = (d['xp'] as num?)?.toInt() ?? 0;
    final level = (d['level'] as num?)?.toInt() ?? 1;
    final streak = (d['streak'] as num?)?.toInt() ?? 0;
    final enrolled = (d['enrolledCount'] as num?)?.toInt() ?? 0;
    final lessonsDone = (d['completedLessonsCount'] as num?)?.toInt() ?? 0;
    final examCount = (d['examCount'] as num?)?.toInt() ?? 0;
    final upcoming = (d['upcomingClassrooms'] as List?) ?? [];

    return RefreshIndicator(
      onRefresh: appState.refreshDashboard,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 768;
          return ListView(
            padding: const EdgeInsets.all(20),
            children: [
              // Welcome Banner
              Container(
                padding: const EdgeInsets.all(22),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF0284C7), Color(0xFF0369A1)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Xin chào, ${user?.fullName ?? 'Học viên'} 👋',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Cấp độ $level • $xp XP • Chuỗi $streak ngày học liên tiếp',
                            style: const TextStyle(color: Colors.white70, fontSize: 13.5),
                          ),
                          const SizedBox(height: 14),
                          Wrap(
                            spacing: 10,
                            runSpacing: 8,
                            children: [
                              ElevatedButton.icon(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: Colors.white,
                                  foregroundColor: AppTheme.primary,
                                ),
                                onPressed: () => onNavigateTab(1),
                                icon: const Icon(Icons.menu_book_rounded, size: 18),
                                label: const Text('Học tiếp'),
                              ),
                              OutlinedButton.icon(
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: Colors.white,
                                  side: const BorderSide(color: Colors.white54),
                                ),
                                onPressed: () => ClippyAiSheet.open(context, appState),
                                icon: const Icon(Icons.auto_awesome_rounded, size: 18),
                                label: const Text('Hỏi Clippy AI'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    if (isWide)
                      Container(
                        width: 78,
                        height: 78,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Image.asset('assets/images/ai-clippy.png', fit: BoxFit.contain),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 20),

              // Stats Grid
              GridView.count(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisCount: isWide ? 4 : 2,
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: isWide ? 1.85 : 1.55,
                children: [
                  _StatCard(icon: Icons.bolt_rounded, color: AppTheme.warning, label: 'Điểm XP', value: '$xp'),
                  _StatCard(icon: Icons.school_rounded, color: AppTheme.primary, label: 'Khóa đã đăng ký', value: '$enrolled'),
                  _StatCard(icon: Icons.check_circle_rounded, color: AppTheme.success, label: 'Bài đã học', value: '$lessonsDone'),
                  _StatCard(icon: Icons.quiz_rounded, color: Colors.purple, label: 'Đề đã thi', value: '$examCount'),
                ],
              ),
              const SizedBox(height: 22),

              // Quick Shortcuts
              const Text(
                'Truy cập nhanh',
                style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: AppTheme.ink),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  _QuickChip(icon: Icons.library_books_rounded, label: 'Khóa học', onTap: () => onNavigateTab(1)),
                  _QuickChip(icon: Icons.assignment_turned_in_rounded, label: 'Thi thử trắc nghiệm', onTap: () => onNavigateTab(2)),
                  _QuickChip(icon: Icons.code_rounded, label: 'Luyện tập Code', onTap: () => onNavigateTab(2)),
                  _QuickChip(icon: Icons.video_camera_front_rounded, label: 'Lớp học trực tuyến', onTap: () => onNavigateTab(3)),
                  _QuickChip(icon: Icons.leaderboard_rounded, label: 'Bảng xếp hạng', onTap: () => onNavigateTab(4)),
                ],
              ),
              const SizedBox(height: 24),

              // Upcoming Classrooms
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Lớp học sắp diễn ra',
                    style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: AppTheme.ink),
                  ),
                  TextButton(
                    onPressed: () => onNavigateTab(3),
                    child: const Text('Xem tất cả'),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              if (upcoming.isEmpty)
                const Card(
                  child: Padding(
                    padding: EdgeInsets.all(20),
                    child: Text(
                      'Hiện chưa có lớp học trực tuyến nào đang mở.',
                      style: TextStyle(color: AppTheme.muted),
                    ),
                  ),
                )
              else
                ...upcoming.map((raw) {
                  final c = raw as Map<String, dynamic>;
                  final isLive = (c['status'] ?? '').toString().toUpperCase() == 'LIVE';
                  return Card(
                    margin: const EdgeInsets.only(bottom: 10),
                    child: ListTile(
                      leading: CircleAvatar(
                        backgroundColor: (isLive ? AppTheme.danger : AppTheme.primary).withValues(alpha: 0.12),
                        child: Icon(
                          isLive ? Icons.sensors_rounded : Icons.schedule_rounded,
                          color: isLive ? AppTheme.danger : AppTheme.primary,
                        ),
                      ),
                      title: Text(
                        (c['title'] ?? '').toString(),
                        style: const TextStyle(fontWeight: FontWeight.w700, color: AppTheme.ink),
                      ),
                      subtitle: Text(
                        '${c['instructorName'] ?? 'Giảng viên'} • ${c['scheduleText'] ?? c['subject'] ?? ''}',
                        style: const TextStyle(color: AppTheme.muted, fontSize: 12.5),
                      ),
                      trailing: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: (isLive ? AppTheme.danger : AppTheme.primary).withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          isLive ? 'ĐANG LIVE' : 'SẮP MỞ',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: isLive ? AppTheme.danger : AppTheme.primary,
                          ),
                        ),
                      ),
                      onTap: () => onNavigateTab(3),
                    ),
                  );
                }),
            ],
          );
        },
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String label;
  final String value;

  const _StatCard({
    required this.icon,
    required this.color,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Row(
              children: [
                Icon(icon, color: color, size: 22),
                const Spacer(),
                Text(
                  value,
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    color: AppTheme.ink,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(label, style: const TextStyle(fontSize: 12.5, color: AppTheme.muted, fontWeight: FontWeight.w600)),
          ],
        ),
      ),
    );
  }
}

class _QuickChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _QuickChip({required this.icon, required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return ActionChip(
      avatar: Icon(icon, size: 18, color: AppTheme.primary),
      label: Text(label, style: const TextStyle(fontWeight: FontWeight.w600, color: AppTheme.ink)),
      backgroundColor: Colors.white,
      side: const BorderSide(color: AppTheme.border),
      onPressed: onTap,
    );
  }
}
