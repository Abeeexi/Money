import { CATEGORIES, Category } from './transaction.types';
import { foldVietnamese } from './text.util';

// Chuẩn hóa NHÃN category từ nguồn (app ngân hàng, ví, file CSV, user nhập) về enum chung.
// Lớp này KHÔNG đoán category từ mô tả giao dịch — đó là việc của logic/ (rule) và ai/.
// Nhãn rỗng hoặc lạ -> UNCATEGORIZED để các lớp sau xử lý.

const ALIASES: Record<string, Category> = {
  // FOOD
  'an uong': 'FOOD', 'an': 'FOOD', 'do an': 'FOOD', 'thuc pham': 'FOOD', 'cafe': 'FOOD',
  'ca phe': 'FOOD', 'food': 'FOOD', 'food & drink': 'FOOD', 'dining': 'FOOD',
  // TRANSPORT
  'di lai': 'TRANSPORT', 'di chuyen': 'TRANSPORT', 'xang xe': 'TRANSPORT', 'xang': 'TRANSPORT',
  'gui xe': 'TRANSPORT', 'transport': 'TRANSPORT', 'transportation': 'TRANSPORT',
  // SHOPPING
  'mua sam': 'SHOPPING', 'shopping': 'SHOPPING', 'quan ao': 'SHOPPING',
  // BILLS
  'hoa don': 'BILLS', 'dien': 'BILLS', 'nuoc': 'BILLS', 'dien nuoc': 'BILLS', 'internet': 'BILLS',
  'dien thoai': 'BILLS', 'bills': 'BILLS', 'utilities': 'BILLS',
  // HOUSING
  'nha o': 'HOUSING', 'tien nha': 'HOUSING', 'tien tro': 'HOUSING', 'thue nha': 'HOUSING',
  'housing': 'HOUSING', 'rent': 'HOUSING',
  // ENTERTAINMENT
  'giai tri': 'ENTERTAINMENT', 'du lich': 'ENTERTAINMENT', 'entertainment': 'ENTERTAINMENT',
  // HEALTH
  'suc khoe': 'HEALTH', 'y te': 'HEALTH', 'thuoc': 'HEALTH', 'health': 'HEALTH',
  // EDUCATION
  'hoc tap': 'EDUCATION', 'giao duc': 'EDUCATION', 'hoc phi': 'EDUCATION', 'education': 'EDUCATION',
  // TRANSFER
  'chuyen khoan': 'TRANSFER', 'chuyen tien': 'TRANSFER', 'transfer': 'TRANSFER',
  // SALARY
  'luong': 'SALARY', 'thu nhap': 'SALARY', 'salary': 'SALARY', 'income': 'SALARY',
  // SAVING
  'de danh': 'SAVING', 'tiet kiem': 'SAVING', 'bo heo': 'SAVING', 'gui tiet kiem': 'SAVING',
  'saving': 'SAVING', 'savings': 'SAVING',
  // OTHER
  'khac': 'OTHER', 'other': 'OTHER', 'others': 'OTHER',
  // UNCATEGORIZED (chọn tường minh "chưa phân loại")
  'chua phan loai': 'UNCATEGORIZED',
};

export function normalizeCategory(raw: unknown): Category {
  if (typeof raw !== 'string') return 'UNCATEGORIZED';
  const key = foldVietnamese(raw);
  if (key === '') return 'UNCATEGORIZED';

  // Đã đúng mã enum (vd client gửi "FOOD" hoặc "food")
  const upper = key.toUpperCase().replace(/ /g, '_');
  if ((CATEGORIES as readonly string[]).includes(upper)) return upper as Category;

  return ALIASES[key] ?? 'UNCATEGORIZED';
}
