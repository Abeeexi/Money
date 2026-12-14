import 'package:flutter/material.dart';

import 'api/api_client.dart';
import 'auth/auth_controller.dart';
import 'ui/home_screen.dart';
import 'ui/login_screen.dart';
import 'ui/theme.dart';

void main() {
  // Cần trước khi đọc kho bảo mật của điện thoại (trong restore()).
  WidgetsFlutterBinding.ensureInitialized();
  final auth = AuthController(ApiClient())..restore();
  runApp(SoTienApp(auth: auth));
}

class SoTienApp extends StatelessWidget {
  const SoTienApp({super.key, required this.auth});

  final AuthController auth;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Sổ tiền',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: ListenableBuilder(
        listenable: auth,
        builder: (context, _) => switch (auth.status) {
          AuthStatus.loading => const _Splash(),
          AuthStatus.signedOut => LoginScreen(auth: auth),
          AuthStatus.signedIn => HomeScreen(auth: auth),
        },
      ),
    );
  }
}

class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(
        child: Padding(
          padding: EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(),
              SizedBox(height: 16),
              Text('Đang mở sổ…', style: TextStyle(fontWeight: FontWeight.w700)),
              SizedBox(height: 6),
              Text(
                'Lần đầu trong ngày có thể mất khoảng 1 phút để máy chủ khởi động.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.ink2),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
