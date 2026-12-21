// Dữ liệu nhận từ server. Chỉ đọc những trường app cần.

int _int(dynamic v) => (v as num).toInt();
int? _intOrNull(dynamic v) => v == null ? null : (v as num).toInt();

class AppUser {
  AppUser({
    required this.id,
    required this.email,
    required this.name,
    required this.persona,
    required this.monthlyIncome,
    required this.monthlySavingGoal,
  });

  factory AppUser.fromJson(Map<String, dynamic> j) {
    final profile = j['profile'] as Map<String, dynamic>;
    return AppUser(
      id: j['id'] as String,
      email: j['email'] as String,
      name: j['name'] as String?,
      persona: profile['persona'] as String,
      monthlyIncome: _intOrNull(profile['monthlyIncome']),
      monthlySavingGoal: _intOrNull(profile['monthlySavingGoal']),
    );
  }

  final String id;
  final String email;
  final String? name;
  final String persona;
  final int? monthlyIncome;
  final int? monthlySavingGoal;
}

/// Số tiền kèm chuỗi hiển thị do server định dạng sẵn ("45.000đ").
class Money {
  Money(this.amount, this.display);

  factory Money.fromJson(dynamic j) {
    final m = j as Map<String, dynamic>;
    return Money(_int(m['amount']), m['display'] as String);
  }

  final int amount;
  final String display;
}

class Transaction {
  Transaction({
    required this.id,
    required this.amount,
    required this.isIncome,
    required this.category,
    required this.description,
    required this.occurredAt,
    required this.suggestedCategory,
  });

  factory Transaction.fromJson(Map<String, dynamic> j) => Transaction(
        id: j['id'] as String,
        amount: _int(j['amount']),
        isIncome: j['direction'] == 'INCOME',
        category: j['category'] as String,
        description: j['description'] as String?,
        occurredAt: DateTime.parse(j['occurredAt'] as String),
        suggestedCategory: j['suggestedCategory'] as String?,
      );

  final String id;
  final int amount;
  final bool isIncome;
  final String category;
  final String? description;
  final DateTime occurredAt;
  final String? suggestedCategory;

  /// Nhóm để hiển thị: chưa phân loại nhưng server đoán được thì dùng nhóm đoán.
  String get shownCategory {
    if (category == 'UNCATEGORIZED' && suggestedCategory != null) return suggestedCategory!;
    if (category == 'UNCATEGORIZED' && isIncome) return 'SALARY';
    return category;
  }
}

class BudgetItem {
  BudgetItem.fromJson(Map<String, dynamic> j)
      : category = j['category'] as String,
        label = j['label'] as String,
        spent = Money.fromJson(j['spent']),
        limit = Money.fromJson(j['limit']),
        remaining = Money.fromJson(j['remaining']),
        progress = _int(j['progress']),
        status = j['status'] as String;

  final String category;
  final String label;
  final Money spent;
  final Money limit;
  final Money remaining;
  final int progress;

  /// OK | WARNING | EXCEEDED
  final String status;
}

class BreakdownItem {
  BreakdownItem.fromJson(Map<String, dynamic> j)
      : category = j['category'] as String,
        label = j['label'] as String,
        amount = Money.fromJson(j['amount']),
        percent = _int(j['percent']);

  final String category;
  final String label;
  final Money amount;
  final int percent;
}

/// Các thẻ của trang tổng quan (GET /users/:id/insights/monthly/dashboard).
class Dashboard {
  Dashboard.fromJson(Map<String, dynamic> j)
      : month = j['month'] as String,
        _cards = {
          for (final c in (j['cards'] as List).cast<Map<String, dynamic>>()) c['type'] as String: c,
        };

  final String month;
  final Map<String, Map<String, dynamic>> _cards;

  Map<String, dynamic>? get _summary => _cards['summary'];
  Money? get income => _summary == null ? null : Money.fromJson(_summary!['income']);
  Money? get expense => _summary == null ? null : Money.fromJson(_summary!['expense']);
  Money? get net => _summary == null ? null : Money.fromJson(_summary!['net']);

  /// Tổng khoản để dành trong tháng (server cũ không có trường này -> null).
  Money? get saved => _summary?['saved'] == null ? null : Money.fromJson(_summary!['saved']);

  String? get headline => _cards['headline']?['text'] as String?;
  List<String> get insights => _strings(_cards['headline']?['insights']);
  List<String> get recommendations => _strings(_cards['recommendations']?['items']);

  List<BudgetItem> get budgets => _list(_cards['budgets']?['items'], BudgetItem.fromJson);
  List<BreakdownItem> get breakdown => _list(_cards['breakdown']?['items'], BreakdownItem.fromJson);

  SavingGoal? get savingGoal {
    final g = _cards['saving_goal'];
    return g == null ? null : SavingGoal.fromJson(g);
  }

  bool get isEmpty => (income?.amount ?? 0) == 0 && (expense?.amount ?? 0) == 0;

  static List<String> _strings(dynamic v) => v == null ? const [] : (v as List).cast<String>();
  static List<T> _list<T>(dynamic v, T Function(Map<String, dynamic>) f) =>
      v == null ? <T>[] : (v as List).cast<Map<String, dynamic>>().map(f).toList();
}

class SavingGoal {
  SavingGoal.fromJson(Map<String, dynamic> j)
      : target = Money.fromJson(j['target']),
        saved = Money.fromJson(j['saved']),
        progress = _int(j['progress']),
        achieved = j['achieved'] as bool,
        estimated = j['estimated'] as bool? ?? false;

  final Money target;
  final Money saved;
  final int progress;
  final bool achieved;

  /// true = chưa ghi khoản để dành, số "saved" đang ước tính bằng tiền vào - chi.
  final bool estimated;
}
