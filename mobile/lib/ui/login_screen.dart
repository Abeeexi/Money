import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../auth/auth_controller.dart';
import '../format.dart';
import 'theme.dart';

/// Màn hình đăng nhập / đăng ký (một màn hình, đổi qua lại bằng nút bên dưới).
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.auth});

  final AuthController auth;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _name = TextEditingController();
  final _income = TextEditingController();
  final _goal = TextEditingController();

  bool _isRegister = false;
  bool _busy = false;
  bool _showPassword = false;
  String _persona = 'STUDENT';
  String? _error;

  static const _personas = [
    ('STUDENT', 'Sinh viên', 'EDUCATION'),
    ('OFFICE_WORKER', 'Đi làm', 'BILLS'),
    ('SAVER', 'Tiết kiệm', 'SALARY'),
  ];

  @override
  void initState() {
    super.initState();
    _error = widget.auth.message;
  }

  @override
  void dispose() {
    for (final c in [_email, _password, _name, _income, _goal]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    final email = _email.text.trim();
    final password = _password.text;
    if (email.isEmpty || password.isEmpty) {
      setState(() => _error = 'Nhập email và mật khẩu nhé.');
      return;
    }

    Map<String, Object?>? body;
    if (_isRegister) {
      if (password.length < 8) {
        setState(() => _error = 'Mật khẩu cần ít nhất 8 ký tự.');
        return;
      }
      body = {
        'email': email,
        'password': password,
        'name': _name.text.trim().isEmpty ? null : _name.text.trim(),
        'persona': _persona,
      };
      for (final (key, controller) in [('monthlyIncome', _income), ('monthlySavingGoal', _goal)]) {
        if (controller.text.trim().isEmpty) continue;
        final value = parseAmount(controller.text);
        if (value == null) {
          setState(() => _error = 'Số tiền chưa đúng. Ví dụ: 8.000.000 hoặc 8tr');
          return;
        }
        body[key] = value;
      }
    }

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      if (body != null) {
        await widget.auth.register(body);
      } else {
        await widget.auth.login(email, password);
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = e.status == 409 ? 'Email này đã có tài khoản. Bấm "Đăng nhập" bên dưới nhé.' : e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Scaffold(
      body: SingleChildScrollView(
        child: Column(
          children: [
            _Header(isRegister: _isRegister),
            Transform.translate(
              offset: const Offset(0, -36),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: AppCard(
                  padding: const EdgeInsets.all(20),
                  child: AutofillGroup(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          _isRegister ? 'Tạo sổ mới' : 'Chào mừng trở lại 👋',
                          style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _isRegister
                              ? 'Chỉ mất một phút. Thu nhập và mục tiêu có thể bỏ trống.'
                              : 'Đăng nhập để xem sổ tiền của bạn.',
                          style: const TextStyle(color: AppColors.ink2),
                        ),
                        const SizedBox(height: 18),
                        if (_isRegister) ...[
                          _label('Tên gọi'),
                          TextField(
                            controller: _name,
                            textCapitalization: TextCapitalization.words,
                            decoration: const InputDecoration(hintText: 'Vd: An'),
                          ),
                          const SizedBox(height: 14),
                          _label('Bạn là'),
                          Row(
                            children: [
                              for (final (value, label, cat) in _personas)
                                Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 3),
                                    child: _PersonaOption(
                                      label: label,
                                      category: cat,
                                      selected: _persona == value,
                                      onTap: () => setState(() => _persona = value),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 14),
                        ],
                        _label('Email'),
                        TextField(
                          controller: _email,
                          keyboardType: TextInputType.emailAddress,
                          autocorrect: false,
                          autofillHints: const [AutofillHints.email],
                          decoration: const InputDecoration(hintText: 'ban@email.com'),
                        ),
                        const SizedBox(height: 14),
                        _label(_isRegister ? 'Mật khẩu (ít nhất 8 ký tự)' : 'Mật khẩu'),
                        TextField(
                          controller: _password,
                          obscureText: !_showPassword,
                          autofillHints: [_isRegister ? AutofillHints.newPassword : AutofillHints.password],
                          onSubmitted: (_) => _submit(),
                          decoration: InputDecoration(
                            suffixIcon: IconButton(
                              tooltip: _showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu',
                              icon: Icon(_showPassword ? Icons.visibility_off : Icons.visibility),
                              onPressed: () => setState(() => _showPassword = !_showPassword),
                            ),
                          ),
                        ),
                        if (_isRegister) ...[
                          const SizedBox(height: 14),
                          Row(
                            children: [
                              Expanded(child: _moneyField('Thu nhập / tháng', _income, 'Vd: 8tr')),
                              const SizedBox(width: 10),
                              Expanded(child: _moneyField('Để dành / tháng', _goal, 'Vd: 2tr')),
                            ],
                          ),
                        ],
                        if (_error != null) ...[
                          const SizedBox(height: 14),
                          Text(_error!, style: const TextStyle(color: AppColors.danger)),
                        ],
                        const SizedBox(height: 18),
                        FilledButton(
                          onPressed: _busy ? null : _submit,
                          child: _busy
                              ? const SizedBox(
                                  width: 22,
                                  height: 22,
                                  child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
                                )
                              : Text(_isRegister ? 'Tạo tài khoản' : 'Đăng nhập'),
                        ),
                        if (_busy)
                          const Padding(
                            padding: EdgeInsets.only(top: 8),
                            child: Text(
                              'Nếu máy chủ đang khởi động, có thể mất khoảng 1 phút…',
                              textAlign: TextAlign.center,
                              style: TextStyle(color: AppColors.ink2, fontSize: 13),
                            ),
                          ),
                        const SizedBox(height: 6),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(_isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?',
                                style: const TextStyle(color: AppColors.ink2)),
                            TextButton(
                              onPressed: _busy
                                  ? null
                                  : () => setState(() {
                                        _isRegister = !_isRegister;
                                        _error = null;
                                      }),
                              child: Text(_isRegister ? 'Đăng nhập' : 'Tạo tài khoản miễn phí',
                                  style: const TextStyle(fontWeight: FontWeight.w700)),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _label(String s) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text(s, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink2)),
      );

  Widget _moneyField(String label, TextEditingController c, String hint) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _label(label),
          TextField(controller: c, decoration: InputDecoration(hintText: hint)),
        ],
      );
}

class _Header extends StatelessWidget {
  const _Header({required this.isRegister});

  final bool isRegister;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(24, MediaQuery.paddingOf(context).top + 28, 24, 64),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.heroFrom, AppColors.heroTo],
        ),
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.account_balance_wallet_rounded, color: Colors.white, size: 28),
              SizedBox(width: 10),
              Text('Sổ tiền', style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800)),
            ],
          ),
          SizedBox(height: 22),
          Text(
            'Biết tiền mình đi đâu, mỗi ngày nhẹ nhàng hơn.',
            style: TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w800, height: 1.2),
          ),
          SizedBox(height: 8),
          Text(
            'Ghi chi tiêu nhanh như nhắn tin. Trợ lý tự xếp nhóm và nhắc ngân sách.',
            style: TextStyle(color: Colors.white, fontSize: 15, height: 1.4),
          ),
        ],
      ),
    );
  }
}

class _PersonaOption extends StatelessWidget {
  const _PersonaOption({required this.label, required this.category, required this.selected, required this.onTap});

  final String label;
  final String category;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: selected ? const Color(0xFFEAF7F0) : Colors.white,
            border: Border.all(color: selected ? AppColors.primary : const Color(0xFFE4EFE9), width: 1.5),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Column(
            children: [
              CategoryIcon(category, size: 34),
              const SizedBox(height: 6),
              Text(label,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: selected ? AppColors.primaryStrong : AppColors.ink,
                  )),
            ],
          ),
        ),
      ),
    );
  }
}
