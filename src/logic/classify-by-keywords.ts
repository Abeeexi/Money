import { Category } from '../data/transaction.types';
import { foldVietnamese } from '../data/text.util';
import { LedgerEntry } from './logic.types';

// Phân loại giao dịch UNCATEGORIZED dựa vào từ khóa trong mô tả.
// - So khớp trên chuỗi đã bỏ dấu, theo nguyên từ (word boundary): "pho" không khớp "phong".
// - Thứ tự rule quan trọng: rule đứng trước thắng. Vd "grab food" phải là FOOD, không phải
//   TRANSPORT, nên FOOD đứng trước TRANSPORT; SALARY đứng trước TRANSFER ("chuyen khoan luong").
// - Không khớp rule nào -> giữ UNCATEGORIZED để lớp ai/ xử lý sau.

interface KeywordRule {
  category: Category;
  keywords: string[];
}

export const KEYWORD_RULES: KeywordRule[] = [
  { category: 'SALARY', keywords: ['luong', 'salary', 'thuong tet', 'payroll'] },
  // Để dành: không dùng "tiet kiem" đứng một mình ("combo tiết kiệm" là đi mua sắm)
  {
    category: 'SAVING',
    keywords: ['bo heo', 'nuoi heo', 'de danh', 'gui tiet kiem', 'chuyen tiet kiem', 'tien tiet kiem', 'quy du phong', 'tich luy'],
  },
  {
    category: 'FOOD',
    keywords: [
      'grabfood', 'grab food', 'shopeefood', 'shopee food', 'baemin', 'com', 'pho', 'bun',
      'banh mi', 'tra sua', 'cafe', 'ca phe', 'coffee', 'highlands', 'starbucks', 'phuc long',
      'an sang', 'an trua', 'an toi', 'nha hang', 'an lau', 'quan lau', 'kfc', 'lotteria',
      'jollibee', 'mcdonald', 'di cho', 'bach hoa xanh', 'winmart',
      // Món ăn phổ biến. Tránh từ đứng một mình dễ bắt nhầm: "mi" (mĩ phẩm), "nem" (nệm),
      // "kem" (kem chống nắng), "lau" (lau nhà), "tra" (trả nợ), "nuoc" (tiền nước), "an" (tên An).
      'hu tieu', 'hu tiu', 'mi quang', 'mi tom', 'mi y', 'mi cay', 'mi tron', 'banh canh',
      'banh xeo', 'banh cuon', 'banh trang', 'banh bao', 'banh ngot', 'banh kem', 'banh flan',
      'chao', 'xoi', 'bo kho', 'bit tet', 'bo bit tet', 'goi cuon', 'nem nuong', 'nem ran',
      'nem chua', 'cha gio', 'bot chien', 'ca vien', 'quan oc', 'an oc', 'lau thai', 'lau de',
      'lau nuong', 'nuong', 'ga ran', 'ga nuong', 'pizza', 'sushi', 'buffet', 'burger',
      'hamburger', 'tokbokki', 'kimbap', 'dimsum', 'an vat', 'do an', 'thuc an', 'an uong',
      'an chieu', 'an dem', 'an khuya', 'nhau', 'bia hoi', 'bia tuoi', 'an che', 'che thai',
      'kem tuoi', 'an kem', 'sinh to', 'nuoc ep', 'nuoc mia', 'tra da', 'tra chanh', 'tra dao',
      'the coffee house', 'katinat', 'cong ca phe', 'trung nguyen', 'gong cha', 'tocotoco',
      'mixue', 'pizza hut', 'texas chicken', 'popeyes',
    ],
  },
  {
    category: 'TRANSPORT',
    keywords: [
      'grab', 'xanh sm', 'gojek', 'be bike', 'be car', 'taxi', 'xang', 'petrolimex',
      'gui xe', 've xe', 'vexere', 'metro', 'xe buyt', 'vietjet', 'vietnam airlines',
      'bamboo airways', 've may bay', 'sua xe', 'rua xe',
    ],
  },
  {
    category: 'BILLS',
    keywords: [
      'tien dien', 'evn', 'tien nuoc', 'internet', 'wifi', 'fpt telecom', 'viettel', 'vnpt',
      'mobifone', 'vinaphone', 'nap tien dien thoai', 'nap dt', 'cuoc', 'hoa don',
    ],
  },
  { category: 'HOUSING', keywords: ['tien nha', 'tien tro', 'thue nha', 'phong tro', 'chung cu'] },
  {
    category: 'HEALTH',
    keywords: ['thuoc', 'nha thuoc', 'pharmacity', 'long chau', 'benh vien', 'phong kham', 'kham benh', 'nha khoa'],
  },
  {
    category: 'EDUCATION',
    keywords: ['hoc phi', 'khoa hoc', 'udemy', 'coursera', 'fahasa', 'sach', 'ielts', 'toeic'],
  },
  {
    category: 'ENTERTAINMENT',
    keywords: [
      'netflix', 'spotify', 'youtube premium', 'cgv', 'lotte cinema', 'galaxy cinema',
      'xem phim', 'karaoke', 'steam', 'game', 'du lich', 'khach san', 'concert',
    ],
  },
  {
    category: 'SHOPPING',
    keywords: ['shopee', 'lazada', 'tiki', 'tiktok shop', 'uniqlo', 'quan ao', 'giay', 'my pham', 'sieu thi'],
  },
  { category: 'TRANSFER', keywords: ['chuyen tien', 'chuyen khoan', 'ck', 'tra no', 'cho muon'] },
];

/** Chuẩn hóa mô tả thành " tu1 tu2 ... " để so khớp nguyên từ. */
function tokenize(description: string): string {
  const folded = foldVietnamese(description)
    // Bỏ đuôi tên miền để "netflix.com" không bị hiểu thành từ "com" (cơm)
    .replace(/\.(com|vn|net|org)\b/g, ' ');
  return ` ${folded.replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

export function classifyByDescription(
  description: string | null | undefined,
  rules: KeywordRule[] = KEYWORD_RULES,
): Category | null {
  if (!description) return null;
  const text = tokenize(description);
  if (text.trim() === '') return null;

  for (const rule of rules) {
    if (rule.keywords.some((kw) => text.includes(` ${kw} `))) return rule.category;
  }
  return null;
}

/**
 * Áp rule cho các giao dịch UNCATEGORIZED. Không sửa mảng gốc.
 * Giao dịch đã có category thì giữ nguyên (nhãn từ nguồn được ưu tiên hơn đoán).
 */
export function applyKeywordRules<T extends LedgerEntry>(
  entries: T[],
): { entries: T[]; stillUncategorized: number } {
  let stillUncategorized = 0;
  const result = entries.map((e) => {
    if (e.category !== 'UNCATEGORIZED') return e;
    const guessed = classifyByDescription(e.description);
    if (!guessed) {
      stillUncategorized++;
      return e;
    }
    return { ...e, category: guessed };
  });
  return { entries: result, stillUncategorized };
}
