/// Địa chỉ server Sổ tiền (không có /api ở cuối).
///
/// Truyền khi chạy:  flutter run --dart-define=API_BASE_URL=https://so-tien-xxxx.onrender.com
/// Mặc định 10.0.2.2:3000 = máy tính của bạn khi nhìn từ máy ảo Android (npm run dev).
const String apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:3000',
);
