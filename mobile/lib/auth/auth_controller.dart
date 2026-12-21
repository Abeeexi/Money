import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../api/api_client.dart';
import '../api/models.dart';

enum AuthStatus { loading, signedOut, signedIn }

/// Giữ trạng thái đăng nhập. Token được lưu trong kho bảo mật của điện thoại (Keystore).
class AuthController extends ChangeNotifier {
  AuthController(this.api, {FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage() {
    api.onUnauthorized = () => signOut(message: 'Phiên đăng nhập đã hết hạn. Đăng nhập lại nhé.');
  }

  final ApiClient api;
  final FlutterSecureStorage _storage;
  static const _tokenKey = 'so_tien_token';

  AuthStatus status = AuthStatus.loading;
  AppUser? user;

  /// Thông báo hiện ở màn hình đăng nhập (vd phiên hết hạn, mất mạng).
  String? message;

  /// Mở lại phiên cũ nếu đã đăng nhập trước đó.
  Future<void> restore() async {
    final saved = await _storage.read(key: _tokenKey);
    if (saved == null) {
      _set(AuthStatus.signedOut);
      return;
    }
    api.token = saved;
    try {
      user = AppUser.fromJson(await api.get('/auth/me') as Map<String, dynamic>);
      _set(AuthStatus.signedIn);
    } on ApiException catch (e) {
      if (e.isNetwork) {
        // Mất mạng: giữ token đã lưu, lần mở sau vào thẳng được.
        api.token = null;
        message = e.message;
        _set(AuthStatus.signedOut);
      } else {
        await signOut();
      }
    }
  }

  Future<void> login(String email, String password) async {
    await _start(await api.post('/auth/login', {'email': email, 'password': password}));
  }

  Future<void> register(Map<String, Object?> body) async {
    await _start(await api.post('/auth/register', body));
  }

  /// Sửa hồ sơ (tên, kiểu người dùng, thu nhập, mục tiêu để dành). Gửi null để xóa một giá trị.
  Future<void> updateProfile(Map<String, Object?> patch) async {
    final current = user;
    if (current == null) return;
    final data = await api.patch('/users/${current.id}/profile', patch) as Map<String, dynamic>;
    user = AppUser.fromJson(data);
    notifyListeners();
  }

  Future<void> signOut({String? message}) async {
    api.token = null;
    user = null;
    this.message = message;
    await _storage.delete(key: _tokenKey);
    _set(AuthStatus.signedOut);
  }

  Future<void> _start(dynamic result) async {
    final data = result as Map<String, dynamic>;
    final token = data['token'] as String;
    api.token = token;
    await _storage.write(key: _tokenKey, value: token);
    user = AppUser.fromJson(data['user'] as Map<String, dynamic>);
    message = null;
    _set(AuthStatus.signedIn);
  }

  void _set(AuthStatus s) {
    status = s;
    notifyListeners();
  }
}
