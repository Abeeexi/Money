import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../api/models.dart';
import '../auth/auth_controller.dart';
import '../format.dart';
import 'quick_add_sheet.dart';
import 'settings_screen.dart';
import 'theme.dart';
import 'transaction_sheet.dart';

/// Trang chính: thẻ số dư, trợ lý nhận xét, tiền đi đâu, danh sách giao dịch, nút ghi nhanh.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.auth});

  final AuthController auth;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  String _month = currentMonth();
  Dashboard? _dashboard;
  List<Transaction> _transactions = const [];
  bool _loading = true;
  String? _error;

  ApiClient get _api => widget.auth.api;
  AppUser get _user => widget.auth.user!;
  String _userPath(String rest) => '/users/${_user.id}$rest';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        _api.get(_userPath('/insights/monthly/dashboard?month=$_month')),
        _api.get(_userPath('/transactions?month=$_month')),
      ]);
      if (!mounted) return;
      setState(() {
        _dashboard = Dashboard.fromJson(results[0] as Map<String, dynamic>);
        _transactions = ((results[1] as Map<String, dynamic>)['transactions'] as List)
            .cast<Map<String, dynamic>>()
            .map(Transaction.fromJson)
            .toList();
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _changeMonth(int delta) {
    setState(() => _month = shiftMonth(_month, delta));
    _load();
  }

  Future<void> _openQuickAdd({String? category}) async {
    final result = await showModalBottomSheet<QuickAddResult>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      builder: (_) => QuickAddSheet(api: _api, userId: _user.id, initialCategory: category),
    );
    if (result == null || !mounted) return;
    if (result.month != _month) _month = result.month;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(result.reply)));
    await _load();
  }

  Future<void> _openSettings() async {
    final saved = await Navigator.push<bool>(
      context,
      MaterialPageRoute(builder: (_) => SettingsScreen(auth: widget.auth)),
    );
    if (saved == true && mounted) await _load();
  }

  Future<void> _openTransaction(Transaction t) async {
    final changed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      builder: (_) => TransactionSheet(api: _api, userId: _user.id, transaction: t),
    );
    if (changed == true && mounted) await _load();
  }

  Future<void> _confirmSignOut() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Đăng xuất?'),
        content: const Text('Dữ liệu của bạn vẫn được lưu, đăng nhập lại là thấy.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Hủy')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Đăng xuất')),
        ],
      ),
    );
    if (ok == true) await widget.auth.signOut();
  }

  @override
  Widget build(BuildContext context) {
    final dashboard = _dashboard;
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openQuickAdd(),
        icon: const Icon(Icons.add),
        label: const Text('Ghi khoản', style: TextStyle(fontWeight: FontWeight.w700)),
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
            children: [
              _TopBar(
                name: _user.name,
                month: _month,
                onPrev: () => _changeMonth(-1),
                onNext: () => _changeMonth(1),
                onSettings: _openSettings,
                onSignOut: _confirmSignOut,
              ),
              const SizedBox(height: 12),
              if (_loading && dashboard == null)
                const _LoadingCard()
              else if (_error != null && dashboard == null)
                _ErrorCard(message: _error!, onRetry: _load)
              else if (dashboard != null) ...[
                if (_loading) const LinearProgressIndicator(minHeight: 3),
                if (_error != null) _ErrorCard(message: _error!, onRetry: _load),
                _HeroCard(
                  dashboard: dashboard,
                  name: _user.name,
                  month: _month,
                  hasGoal: _user.monthlySavingGoal != null,
                  onSaving: () => _openQuickAdd(category: 'SAVING'),
                  onSettings: _openSettings,
                ),
                const SizedBox(height: 16),
                _AssistantCard(dashboard: dashboard),
                if (dashboard.breakdown.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  _BreakdownCard(items: dashboard.breakdown),
                ],
                const SizedBox(height: 16),
                _TransactionsCard(
                  month: _month,
                  transactions: _transactions,
                  onTap: _openTransaction,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({
    required this.name,
    required this.month,
    required this.onPrev,
    required this.onNext,
    required this.onSettings,
    required this.onSignOut,
  });

  final String? name;
  final String month;
  final VoidCallback onPrev;
  final VoidCallback onNext;
  final VoidCallback onSettings;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            gradient: const LinearGradient(colors: [AppColors.heroFrom, AppColors.heroTo]),
            borderRadius: BorderRadius.circular(13),
          ),
          child: const Icon(Icons.account_balance_wallet_rounded, color: Colors.white, size: 22),
        ),
        const SizedBox(width: 10),
        const Expanded(
          child: Text('Sổ tiền', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
        ),
        Container(
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(999)),
          child: Row(
            children: [
              IconButton(tooltip: 'Tháng trước', onPressed: onPrev, icon: const Icon(Icons.chevron_left)),
              Text(monthTitle(month).replaceFirst('Tháng ', 'T'),
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              IconButton(tooltip: 'Tháng sau', onPressed: onNext, icon: const Icon(Icons.chevron_right)),
            ],
          ),
        ),
        IconButton(tooltip: 'Cài đặt', onPressed: onSettings, icon: const Icon(Icons.settings_outlined, color: AppColors.ink2)),
        IconButton(tooltip: 'Đăng xuất', onPressed: onSignOut, icon: const Icon(Icons.logout, color: AppColors.ink2)),
      ],
    );
  }
}

