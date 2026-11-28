import 'package:flutter/material.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';

class ClippyAiSheet extends StatefulWidget {
  final AppState appState;
  final int? courseId;
  final int? lessonId;
  final String? initialPrompt;

  const ClippyAiSheet({
    super.key,
    required this.appState,
    this.courseId,
    this.lessonId,
    this.initialPrompt,
  });

  static Future<void> open(
    BuildContext context,
    AppState appState, {
    int? courseId,
    int? lessonId,
    String? initialPrompt,
  }) {
    final isWide = MediaQuery.of(context).size.width >= 768;
    if (isWide) {
      return showDialog(
        context: context,
        builder: (_) => Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: SizedBox(
            width: 560,
            height: 660,
            child: ClippyAiSheet(
              appState: appState,
              courseId: courseId,
              lessonId: lessonId,
              initialPrompt: initialPrompt,
            ),
          ),
        ),
      );
    }
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => DraggableScrollableSheet(
        initialChildSize: 0.85,
        minChildSize: 0.5,
        maxChildSize: 0.95,
        builder: (_, _) => ClipRRect(
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          child: ClippyAiSheet(
            appState: appState,
            courseId: courseId,
            lessonId: lessonId,
            initialPrompt: initialPrompt,
          ),
        ),
      ),
    );
  }

  @override
  State<ClippyAiSheet> createState() => _ClippyAiSheetState();
}

class _ClippyAiSheetState extends State<ClippyAiSheet> {
  final _ctrl = TextEditingController();
  final _scrollCtrl = ScrollController();
  final List<ChatMessageModel> _messages = [
    const ChatMessageModel(
      text: 'Xin chào! Mình là trợ giảng AI của TechEdu. Bạn cần hỏi kiến thức bài học, giải thích câu hỏi trắc nghiệm hay debug code nào?',
      isUser: false,
    ),
  ];
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    if (widget.initialPrompt != null && widget.initialPrompt!.trim().isNotEmpty) {
      _ctrl.text = widget.initialPrompt!;
      WidgetsBinding.instance.addPostFrameCallback((_) => _send());
    }
  }

  @override
  void dispose() {
    _ctrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final q = _ctrl.text.trim();
    if (q.isEmpty || _sending) return;
    _ctrl.clear();
    setState(() {
      _messages.add(ChatMessageModel(text: q, isUser: true));
      _sending = true;
    });
    _scrollToBottom();

    try {
      final reply = await widget.appState.api.askAi(
        q,
        courseId: widget.courseId,
        lessonId: widget.lessonId,
      );
      if (mounted) {
        setState(() {
          _messages.add(reply);
          _sending = false;
        });
        _scrollToBottom();
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _messages.add(const ChatMessageModel(
            text: 'Không thể kết nối Trợ giảng AI. Hãy kiểm tra Backend và Python RAG Service đang chạy.',
            isUser: false,
          ));
          _sending = false;
        });
      }
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollCtrl.hasClients) {
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent + 120,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                colors: [Color(0xFF0284C7), Color(0xFF0369A1)],
              ),
            ),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Image.asset('assets/images/ai-clippy.png', fit: BoxFit.contain),
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Trợ giảng AI TechEdu',
                        style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 15.5),
                      ),
                      Text(
                        'Hỗ trợ học tập 24/7 (Python RAG)',
                        style: TextStyle(color: Colors.white70, fontSize: 12),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close_rounded, color: Colors.white),
                  onPressed: () => Navigator.pop(context),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView.builder(
              controller: _scrollCtrl,
              padding: const EdgeInsets.all(16),
              itemCount: _messages.length + (_sending ? 1 : 0),
              itemBuilder: (context, i) {
                if (_sending && i == _messages.length) {
                  return const Align(
                    alignment: Alignment.centerLeft,
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                          SizedBox(width: 10),
                          Text('Clippy đang suy nghĩ...', style: TextStyle(color: AppTheme.muted, fontSize: 13)),
                        ],
                      ),
                    ),
                  );
                }
                final msg = _messages[i];
                return Align(
                  alignment: msg.isUser ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(13),
                    constraints: const BoxConstraints(maxWidth: 440),
                    decoration: BoxDecoration(
                      color: msg.isUser ? AppTheme.primary : const Color(0xFFF0F7FF),
                      borderRadius: BorderRadius.circular(14),
                      border: msg.isUser ? null : Border.all(color: AppTheme.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SelectableText(
                          msg.text,
                          style: TextStyle(
                            color: msg.isUser ? Colors.white : AppTheme.ink,
                            fontSize: 14,
                            height: 1.45,
                          ),
                        ),
                        if (msg.sources.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            children: msg.sources
                                .map((s) => Chip(
                                      label: Text(s, style: const TextStyle(fontSize: 11)),
                                      visualDensity: VisualDensity.compact,
                                      backgroundColor: Colors.white,
                                      side: const BorderSide(color: AppTheme.border),
                                    ))
                                .toList(),
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
          SafeArea(
            top: false,
            child: Container(
              padding: EdgeInsets.fromLTRB(
                12,
                10,
                12,
                10 + MediaQuery.of(context).viewInsets.bottom,
              ),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: AppTheme.border)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _ctrl,
                      minLines: 1,
                      maxLines: 3,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _send(),
                      decoration: const InputDecoration(
                        hintText: 'Nhập câu hỏi cho trợ giảng AI...',
                        contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    onPressed: _sending ? null : _send,
                    icon: const Icon(Icons.send_rounded),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
