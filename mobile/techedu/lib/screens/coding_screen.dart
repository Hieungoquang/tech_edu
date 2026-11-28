import 'package:flutter/material.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import 'clippy_ai_sheet.dart';

class CodingScreen extends StatefulWidget {
  final AppState appState;
  final ChallengeModel challenge;

  const CodingScreen({super.key, required this.appState, required this.challenge});

  @override
  State<CodingScreen> createState() => _CodingScreenState();
}

class _CodingScreenState extends State<CodingScreen> {
  late String _language;
  late TextEditingController _codeCtrl;
  bool _running = false;
  String _output = '';
  bool? _passed;

  static const _symbols = ['{', '}', '(', ')', '[', ']', ';', '=', '"', "'", '<', '>', ':'];

  @override
  void initState() {
    super.initState();
    _language = widget.challenge.allowedLanguages.isNotEmpty
        ? widget.challenge.allowedLanguages.first
        : 'PYTHON';
    _codeCtrl = TextEditingController(text: _starterFor(_language));
  }

  @override
  void dispose() {
    _codeCtrl.dispose();
    super.dispose();
  }

  String _starterFor(String lang) {
    return widget.challenge.starterCodes[lang] ??
        widget.challenge.starterCodes[lang.toLowerCase()] ??
        '';
  }

  void _insertSymbol(String sym) {
    final text = _codeCtrl.text;
    final sel = _codeCtrl.selection;
    final start = sel.start >= 0 ? sel.start : text.length;
    final end = sel.end >= 0 ? sel.end : text.length;
    final updated = text.replaceRange(start, end, sym);
    _codeCtrl.value = TextEditingValue(
      text: updated,
      selection: TextSelection.collapsed(offset: start + sym.length),
    );
  }

