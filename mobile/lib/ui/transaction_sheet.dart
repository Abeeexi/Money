import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../api/models.dart';
import '../format.dart';
import 'theme.dart';

/// Bấm vào một giao dịch: đổi nhóm hoặc xóa. Trả về true nếu đã thay đổi.
class TransactionSheet extends StatefulWidget {
  const TransactionSheet({super.key, required this.api, required this.userId, required this.transaction});

  final ApiClient api;
  final String userId;
  final Transaction transaction;

  @override
  State<TransactionSheet> createState() => _TransactionSheetState();
}

class _TransactionSheetState extends State<TransactionSheet> {
  bool _busy = false;
  String? _error;

  String get _path => '/users/${widget.userId}/transactions/${widget.transaction.id}';

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Xóa giao dịch này?'),
        content: const Text('Không hoàn tác được.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Hủy')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.danger, minimumSize: const Size(80, 44)),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Xóa'),
          ),
        ],
      ),
    );
    if (ok == true) await _run(() => widget.api.delete(_path));
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.transaction;
    final categories = CategoryStyle.all.keys.where((c) => c != 'UNCATEGORIZED');
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              CategoryIcon(t.shownCategory),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(t.description ?? CategoryStyle.of(t.shownCategory).label,
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                    Text(shortDateTime(t.occurredAt), style: const TextStyle(color: AppColors.ink2)),
                  ],
                ),
              ),
              Text('${t.isIncome ? '+' : '−'}${formatVnd(t.amount)}',
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
            ],
          ),
          const SizedBox(height: 18),
          const Text('Chuyển sang nhóm', style: TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final c in categories)
                ChoiceChip(
                  avatar: Icon(CategoryStyle.of(c).icon, size: 18, color: CategoryStyle.of(c).color),
                  label: Text(CategoryStyle.of(c).label),
                  selected: t.category == c,
                  onSelected: _busy || t.category == c
                      ? null
                      : (_) => _run(() => widget.api.patch(_path, {'category': c})),
                ),
            ],
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: AppColors.danger)),
          ],
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: _busy ? null : _delete,
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.danger,
              minimumSize: const Size.fromHeight(48),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
            icon: const Icon(Icons.delete_outline),
            label: const Text('Xóa giao dịch'),
          ),
        ],
      ),
    );
  }
}
