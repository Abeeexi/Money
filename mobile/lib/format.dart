// Định dạng tiền và tháng theo kiểu Việt Nam. Hàm thuần, không phụ thuộc Flutter, để dễ test.

/// 45000 -> "45.000đ", -1200000 -> "−1.200.000đ"
String formatVnd(int amount) {
  final digits = amount.abs().toString();
  final buf = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) buf.write('.');
    buf.write(digits[i]);
  }
  return '${amount < 0 ? '−' : ''}${buf.toString()}đ';
}

/// Đọc số tiền người dùng gõ: "8tr", "2.5tr", "500k", "8.000.000", "8000000". Không hợp lệ -> null.
int? parseAmount(String input) {
  final s = input.trim().toLowerCase().replaceAll(RegExp(r'\s+|đ|vnd'), '');
  if (s.isEmpty) return null;
  final short = RegExp(r'^(\d+(?:[.,]\d+)?)(k|tr|m)$').firstMatch(s);
  if (short != null) {
    final n = double.tryParse(short.group(1)!.replaceAll(',', '.'));
    if (n == null) return null;
    final value = (n * (short.group(2) == 'k' ? 1000 : 1000000)).round();
    return value > 0 ? value : null;
  }
  if (!RegExp(r'^[\d.,]+$').hasMatch(s)) return null;
  final value = int.tryParse(s.replaceAll(RegExp(r'[.,]'), ''));
  return value != null && value > 0 ? value : null;
}

/// Giờ Việt Nam (UTC+7), không phụ thuộc múi giờ của điện thoại.
DateTime toVietnamTime(DateTime t) => t.toUtc().add(const Duration(hours: 7));

/// Tháng hiện tại theo giờ VN, dạng "2026-12".
String currentMonth([DateTime? now]) {
  final vn = toVietnamTime(now ?? DateTime.now());
  return '${vn.year}-${vn.month.toString().padLeft(2, '0')}';
}

/// "2026-12" + 1 -> "2027-01"
String shiftMonth(String month, int delta) {
  final year = int.parse(month.substring(0, 4));
  final m = int.parse(month.substring(5, 7)) - 1 + delta;
  final y = year + (m / 12).floor();
  final mm = m % 12 + 1;
  return '$y-${mm.toString().padLeft(2, '0')}';
}

/// "2026-12" -> "Tháng 12/2026"
String monthTitle(String month) => 'Tháng ${month.substring(5, 7)}/${month.substring(0, 4)}';

/// "03/12 12:15" theo giờ VN
String shortDateTime(DateTime t) {
  final vn = toVietnamTime(t);
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(vn.day)}/${two(vn.month)} ${two(vn.hour)}:${two(vn.minute)}';
}