  Future<void> _execute({required bool submit}) async {
    setState(() {
      _running = true;
      _output = submit ? 'Đang chấm tất cả test case...' : 'Đang chạy thử code...';
      _passed = null;
    });
    try {
      final res = submit
          ? await widget.appState.api.submitChallenge(widget.challenge.id, _language, _codeCtrl.text)
          : await widget.appState.api.runChallenge(widget.challenge.id, _language, _codeCtrl.text);

      final status = (res['status'] ?? '').toString();
      final msg = (res['message'] ?? res['stdout'] ?? res['stderr'] ?? '').toString();
      final passedCount = res['passedTests'];
      final totalCount = res['totalTests'];

      final buf = StringBuffer();
      if (status.isNotEmpty) buf.writeln('Trạng thái: $status');
      if (passedCount != null && totalCount != null) {
        buf.writeln('Test case đạt: $passedCount / $totalCount');
      }
      if (msg.isNotEmpty) buf.writeln('\n$msg');
      if (res['results'] is List) {
        for (final r in (res['results'] as List)) {
          if (r is Map) {
            final ok = r['passed'] == true;
            buf.writeln('${ok ? '✅' : '❌'} Test: ${r['actualOutput'] ?? r['error'] ?? ''}');
          }
        }
      }

      if (mounted) {
        setState(() {
          _output = buf.toString().trim();
          _passed = status.toUpperCase() == 'ACCEPTED' || res['success'] == true;
          _running = false;
        });
        if (submit && _passed == true) {
          widget.appState.refreshDashboard();
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _output = 'Không thể chạy code. Hãy chắc chắn bạn đã đăng nhập và Backend đang hoạt động.';
          _passed = false;
          _running = false;
        });
      }
    }
  }

  Widget _buildProblemPane() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Chip(
              label: Text(widget.challenge.difficulty, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
              visualDensity: VisualDensity.compact,
            ),
            const SizedBox(width: 8),
            Text('+${widget.challenge.points} điểm',
                style: const TextStyle(fontWeight: FontWeight.w700, color: AppTheme.warning)),
          ],
        ),
        const SizedBox(height: 10),
        Text(
          widget.challenge.title,
          style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: AppTheme.ink),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: SelectableText(
              widget.challenge.description,
              style: const TextStyle(fontSize: 14.5, height: 1.6, color: AppTheme.ink),
            ),
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: () => ClippyAiSheet.open(
            context,
            widget.appState,
            initialPrompt: 'Gợi ý hướng giải bài lập trình "${widget.challenge.title}" (không viết sẵn toàn bộ đáp án).',
          ),
          icon: const Icon(Icons.auto_awesome_rounded),
          label: const Text('Xin gợi ý từ Clippy AI'),
        ),
      ],
    );
  }

  Widget _buildEditorPane() {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
          child: Row(
            children: [
              DropdownButton<String>(
                value: _language,
                items: widget.challenge.allowedLanguages
                    .map((l) => DropdownMenuItem(value: l, child: Text(l)))
                    .toList(),
                onChanged: (v) {
                  if (v == null) return;
                  setState(() {
                    _language = v;
                    _codeCtrl.text = _starterFor(v);
                  });
                },
              ),
              const Spacer(),
              OutlinedButton.icon(
                onPressed: _running ? null : () => _execute(submit: false),
                icon: const Icon(Icons.play_arrow_rounded, size: 18),
                label: const Text('Chạy thử'),
              ),
              const SizedBox(width: 8),
              ElevatedButton.icon(
                onPressed: _running ? null : () => _execute(submit: true),
                icon: const Icon(Icons.cloud_upload_rounded, size: 18),
                label: const Text('Nộp bài'),
              ),
            ],
          ),
        ),
        // Quick symbol bar for mobile & iPad typing
        SizedBox(
          height: 38,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            itemCount: _symbols.length,
            separatorBuilder: (_, _) => const SizedBox(width: 6),
            itemBuilder: (_, i) => ActionChip(
              label: Text(_symbols[i], style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.w800)),
              visualDensity: VisualDensity.compact,
              onPressed: () => _insertSymbol(_symbols[i]),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Expanded(
          flex: 3,
          child: Container(
            margin: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              color: const Color(0xFF0F172A),
              borderRadius: BorderRadius.circular(14),
            ),
            child: TextField(
              controller: _codeCtrl,
              maxLines: null,
              expands: true,
              style: const TextStyle(
                fontFamily: 'monospace',
                fontSize: 13.5,
                color: Color(0xFFE2E8F0),
                height: 1.5,
              ),
              decoration: const InputDecoration(
                filled: false,
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                contentPadding: EdgeInsets.all(14),
                hintText: '// Viết code của bạn tại đây...',
                hintStyle: TextStyle(color: Colors.white38),
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Container(
          height: 130,
          width: double.infinity,
          margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: _passed == true
                ? AppTheme.success.withValues(alpha: 0.08)
                : _passed == false
                    ? AppTheme.danger.withValues(alpha: 0.08)
                    : Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: _passed == true
                  ? AppTheme.success
                  : _passed == false
                      ? AppTheme.danger
                      : AppTheme.border,
            ),
          ),
          child: SingleChildScrollView(
            child: SelectableText(
              _output.isEmpty ? 'Kết quả chạy thử / chấm bài sẽ hiển thị tại đây.' : _output,
              style: const TextStyle(fontFamily: 'monospace', fontSize: 12.5, color: AppTheme.ink),
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.challenge.title)),
      body: LayoutBuilder(
        builder: (context, constraints) {
          // iPad / Tablet / Desktop: 2-column split view
          if (constraints.maxWidth >= 768) {
            return Row(
              children: [
                SizedBox(width: constraints.maxWidth * 0.38, child: _buildProblemPane()),
                const VerticalDivider(width: 1),
                Expanded(child: _buildEditorPane()),
              ],
            );
          }
          // Phone: Tabbed view
          return DefaultTabController(
            length: 2,
            child: Column(
              children: [
                const TabBar(
                  tabs: [
                    Tab(text: 'Đề bài'),
                    Tab(text: 'Viết Code'),
                  ],
                ),
                Expanded(
                  child: TabBarView(
                    children: [
                      _buildProblemPane(),
                      _buildEditorPane(),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
