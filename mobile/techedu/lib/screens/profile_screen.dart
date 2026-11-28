import 'package:flutter/material.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';

class ProfileScreen extends StatefulWidget {
  final AppState appState;
  const ProfileScreen({super.key, required this.appState});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  List<Map<String, dynamic>> _leaderboard = [];
  bool _loadingBoard = true;

  @override
  void initState() {
    super.initState();
    _loadLeaderboard();
  }

  Future<void> _loadLeaderboard() async {
    setState(() => _loadingBoard = true);
    try {
      final list = await widget.appState.api.getLeaderboard();
      if (mounted) setState(() => _leaderboard = list);
    } catch (_) {}
    if (mounted) setState(() => _loadingBoard = false);
  }

  void _editServerUrl() {
    final ctrl = TextEditingController(text: widget.appState.api.baseUrl);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Địa chỉ máy chủ Backend'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(
            labelText: 'Backend URL',
            hintText: 'http://192.168.1.10:8081',
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Hủy')),
          ElevatedButton(
            onPressed: () async {
              await widget.appState.setBaseUrl(ctrl.text);
              if (ctx.mounted) Navigator.pop(ctx);
              widget.appState.refreshDashboard();
              _loadLeaderboard();
            },
            child: const Text('Lưu'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.appState.user;
    final d = widget.appState.dashboard;
    final xp = (d['xp'] as num?)?.toInt() ?? 0;
    final level = (d['level'] as num?)?.toInt() ?? 1;

    return RefreshIndicator(
      onRefresh: () async {
        await widget.appState.refreshDashboard();
        await _loadLeaderboard();
      },
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 30,
                    backgroundColor: AppTheme.primary,
                    child: Text(
                      (user?.fullName.isNotEmpty == true ? user!.fullName[0] : 'U').toUpperCase(),
                      style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.fullName ?? 'Học viên',
                          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppTheme.ink),
                        ),
                        Text(user?.email ?? '', style: const TextStyle(fontSize: 13, color: AppTheme.muted)),
                        const SizedBox(height: 6),
                        Text(
                          'Vai trò: ${user?.role ?? 'STUDENT'} • Level $level • $xp XP',
                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppTheme.primary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.dns_rounded, color: AppTheme.primary),
                  title: const Text('Máy chủ Backend'),
                  subtitle: Text(widget.appState.api.baseUrl, style: const TextStyle(fontSize: 12.5)),
                  trailing: const Icon(Icons.edit_rounded, size: 18),
                  onTap: _editServerUrl,
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.logout_rounded, color: AppTheme.danger),
                  title: const Text('Đăng xuất', style: TextStyle(color: AppTheme.danger, fontWeight: FontWeight.w700)),
                  onTap: () => widget.appState.logout(),
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),
          const Text(
            'Bảng xếp hạng học viên',
            style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: AppTheme.ink),
          ),
          const SizedBox(height: 10),
          if (_loadingBoard)
            const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator()))
          else if (_leaderboard.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(18),
                child: Text('Chưa có dữ liệu bảng xếp hạng.', style: TextStyle(color: AppTheme.muted)),
              ),
            )
          else
            Card(
              child: Column(
                children: _leaderboard.asMap().entries.map((entry) {
                  final rank = entry.key + 1;
                  final row = entry.value;
                  final name = (row['fullName'] ?? row['userName'] ?? 'Học viên').toString();
                  final rowXp = (row['totalXp'] ?? row['xp'] ?? 0).toString();
                  return ListTile(
                    leading: CircleAvatar(
                      radius: 16,
                      backgroundColor: rank <= 3
                          ? AppTheme.warning.withValues(alpha: 0.2)
                          : const Color(0xFFF0F7FF),
                      child: Text(
                        '#$rank',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: rank <= 3 ? const Color(0xFFB45309) : AppTheme.ink,
                        ),
                      ),
                    ),
                    title: Text(name, style: const TextStyle(fontWeight: FontWeight.w700, color: AppTheme.ink)),
                    trailing: Text(
                      '$rowXp XP',
                      style: const TextStyle(fontWeight: FontWeight.w800, color: AppTheme.primary),
                    ),
                  );
                }).toList(),
              ),
            ),
        ],
      ),
    );
  }
}
