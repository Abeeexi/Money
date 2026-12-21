import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Màu giống bản web: xanh lá – ngọc, tích cực. Đỏ chỉ dùng khi vượt ngân sách.
class AppColors {
  static const primary = Color(0xFF10B26C);
  static const primaryStrong = Color(0xFF0B8F56);
  static const heroFrom = Color(0xFF16C47F);
  static const heroTo = Color(0xFF0AA6A6);
  static const background = Color(0xFFF3FAF6);
  static const ink = Color(0xFF12261D);
  static const ink2 = Color(0xFF5B6F66);
  static const income = Color(0xFF0E9F5F);
  static const sun = Color(0xFFFFC93C);
  static const warning = Color(0xFFF5A524);
  static const danger = Color(0xFFE5484D);
  static const track = Color(0xFFE6EFEA);
}

ThemeData buildTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.primary,
      primary: AppColors.primary,
      surface: Colors.white,
    ),
    scaffoldBackgroundColor: AppColors.background,
  );
  return base.copyWith(
    textTheme: GoogleFonts.beVietnamProTextTheme(base.textTheme).apply(
      bodyColor: AppColors.ink,
      displayColor: AppColors.ink,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(64, 52),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
      ),
    ),
  );
}

/// Nhóm chi tiêu: tên, màu và icon riêng (cùng màu với bản web).
class CategoryStyle {
  const CategoryStyle(this.label, this.color, this.icon);

  final String label;
  final Color color;
  final IconData icon;

  static const Map<String, CategoryStyle> all = {
    'FOOD': CategoryStyle('Ăn uống', Color(0xFFF2711C), Icons.restaurant),
    'TRANSPORT': CategoryStyle('Đi lại', Color(0xFF1C7ED6), Icons.directions_bus),
    'SHOPPING': CategoryStyle('Mua sắm', Color(0xFFE64980), Icons.shopping_bag),
    'BILLS': CategoryStyle('Hóa đơn', Color(0xFF7950F2), Icons.receipt_long),
    'HOUSING': CategoryStyle('Nhà ở', Color(0xFFE8890C), Icons.home),
    'ENTERTAINMENT': CategoryStyle('Giải trí', Color(0xFF15AABF), Icons.sports_esports),
    'HEALTH': CategoryStyle('Sức khỏe', Color(0xFFFA5252), Icons.favorite),
    'EDUCATION': CategoryStyle('Học tập', Color(0xFF4C6EF5), Icons.menu_book),
    'TRANSFER': CategoryStyle('Chuyển khoản', Color(0xFF12B886), Icons.swap_horiz),
    'SALARY': CategoryStyle('Lương, thu nhập', Color(0xFF2FB344), Icons.payments),
    'SAVING': CategoryStyle('Để dành', Color(0xFFD99A00), Icons.savings),
    'OTHER': CategoryStyle('Khác', Color(0xFF868E96), Icons.more_horiz),
    'UNCATEGORIZED': CategoryStyle('Chưa phân loại', Color(0xFFADB5BD), Icons.help_outline),
  };

  static CategoryStyle of(String category) => all[category] ?? all['OTHER']!;
}

/// Ô vuông bo góc chứa icon nhóm, nền nhạt cùng màu.
class CategoryIcon extends StatelessWidget {
  const CategoryIcon(this.category, {super.key, this.size = 40});

  final String category;
  final double size;

  @override
  Widget build(BuildContext context) {
    final style = CategoryStyle.of(category);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: style.color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(size * 0.35),
      ),
      child: Icon(style.icon, color: style.color, size: size * 0.5),
    );
  }
}

/// Thẻ trắng bo góc dùng chung.
class AppCard extends StatelessWidget {
  const AppCard({super.key, required this.child, this.padding = const EdgeInsets.all(18)});

  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        boxShadow: const [BoxShadow(color: Color(0x0F12261D), blurRadius: 24, offset: Offset(0, 8))],
      ),
      child: child,
    );
  }
}

Color statusColor(String status) => switch (status) {
      'EXCEEDED' => AppColors.danger,
      'WARNING' => AppColors.warning,
      _ => AppColors.primary,
    };

String statusText(String status) => switch (status) {
      'EXCEEDED' => 'đã vượt',
      'WARNING' => 'sắp chạm',
      _ => 'trong hạn mức',
    };
