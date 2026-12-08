import { signToken, verifyToken } from './auth-token';

const SECRET = 'khoa-bi-mat-chi-dung-cho-test-0123456789';

describe('auth token', () => {
  it('ký rồi kiểm tra lại được', () => {
    const token = signToken({ sub: 'user-1', exp: 2000 }, SECRET);
    expect(verifyToken(token, SECRET, 1999)).toEqual({ sub: 'user-1', exp: 2000 });
  });

  it('hết hạn đúng tại thời điểm exp', () => {
    const token = signToken({ sub: 'user-1', exp: 2000 }, SECRET);
    expect(verifyToken(token, SECRET, 2000)).toBeNull();
  });

  it('sai khóa -> null', () => {
    const token = signToken({ sub: 'user-1', exp: 2000 }, SECRET);
    expect(verifyToken(token, 'khoa-khac-hoan-toan-0123456789-abcdef', 1000)).toBeNull();
  });

  it('sửa payload (đổi userId) -> null', () => {
    const [, sig] = signToken({ sub: 'user-1', exp: 2000 }, SECRET).split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'user-2', exp: 2000 })).toString('base64url');
    expect(verifyToken(`${forged}.${sig}`, SECRET, 1000)).toBeNull();
  });

  it.each([[''], ['abc'], ['a.b.c'], ['....']])('chuỗi rác %j -> null', (t) => {
    expect(verifyToken(t, SECRET, 1000)).toBeNull();
  });
});
