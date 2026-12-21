import 'package:flutter/material.dart';

import '../api/api_client.dart';
import 'theme.dart';

/// Kết quả ghi nhanh trả về cho trang chính.
class QuickAddResult {
  QuickAddResult({required this.month, required this.reply});

  /// Tháng của khoản vừa ghi ("2026-12"), để trang chính nhảy tới đúng tháng.
  final String month;

  /// Câu trả lời của trợ lý, vd "Đã ghi 45.000đ vào Ăn uống…".
  final String reply;
}

/// Bảng ghi nhanh trượt từ dưới lên: gõ như nhắn tin, chọn nhóm nếu muốn.
class QuickAddSheet extends StatefulWidget {
  const QuickAddSheet({super.key, required this.api, required this.userId, this.initialCategory});

  final ApiClient api;
  final String userId;

  /// Nhóm chọn sẵn, vd 'SAVING' khi bấm "Ghi khoản để dành".
  final String? initialCategory;

  @override
  State<QuickAddSheet> createState() => _QuickAddSheetState();
}

class _QuickAddSheetState extends State<QuickAddSheet> {
  final _text = TextEditingController();
  late String? _category = widget.initialCategory; // null = để app tự đoán
  bool _busy = false;
  String? _error;

  static const _chips = ['FOOD', 'TRANSPORT', 'SHOPPING', 'BILLS', 'SALARY', 'SAVING'];

  bool get _saving => _category == 'SAVING';

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _text.text.trim();
    if (text.isEmpty || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final data = await widget.api.post('/users/${widget.userId}/transactions/quick', {
        'text': text,
        if (_category != null) 'category': _category,
      }) as Map<String, dynamic>;
      if (!mounted) return;
      Navigator.pop(context, QuickAddResult(month: data['month'] as String, reply: data['reply'] as String));
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(_saving ? 'Ghi khoản để dành' : 'Ghi nhanh một khoản',
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          Text(
              _saving
                  ? 'Gõ số tiền đã để riêng ra, vd: 500k, bỏ heo 200k, gửi tiết kiệm 2tr'
                  : 'Gõ như nhắn tin: 45k cơm trưa, 5tr lương, 200k tiền điện hôm qua',
              style: const TextStyle(color: AppColors.ink2)),
          const SizedBox(height: 14),
          TextField(
            controller: _text,
            autofocus: true,
            textInputAction: TextInputAction.send,
            onSubmitted: (_) => _send(),
            decoration: InputDecoration(hintText: _saving ? 'Vd: 500k' : 'Vd: 45k cơm tấm'),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Tự đoán'),
                selected: _category == null,
                onSelected: (_) => setState(() => _category = null),
              ),
              for (final c in _chips)
                ChoiceChip(
                  avatar: Icon(CategoryStyle.of(c).icon, size: 18, color: CategoryStyle.of(c).color),
                  label: Text(CategoryStyle.of(c).label),
                  selected: _category == c,
                  onSelected: (_) => setState(() => _category = c),
                ),
            ],
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: AppColors.danger)),
          ],
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: _busy ? null : _send,
            icon: _busy
                ? const SizedBox(
                    width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                : const Icon(Icons.check),
            label: const Text('Ghi'),
          ),
        ],
      ),
    );
  }
}
