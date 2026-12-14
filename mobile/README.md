# Sổ tiền — app điện thoại (Flutter)

Gọi cùng REST API với trang web (`../src/api`). Không có logic tài chính trong app: số liệu, nhận xét,
phân loại đều do server tính.

## Chạy

```powershell
cd mobile
flutter pub get
flutter analyze
flutter test

# Dùng server trên Render
flutter run --dart-define=API_BASE_URL=https://<ten-app>.onrender.com

# Dùng server chạy trên laptop (npm run dev ở thư mục gốc) — máy ảo Android thấy laptop là 10.0.2.2
flutter run
```

## Build file cài đặt (APK) để gửi người test

```powershell
flutter build apk --release --dart-define=API_BASE_URL=https://<ten-app>.onrender.com
```
File nằm ở `build\app\outputs\flutter-apk\app-release.apk`.
Lưu ý: bản này đang ký bằng khóa debug — đủ để test, chưa đưa lên CH Play được.

## Cấu trúc `lib/`

- `config.dart` — địa chỉ server (`API_BASE_URL`)
- `format.dart` — định dạng tiền, tháng (hàm thuần, có test)
- `api/` — gọi API, đọc dữ liệu trả về
- `auth/` — đăng nhập, lưu token trong kho bảo mật của điện thoại
- `ui/` — màn hình: đăng nhập, trang chính, ghi nhanh, sửa/xóa giao dịch
