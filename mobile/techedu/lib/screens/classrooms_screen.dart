import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';

class ClassroomsScreen extends StatefulWidget {
  final AppState appState;
  const ClassroomsScreen({super.key, required this.appState});

  @override
  State<ClassroomsScreen> createState() => _ClassroomsScreenState();
}

class _ClassroomsScreenState extends State<ClassroomsScreen> {
  List<ClassroomModel> _rooms = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await widget.appState.api.getClassrooms();
      if (mounted) setState(() => _rooms = list);
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    return RefreshIndicator(
      onRefresh: _load,
      child: _rooms.isEmpty
          ? ListView(
              children: const [
                SizedBox(height: 120),
                Center(
                  child: Text('Chưa có lớp học trực tuyến nào.', style: TextStyle(color: AppTheme.muted)),
                ),
              ],
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _rooms.length,
              separatorBuilder: (_, _) => const SizedBox(height: 12),
              itemBuilder: (_, i) {
                final c = _rooms[i];
                final isLive = c.status.toUpperCase() == 'LIVE';
                final isEnded = c.status.toUpperCase() == 'ENDED';
                final badgeColor = isLive
                    ? AppTheme.danger
                    : isEnded
                        ? AppTheme.muted
                        : AppTheme.primary;

                return Card(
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
                                color: badgeColor.withValues(alpha: 0.12),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                isLive ? 'ĐANG DIỄN RA' : (isEnded ? 'ĐÃ KẾT THÚC' : 'SẮP DIỄN RA'),
                                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: badgeColor),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(c.subject, style: const TextStyle(fontSize: 12, color: AppTheme.muted, fontWeight: FontWeight.w600)),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(c.title, style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: AppTheme.ink)),
                        if (c.description.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(c.description, style: const TextStyle(color: AppTheme.muted, fontSize: 13.5)),
                        ],
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            const Icon(Icons.person_outline, size: 16, color: AppTheme.muted),
                            const SizedBox(width: 6),
                            Text(c.instructorName, style: const TextStyle(fontSize: 13, color: AppTheme.ink)),
                            if (c.scheduleText.isNotEmpty) ...[
                              const SizedBox(width: 14),
                              const Icon(Icons.schedule_rounded, size: 16, color: AppTheme.muted),
                              const SizedBox(width: 4),
                              Expanded(
                                child: Text(
                                  c.scheduleText,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 12.5, color: AppTheme.muted),
                                ),
                              ),
                            ],
                          ],
                        ),
                        if (c.meetingUrl.isNotEmpty) ...[
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              Expanded(
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFF0F7FF),
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(color: AppTheme.border),
                                  ),
                                  child: SelectableText(
                                    c.meetingUrl,
                                    style: const TextStyle(fontSize: 12.5, color: AppTheme.primary),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              IconButton.filledTonal(
                                tooltip: 'Sao chép link phòng học',
                                icon: const Icon(Icons.copy_rounded, size: 18),
                                onPressed: () {
                                  Clipboard.setData(ClipboardData(text: c.meetingUrl));
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(content: Text('Đã sao chép đường dẫn phòng học!')),
                                  );
                                },
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              },
            ),
    );
  }
}
