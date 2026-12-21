import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../auth/auth_controller.dart';
import '../format.dart';
import 'theme.dart';

/// Cài đặt: tên, kiểu người dùng, thu nhập và mục tiêu để dành mỗi tháng.
/// Trả về true nếu đã lưu thay đổi.
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.auth});

  final AuthController auth;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  late final _user = widget.auth.user!;
  late final _name = TextEditingController(text: _user.name ?? '');
  late final _income = TextEditingController(text: _moneyText(_user.monthlyIncome));
  late final _goal = TextEditingController(text: _moneyText(_user.monthlySavingGoal));
  late String _persona = _user.persona;
  bool _busy = false;
  String? _error;

  static const _personas = [
    ('STUDENT', 'Sinh viên', 'EDUCATION'),
    ('OFFICE_WORKER', 'Đi làm', 'BILLS'),
    ('SAVER', 'Tiết kiệm', 'SALARY'),
  ];

  /// 3000000 -> "3.000.000" (không có chữ đ, để sửa cho dễ)
  static String _moneyText(int? v) => v == null ? '' : formatVnd(v).replaceAll('đ', '');

  @override
  void dispose() {
    for (final c in [_name, _income, _goal]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    FocusScope.of(context).unfocus();
    final body = <String, Object?>{
      'name': _name.text.trim().isEmpty ? null : _name.text.trim(),
      'persona': _persona,
    };
    for (final (key, controller) in [('monthlyIncome', _income), ('monthlySavingGoal', _goal)]) {
      final text = controller.text.trim();
      if (text.isEmpty) {
        body[key] = null; // bỏ trống = xóa
        continue;
      }
      final value = parseAmount(text);
      if (value == null) {
        setState(() => _error = 'Số tiền chưa đúng. Ví dụ: 3.000.000 hoặc 3tr');
        return;
      }
      body[key] = value;
    }

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.auth.updateProfile(body);
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _label(String s) => Padding(
        padding: const EdgeInsets.only(bottom: 6, top: 14),
        child: Text(s, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink2)),
      );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Cài đặt', style: TextStyle(fontWeight: FontWeight.w800)),
        backgroundColor: AppColors.background,
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          children: [
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('🎯 Mục tiêu để dành', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                  const SizedBox(height: 4),
                  const Text(
                    'Tiến độ tính theo các khoản bạn ghi vào nhóm "Để dành". Bỏ trống nếu chưa muốn đặt.',
                    style: TextStyle(color: AppColors.ink2),
                  ),
                  _label('Mỗi tháng muốn để dành'),
                  TextField(
                    controller: _goal,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(hintText: 'Vd: 2tr'),
                  ),
                  _label('Thu nhập mỗi tháng'),
                  TextField(
                    controller: _income,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(hintText: 'Bỏ trống nếu không muốn khai'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Về bạn', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                  _label('Tên gọi'),
                  TextField(
                    controller: _name,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(hintText: 'Vd: An'),
                  ),
                  _label('Bạn là'),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final (value, label, cat) in _personas)
                        ChoiceChip(
                          avatar: Icon(CategoryStyle.of(cat).icon, size: 18, color: CategoryStyle.of(cat).color),
                          label: Text(label),
                          selected: _persona == value,
                          onSelected: (_) => setState(() => _persona = value),
                        ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Trợ lý sẽ nhận xét và gợi ý theo kiểu người dùng bạn chọn.',
                    style: TextStyle(color: AppColors.ink2, fontSize: 13),
                  ),
                ],
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 14),
              Text(_error!, style: const TextStyle(color: AppColors.danger)),
            ],
            const SizedBox(height: 18),
            FilledButton(
              onPressed: _busy ? null : _save,
              child: _busy
                  ? const SizedBox(
                      width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                  : const Text('Lưu'),
            ),
          ],
        ),
      ),
    );
  }
}