class _HeroCard extends StatelessWidget {
  const _HeroCard({
    required this.dashboard,
    required this.name,
    required this.month,
    required this.hasGoal,
    required this.onSaving,
    required this.onSettings,
  });

  final Dashboard dashboard;
  final String? name;
  final String month;
  final bool hasGoal;
  final VoidCallback onSaving;
  final VoidCallback onSettings;

  @override
  Widget build(BuildContext context) {
    final net = dashboard.net;
    final negative = (net?.amount ?? 0) < 0;
    final goal = dashboard.savingGoal;
    final saved = dashboard.saved;
    final monthText = monthTitle(month).toLowerCase();
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.heroFrom, AppColors.heroTo],
        ),
        borderRadius: BorderRadius.circular(26),
      ),
      child: DefaultTextStyle(
        style: const TextStyle(color: Colors.white),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Xin chào${name == null ? '' : ', $name'} 👋', style: const TextStyle(fontSize: 15)),
            const SizedBox(height: 14),
            Text(negative ? 'Chi nhiều hơn thu $monthText' : 'Còn lại $monthText',
                style: const TextStyle(fontSize: 14, color: Color(0xDDFFFFFF))),
            const SizedBox(height: 2),
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text(net?.display ?? '0đ',
                  style: const TextStyle(fontSize: 36, fontWeight: FontWeight.w800, letterSpacing: -0.5)),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(child: _Flow(icon: Icons.south, label: 'Tiền vào', value: dashboard.income?.display ?? '0đ')),
                const SizedBox(width: 10),
                Expanded(
                  child: _Flow(
                    icon: Icons.north,
                    label: 'Tiền ra',
                    value: dashboard.expense?.display ?? '0đ',
                    iconColor: const Color(0xFFF2711C),
                  ),
                ),
              ],
            ),
            if (saved != null && saved.amount > 0) ...[
              const SizedBox(height: 10),
              _Flow(icon: Icons.savings, label: 'Để dành', value: saved.display, iconColor: const Color(0xFFD99A00)),
            ],
            if (goal != null) ...[
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: Text(goal.achieved ? '🎉 Đã đạt mục tiêu để dành' : '🎯 Mục tiêu để dành',
                        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                  ),
                  Text('${goal.saved.display} / ${goal.target.display}',
                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                ],
              ),
              const SizedBox(height: 6),
              ClipRRect(
                borderRadius: BorderRadius.circular(4),
                child: LinearProgressIndicator(
                  value: goal.progress / 100,
                  minHeight: 8,
                  backgroundColor: const Color(0x40FFFFFF),
                  color: AppColors.sun,
                ),
              ),
              if (goal.estimated)
                const Padding(
                  padding: EdgeInsets.only(top: 6),
                  child: Text('Ước tính từ tiền vào − chi. Ghi khoản để dành để theo dõi chính xác.',
                      style: TextStyle(fontSize: 12.5, color: Color(0xE6FFFFFF))),
                ),
            ],
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _HeroButton(icon: Icons.savings_outlined, label: 'Ghi khoản để dành', onTap: onSaving, filled: true),
                _HeroButton(icon: Icons.flag_outlined, label: hasGoal ? 'Sửa mục tiêu' : 'Đặt mục tiêu', onTap: onSettings),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _HeroButton extends StatelessWidget {
  const _HeroButton({required this.icon, required this.label, required this.onTap, this.filled = false});

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    final fg = filled ? AppColors.primaryStrong : Colors.white;
    return Material(
      color: filled ? Colors.white : const Color(0x2EFFFFFF),
      shape: const StadiumBorder(),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 18, color: fg),
              const SizedBox(width: 6),
              Text(label, style: TextStyle(color: fg, fontWeight: FontWeight.w700, fontSize: 14)),
            ],
          ),
        ),
      ),
    );
  }
}

class _Flow extends StatelessWidget {
  const _Flow({required this.icon, required this.label, required this.value, this.iconColor = AppColors.heroTo});

