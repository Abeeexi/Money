import { applyKeywordRules, classifyByDescription } from './classify-by-keywords';
import { entry } from './test-helpers';

describe('classifyByDescription', () => {
  it.each([
    ['Cơm trưa văn phòng', 'FOOD'],
    ['Phở bò Thìn', 'FOOD'],
    ['GrabFood - Bún chả', 'FOOD'],
    ['Grab food tối', 'FOOD'], // FOOD phải thắng TRANSPORT
    ['Highlands Coffee', 'FOOD'],
    ['Grab đi làm', 'TRANSPORT'],
    ['Đổ xăng', 'TRANSPORT'],
    ['Vé máy bay Vietjet', 'TRANSPORT'],
    ['Tiền điện tháng 10', 'BILLS'],
    ['Thanh toán EVN', 'BILLS'],
    ['Cước internet FPT Telecom', 'BILLS'],
    ['Tiền trọ tháng 11', 'HOUSING'],
    ['Nhà thuốc Long Châu', 'HEALTH'],
    ['Học phí kỳ 1', 'EDUCATION'],
    ['Netflix.com', 'ENTERTAINMENT'], // ".com" không bị hiểu là "cơm"
    ['Đơn hàng Shopee', 'SHOPPING'],
    ['Chuyển khoản lương T10', 'SALARY'], // SALARY phải thắng TRANSFER
    ['CK cho mẹ', 'TRANSFER'],
    // Để dành
    ['Bỏ heo', 'SAVING'],
    ['Gửi tiết kiệm tháng 12', 'SAVING'],
    ['Để dành mua laptop', 'SAVING'],
    ['Combo tiết kiệm Shopee', 'SHOPPING'], // "tiết kiệm" đứng một mình không phải để dành
    // Món ăn bổ sung
    ['ăn hủ tiếu', 'FOOD'],
    ['Hủ tíu Nam Vang', 'FOOD'],
    ['Mì Quảng', 'FOOD'],
    ['Bánh xèo', 'FOOD'],
    ['Xôi sáng', 'FOOD'],
    ['Đồ ăn vặt', 'FOOD'],
    ['Đi nhậu với team', 'FOOD'],
    ['Trà đá', 'FOOD'],
    ['Katinat', 'FOOD'],
    // Không được bắt nhầm sang FOOD
    ['Tiền nước tháng 12', 'BILLS'],
    ['Trả nợ Minh', 'TRANSFER'],
    ['Chuyển tiền cho An', 'TRANSFER'],
  ])('%p -> %s', (desc, expected) => {
    expect(classifyByDescription(desc)).toBe(expected);
  });

  it.each([
    ['Kem chống nắng'], // "kem" đứng một mình không phải đồ ăn
    ['Mua nệm'], // "nem" (nệm) không phải nem rán
    ['Mĩ phẩm'], // "mi" không phải mì
    ['Phòng gym'], // "phong" không được khớp nhầm "pho"
    ['Combo quà tặng'], // "combo" không được khớp nhầm "com"
    ['abc xyz'],
    [''],
    ['   '],
    [null],
    [undefined],
  ])('%p -> null', (desc) => {
    expect(classifyByDescription(desc)).toBeNull();
  });
});

describe('applyKeywordRules', () => {
  it('chỉ phân loại giao dịch UNCATEGORIZED, giữ nguyên nhãn có sẵn', () => {
    const rows = [
      entry(45_000, 'UNCATEGORIZED', '2026-11-01T12:00:00+07:00', 'EXPENSE', 'Cơm trưa'),
      entry(50_000, 'SHOPPING', '2026-11-01T12:00:00+07:00', 'EXPENSE', 'Cơm trưa'), // nhãn nguồn thắng
      entry(70_000, 'UNCATEGORIZED', '2026-11-01T12:00:00+07:00', 'EXPENSE', 'mua gì đó'),
      entry(80_000, 'UNCATEGORIZED', '2026-11-01T12:00:00+07:00', 'EXPENSE', null),
    ];
    const { entries, stillUncategorized } = applyKeywordRules(rows);

    expect(entries.map((e) => e.category)).toEqual(['FOOD', 'SHOPPING', 'UNCATEGORIZED', 'UNCATEGORIZED']);
    expect(stillUncategorized).toBe(2);
  });

  it('không sửa mảng gốc', () => {
    const rows = [entry(45_000, 'UNCATEGORIZED', '2026-11-01T12:00:00+07:00', 'EXPENSE', 'Cơm trưa')];
    applyKeywordRules(rows);
    expect(rows[0].category).toBe('UNCATEGORIZED');
  });
});
