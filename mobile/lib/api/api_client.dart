import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../config.dart';

/// Lỗi gọi API. `status` = 0 nghĩa là lỗi mạng / hết thời gian chờ.
class ApiException implements Exception {
  ApiException(this.status, this.message);

  final int status;
  final String message;

  bool get isNetwork => status == 0;

  @override
  String toString() => message;
}

/// Gọi REST API của server (cùng API mà trang web đang dùng).
class ApiClient {
  ApiClient({http.Client? client, String? baseUrl})
      : _http = client ?? http.Client(),
        _base = baseUrl ?? apiBaseUrl;

  final http.Client _http;
  final String _base;

  /// Token đăng nhập; có thì gửi kèm header Authorization.
  String? token;

  /// Gọi khi server trả 401 trong lúc đang đăng nhập (phiên hết hạn).
  void Function()? onUnauthorized;

  // Server miễn phí trên Render "ngủ" khi không ai dùng; lần đầu có thể mất ~1 phút để thức dậy.
  static const _timeout = Duration(seconds: 90);

  Future<dynamic> get(String path) => _send('GET', path);
  Future<dynamic> post(String path, [Object? body]) => _send('POST', path, body);
  Future<dynamic> patch(String path, Object body) => _send('PATCH', path, body);
  Future<dynamic> delete(String path) => _send('DELETE', path);

  Future<dynamic> _send(String method, String path, [Object? body]) async {
    final request = http.Request(method, Uri.parse('$_base/api$path'))
      ..headers['accept'] = 'application/json';
    if (body != null) {
      request.headers['content-type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    final currentToken = token;
    if (currentToken != null) request.headers['authorization'] = 'Bearer $currentToken';

    final http.Response response;
    try {
      response = await http.Response.fromStream(await _http.send(request).timeout(_timeout));
    } on TimeoutException {
      throw ApiException(0, 'Máy chủ phản hồi quá lâu. Thử lại sau ít phút nhé.');
    } on SocketException {
      throw ApiException(0, 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    } on http.ClientException {
      throw ApiException(0, 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    }

    dynamic data;
    final text = utf8.decode(response.bodyBytes);
    if (text.isNotEmpty) {
      try {
        data = jsonDecode(text);
      } on FormatException {
        data = null; // vd trang lỗi HTML khi server đang khởi động
      }
    }

    if (response.statusCode == 401 && currentToken != null) onUnauthorized?.call();
    if (response.statusCode >= 400) {
      throw ApiException(response.statusCode, _errorMessage(data, response.statusCode));
    }
    return data;
  }

  static String _errorMessage(dynamic data, int status) {
    if (data is Map && data['message'] != null) {
      final message = data['message'];
      return message is List ? message.join('; ') : message.toString();
    }
    if (status >= 500) return 'Máy chủ đang gặp sự cố hoặc đang khởi động. Thử lại sau ít phút nhé.';
    return 'Lỗi $status';
  }
}