  final IconData icon;
  final String label;
  final String value;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: const Color(0x29FFFFFF), borderRadius: BorderRadius.circular(16)),
      child: Row(
        children: [
          Container(
            width: 30,
            height: 30,
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(10)),
            child: Icon(icon, size: 17, color: iconColor),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: const TextStyle(fontSize: 12, color: Color(0xDDFFFFFF))),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(value, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _AssistantCard extends StatelessWidget {
  const _AssistantCard({required this.dashboard});

  final Dashboard dashboard;

  @override
  Widget build(BuildContext context) {
    final watch = dashboard.budgets.where((b) => b.status != 'OK').toList();
    final tip = dashboard.isEmpty
        ? 'Bấm "Ghi khoản" rồi gõ như nhắn tin, ví dụ: 45k cơm trưa'
        : (dashboard.recommendations.isEmpty ? null : dashboard.recommendations.first);
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [AppColors.heroFrom, AppColors.heroTo]),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.auto_awesome, color: Colors.white, size: 19),
              ),
              const SizedBox(width: 10),
              const Text('Trợ lý của bạn', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            dashboard.isEmpty ? 'Bắt đầu ghi khoản đầu tiên nhé!' : (dashboard.headline ?? ''),
            style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, height: 1.3),
          ),
          for (final b in watch) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                CategoryIcon(b.category, size: 32),
                const SizedBox(width: 10),
                Expanded(child: Text(b.label, style: const TextStyle(fontWeight: FontWeight.w600))),
                Text('${b.progress}%, ${statusText(b.status)}',
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: statusColor(b.status))),
              ],
            ),
            const SizedBox(height: 6),
            _ProgressBar(progress: b.progress, color: statusColor(b.status)),
          ],
          if (tip != null) ...[
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: const Color(0xFFFFF6DA), borderRadius: BorderRadius.circular(14)),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.lightbulb_outline, color: Color(0xFFD99A00), size: 20),
                  const SizedBox(width: 8),
                  Expanded(child: Text(tip)),
                ],
              ),
            ),
          ],
          if (dashboard.insights.isNotEmpty)
            Theme(
              data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                title: const Text('Xem thêm phân tích',
                    style: TextStyle(color: AppColors.primaryStrong, fontWeight: FontWeight.w700, fontSize: 15)),
                children: [
                  for (final s in [...dashboard.insights, ...dashboard.recommendations.skip(1)])
                    Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [const Text('•  '), Expanded(child: Text(s))],
                      ),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _BreakdownCard extends StatelessWidget {
  const _BreakdownCard({required this.items});

  final List<BreakdownItem> items;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Tiền đi đâu', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: SizedBox(
              height: 12,
              child: Row(
                children: [
                  for (final i in items)
                    Expanded(
                      flex: i.percent < 2 ? 2 : i.percent,
                      child: Container(
                        margin: const EdgeInsets.only(right: 2),
                        color: CategoryStyle.of(i.category).color,
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          for (final i in items.take(6))
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                children: [
                  CategoryIcon(i.category, size: 32),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(i.label, style: const TextStyle(fontWeight: FontWeight.w600)),
                        Text('${i.percent}% tổng chi', style: const TextStyle(fontSize: 13, color: AppColors.ink2)),
                      ],
                    ),
                  ),
                  Text(i.amount.display, style: const TextStyle(fontWeight: FontWeight.w700)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _TransactionsCard extends StatelessWidget {
  const _TransactionsCard({required this.month, required this.transactions, required this.onTap});

  final String month;
  final List<Transaction> transactions;
  final void Function(Transaction) onTap;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Giao dịch ${monthTitle(month).toLowerCase()}',
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
          const SizedBox(height: 4),
          if (transactions.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('Chưa có giao dịch nào trong tháng này.', style: TextStyle(color: AppColors.ink2)),
            ),
          for (final t in transactions)
            InkWell(
              onTap: () => onTap(t),
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Row(
                  children: [
                    CategoryIcon(t.shownCategory),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            t.description ?? CategoryStyle.of(t.shownCategory).label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          Text(
                            '${CategoryStyle.of(t.shownCategory).label} · ${shortDateTime(t.occurredAt)}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 13, color: AppColors.ink2),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '${t.isIncome ? '+' : '−'}${formatVnd(t.amount)}',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        color: t.isIncome ? AppColors.income : AppColors.ink,
                      ),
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

class _ProgressBar extends StatelessWidget {
  const _ProgressBar({required this.progress, required this.color});

  final int progress;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(4),
      child: LinearProgressIndicator(
        value: progress.clamp(0, 100) / 100,
        minHeight: 8,
        backgroundColor: AppColors.track,
        color: color,
      ),
    );
  }
}

class _LoadingCard extends StatelessWidget {
  const _LoadingCard();

  @override
  Widget build(BuildContext context) {
    return const AppCard(
      child: Column(
        children: [
          SizedBox(height: 8),
          CircularProgressIndicator(),
          SizedBox(height: 12),
          Text('Đang tải sổ…', style: TextStyle(fontWeight: FontWeight.w700)),
          SizedBox(height: 4),
          Text(
            'Nếu máy chủ đang khởi động, có thể mất khoảng 1 phút.',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppColors.ink2),
          ),
        ],
      ),
    );
  }
}

class _ErrorCard extends StatelessWidget {
  const _ErrorCard({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(message),
            const SizedBox(height: 10),
            OutlinedButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: const Text('Thử lại')),
          ],
        ),
      ),
    );
  }
}
