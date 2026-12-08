-- Đăng nhập bằng email + mật khẩu. Null với user tạo trước khi có tính năng này.
ALTER TABLE "users" ADD COLUMN "password_hash" TEXT;
