# Finance Assistant

Trợ lý tài chính cá nhân: nhận dữ liệu chi tiêu → chuẩn hóa → phân tích (rule + AI) → insight theo profile từng user.
Quy ước dự án xem trong [CLAUDE.md](./CLAUDE.md).

## Cài đặt

Yêu cầu: Node.js 18+, PostgreSQL 14+.

```bash
npm install                 # tự chạy prisma generate
cp .env.example .env        # rồi sửa DATABASE_URL
npx prisma migrate dev      # tạo bảng
npm test                    # chạy unit test
npm run dev                 # chạy server (http://localhost:3000)
```

## Cấu trúc

```
prisma/
  schema.prisma              # User, FinancialProfile, Transaction (tiền: BigInt, đơn vị đồng)
  migrations/                # migration SQL — không sửa DB bằng tay
src/
  data/                      # ✅ ingest + chuẩn hóa
  logic/                     # ⏳ rule engine (feature sau)
  ai/                        # ⏳ phân loại + insight (mock trước)
  api/                       # ⏳ REST API
  presentation/              # ⏳ template output theo persona
```

## Lớp data (feature 1)

Điểm vào: `TransactionIngestService.ingest(userId, rows)` → trả về `{ received, saved, skippedDuplicates, rejected }`.

| Trường thô    | Chấp nhận | Kết quả |
|---------------|-----------|---------|
| `amount`      | `150000`, `"150.000đ"`, `"VND 150,000"`, `"50k"`, `"1,5tr"`, `"2 tỷ"`, `"-45.000"` | số nguyên dương (đồng) + `direction` |
| `timestamp`   | ISO 8601, `"dd/mm/yyyy[ HH:mm[:ss]]"`, epoch giây/ms | `Date`; không ghi múi giờ thì coi là giờ VN (+07:00) |
| `category`    | `"Ăn uống"`, `"an uong"`, `"FOOD"`, ... | enum `Category`; nhãn lạ/rỗng → `UNCATEGORIZED` |
| `source`      | `MANUAL`, `CSV`, `BANK`, `EWALLET`, `"MoMo"`, `"ngân hàng"`, ... | enum `TransactionSource` |
| `direction`   | `"chi"`, `"thu"`, `expense`, `income`, ... (tùy chọn) | ưu tiên hơn dấu của `amount` |

Quy tắc quan trọng:
- Từ chối số tiền có lẻ đồng (`150000.5`), bằng 0, hoặc định dạng mơ hồ (`1,234.567`).
- Từ chối ngày không tồn tại (`31/02/2026`).
- Lớp data **không** đoán category từ mô tả — việc đó thuộc `logic/` và `ai/`.
- Chống trùng theo `(user, source, externalId)`: trong cùng lô và với dữ liệu đã có trong DB.
