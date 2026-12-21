import 'package:flutter_test/flutter_test.dart';
import 'package:so_tien/api/models.dart';
import 'package:so_tien/format.dart';

void main() {
  group('formatVnd', () {
    test('thêm dấu chấm hàng nghìn', () {
      expect(formatVnd(0), '0đ');
      expect(formatVnd(45000), '45.000đ');
      expect(formatVnd(15000000), '15.000.000đ');
      expect(formatVnd(-1200000), '−1.200.000đ');
    });
  });

  group('parseAmount', () {
    test('hiểu các cách gõ quen thuộc', () {
      expect(parseAmount('8tr'), 8000000);
      expect(parseAmount('2.5tr'), 2500000);
      expect(parseAmount('2,5 tr'), 2500000);
      expect(parseAmount('500k'), 500000);
      expect(parseAmount('8.000.000'), 8000000);
      expect(parseAmount('8000000đ'), 8000000);
    });

    test('không hợp lệ -> null', () {
      expect(parseAmount(''), isNull);
      expect(parseAmount('abc'), isNull);
      expect(parseAmount('0'), isNull);
      expect(parseAmount('-5k'), isNull);
    });
  });

  group('tháng', () {
    test('tháng hiện tại theo giờ Việt Nam', () {
      // 31/12 lúc 20:00 UTC = 01/01 năm sau lúc 03:00 giờ VN
      expect(currentMonth(DateTime.utc(2026, 12, 31, 20)), '2027-01');
    });

    test('lùi / tiến qua năm', () {
      expect(shiftMonth('2026-12', 1), '2027-01');
      expect(shiftMonth('2026-01', -1), '2025-12');
      expect(shiftMonth('2026-06', 0), '2026-06');
    });

    test('hiển thị', () {
      expect(monthTitle('2026-12'), 'Tháng 12/2026');
      expect(shortDateTime(DateTime.utc(2026, 12, 3, 5, 15)), '03/12 12:15');
    });
  });

  group('Transaction', () {
    Map<String, dynamic> json({String category = 'UNCATEGORIZED', String direction = 'EXPENSE', String? suggested}) => {
          'id': 't1',
          'amount': 75000,
          'direction': direction,
          'category': category,
          'description': 'ăn hủ tiếu',
          'occurredAt': '2026-12-09T05:00:00.000Z',
          'source': 'MANUAL',
          'suggestedCategory': suggested,
        };

    test('chưa phân loại nhưng server đoán được -> hiện nhóm đoán', () {
      expect(Transaction.fromJson(json(suggested: 'FOOD')).shownCategory, 'FOOD');
    });

    test('thu nhập chưa phân loại -> hiện như thu nhập', () {
      expect(Transaction.fromJson(json(direction: 'INCOME')).shownCategory, 'SALARY');
    });

    test('đã có nhóm -> giữ nguyên', () {
      final t = Transaction.fromJson(json(category: 'TRANSPORT', suggested: 'FOOD'));
      expect(t.shownCategory, 'TRANSPORT');
      expect(t.isIncome, isFalse);
    });
  });

  group('Dashboard: để dành', () {
    Map<String, dynamic> money(int a) => {'amount': a, 'display': formatVnd(a)};

    test('đọc khoản để dành và cờ ước tính của mục tiêu', () {
      final d = Dashboard.fromJson({
        'month': '2026-12',
        'cards': [
          {'type': 'summary', 'income': money(15000000), 'expense': money(45000), 'saved': money(2500000), 'net': money(12455000)},
          {
            'type': 'saving_goal',
            'target': money(3000000),
            'saved': money(2500000),
            'progress': 83,
            'achieved': false,
            'estimated': false,
          },
        ],
      });
      expect(d.saved?.amount, 2500000);
      expect(d.savingGoal?.estimated, isFalse);
      expect(d.savingGoal?.progress, 83);
    });

    test('server cũ không có trường mới -> không lỗi', () {
      final d = Dashboard.fromJson({
        'month': '2026-12',
        'cards': [
          {'type': 'summary', 'income': money(0), 'expense': money(0), 'net': money(0)},
          {'type': 'saving_goal', 'target': money(1000000), 'saved': money(0), 'progress': 0, 'achieved': false},
        ],
      });
      expect(d.saved, isNull);
      expect(d.savingGoal?.estimated, isFalse);
    });
  });
}
