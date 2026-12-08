import { hashPassword, passwordProblem, verifyPassword } from './password';

describe('password', () => {
  it('băm rồi kiểm tra đúng / sai', async () => {
    const stored = await hashPassword('mat-khau-123');
    expect(stored).toMatch(/^scrypt\$/);
    expect(stored).not.toContain('mat-khau-123');
    await expect(verifyPassword('mat-khau-123', stored)).resolves.toBe(true);
    await expect(verifyPassword('mat-khau-124', stored)).resolves.toBe(false);
  });

  it('cùng mật khẩu băm 2 lần ra 2 chuỗi khác nhau (salt ngẫu nhiên)', async () => {
    expect(await hashPassword('abcdefgh')).not.toBe(await hashPassword('abcdefgh'));
  });

  it('chuỗi lưu sai định dạng -> false, không ném lỗi', async () => {
    await expect(verifyPassword('x', 'khong-hop-le')).resolves.toBe(false);
    await expect(verifyPassword('x', 'scrypt$YQ==$YQ==')).resolves.toBe(false);
  });

  it.each([
    [undefined, 'bắt buộc'],
    [12345678, 'bắt buộc'],
    ['1234567', 'ít nhất 8'],
    ['x'.repeat(201), 'tối đa 200'],
  ])('passwordProblem(%j) báo lỗi', (input, text) => {
    expect(passwordProblem(input)).toContain(text);
  });

  it('mật khẩu 8 ký tự là hợp lệ', () => {
    expect(passwordProblem('12345678')).toBeNull();
  });
});
