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
public/                      # ✅ trang dashboard (http://localhost:3000/)
src/
  data/                      # ✅ ingest + chuẩn hóa
  logic/                     # ✅ rule engine: tổng hợp tháng, ngân sách, cảnh báo, phân loại từ khóa
  ai/                        # ✅ phân loại + nhận xét theo persona (đang dùng mock)
  api/                       # ✅ REST API (/api/...)
  presentation/              # ✅ tin nhắn chat + thẻ dashboard theo persona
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

## Lớp logic (feature 2)

- `BudgetService.set(userId, category, monthlyLimit)` — user tự đặt hạn mức tháng cho từng category
  (nhận `"FOOD"` hoặc `"Ăn uống"`); đặt lại thì cập nhật. Không cho đặt cho `SALARY`/`UNCATEGORIZED`.
- `MonthlyReportService.getReport(userId, "2026-11")` → `{ summary, budgets, uncategorizedCount }`.

Quy tắc:
- Tháng tính theo **giờ Việt Nam**: giao dịch 23:30 ngày 31/10 thuộc tháng 10.
- Trạng thái ngân sách (so sánh bằng số nguyên, không float):
  `OK` < 80% ≤ `WARNING` ≤ 100% < `EXCEEDED`. Chi đúng bằng hạn mức là WARNING (chạm, chưa vượt).
- Giao dịch `UNCATEGORIZED` được đoán category qua từ khóa trong mô tả (`classify-by-keywords.ts`),
  chỉ trong bộ nhớ khi làm báo cáo, chưa ghi lại DB. Không đoán được thì giữ nguyên để lớp `ai/` xử lý.
- Category có chi tiêu nhưng chưa đặt ngân sách không xuất hiện trong `budgets`.

## REST API (feature 3)

Server chạy ở `http://localhost:3000/api`. Mọi số tiền trả về là số nguyên (đồng).

| Method | Đường dẫn | Body | Kết quả |
|--------|-----------|------|---------|
| GET    | `/api/health` | | `{ status: "ok" }` |
| POST   | `/api/users` | `{ email, name?, persona, monthlyIncome?, monthlySavingGoal? }` | 201 user + profile |
| GET    | `/api/users/:userId` | | user + profile |
| POST   | `/api/users/:userId/transactions` | `{ transactions: [...] }` (tối đa 1000) | 201 `{ received, saved, skippedDuplicates, rejected }` |
| GET    | `/api/users/:userId/budgets` | | `{ budgets: [...] }` |
| PUT    | `/api/users/:userId/budgets/:category` | `{ monthlyLimit }` | ngân sách vừa đặt |
| DELETE | `/api/users/:userId/budgets/:category` | | 204 |
| GET    | `/api/users/:userId/reports/monthly?month=YYYY-MM` | | báo cáo tháng (bỏ trống = tháng này) |
| GET    | `/api/users/:userId/insights/monthly?month=YYYY-MM` | | nhận xét + khuyến nghị theo persona, kèm báo cáo |
| GET    | `/api/users/:userId/insights/monthly/chat?month=YYYY-MM` | | `{ text }` tin nhắn chat ngắn |
| GET    | `/api/users/:userId/insights/monthly/dashboard?month=YYYY-MM` | | `{ cards: [...] }` thẻ cho dashboard |

- `persona`: `OFFICE_WORKER` / `STUDENT` / `SAVER`, hoặc tiếng Việt: "công sở", "sinh viên", "tiết kiệm".
- `:category`: mã enum (`FOOD`) hoặc nhãn tiếng Việt đã encode URL.
- Lỗi trả về `{ statusCode, error, message }`: 400 dữ liệu sai, 404 không tìm thấy, 409 email trùng.
- ⚠️ **Chưa có xác thực**: ai biết `userId` đều gọi được. Phải thêm auth trước khi đưa lên môi trường thật.

Ví dụ (PowerShell):

```powershell
$u = Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/users -ContentType 'application/json' `
  -Body '{"email":"an@example.com","persona":"sinh vien","monthlyIncome":5000000}'
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/users/$($u.id)/transactions" -ContentType 'application/json' `
  -Body '{"transactions":[{"amount":"-45k","description":"Com trua","timestamp":"01/11/2026","source":"MoMo"}]}'
Invoke-RestMethod -Method Put -Uri "http://localhost:3000/api/users/$($u.id)/budgets/FOOD" -ContentType 'application/json' `
  -Body '{"monthlyLimit":2000000}'
Invoke-RestMethod "http://localhost:3000/api/users/$($u.id)/reports/monthly?month=2026-11" | ConvertTo-Json -Depth 5
```

## Lớp ai (feature 4)

`GET /api/users/:userId/insights/monthly` → `{ month, persona, generatedBy, headline, insights, recommendations, report }`.

Luồng: giao dịch → rule từ khóa → **AI phân loại phần còn sót** → tổng hợp + ngân sách → **AI sinh nhận xét** theo profile.

- Provider chọn bằng `AI_PROVIDER` trong `.env`. Hiện chỉ có `mock`; giá trị khác → server dừng khi khởi động, báo lỗi rõ.
- `mock`: nhận xét sinh bằng rule theo persona × category (`persona-tips.ts`), dựa trên số liệu thật. Mock **không** phân loại giao dịch.
- Gửi cho AI: persona, thu nhập, mục tiêu tiết kiệm, số liệu tháng. **Không gửi** email, tên, userId.
- Output AI được kiểm tra (JSON, kiểu, độ dài, category hợp lệ). AI lỗi / sai định dạng / quá 15 giây
  → tự dùng rule thay thế, `generatedBy: "fallback"`. Phân loại AI lỗi → giữ `UNCATEGORIZED`.
- Kết quả phân loại AI chỉ dùng trong bộ nhớ, chưa ghi lại DB → `reports/monthly` (chỉ dùng rule) có thể
  khác `insights/monthly` ở phần chưa phân loại.
- Thêm model thật: viết class kế thừa `AiProvider` (chỉ cần hàm `complete(prompt)` trả văn bản) và thêm vào `createAiProvider`.

## Lớp presentation (feature 5)

Chỉ định dạng, không tính toán lại. Đầu vào: kết quả của lớp ai + tên/thu nhập/mục tiêu của user.

**Chat** (`chat.template.ts`): chào → headline → số liệu chính → ngân sách cần chú ý (tối đa 3) → 1 lời khuyên → kết. Tối đa 1000 ký tự.

**Dashboard** (`dashboard.template.ts`): mảng thẻ JSON để client tự vẽ. Mọi số tiền có cả `amount` (số) và `display` ("2.100.000đ").
Thẻ không có dữ liệu thì bị bỏ (vd chưa đặt ngân sách → không có thẻ `budgets`).
`tone`: `danger` (đỏ) / `warning` (vàng) / `ok` (xanh) / `neutral` (xám). `progress` 0–100 dùng vẽ thanh tiến độ.

| Persona | Giọng chat | Thứ tự thẻ |
|---------|------------|-----------|
| STUDENT | thân mật ("Chào An 👋 ... nè") | headline → budgets → breakdown → summary → saving_goal → recommendations |
| OFFICE_WORKER | gọn, lịch sự | summary → headline → budgets → breakdown → saving_goal → recommendations |
| SAVER | tập trung tiết kiệm, chat luôn có dòng 🎯 tiến độ | saving_goal → summary → budgets → breakdown → headline → recommendations |

## Trang dashboard (feature 6)

Mở `http://localhost:3000/` khi đang chạy `npm run dev`. Dán mã user (`$u.id`), chọn tháng, bấm **Xem báo cáo**.

- HTML/CSS/JS thuần trong `public/`, không cần build. Gọi `/insights/monthly/dashboard` và `/chat`.
- Link có thể lưu lại: `http://localhost:3000/?user=<id>&month=2026-11`. Trang nhớ mã user lần trước (localStorage).
- Thẻ hiển thị theo thứ tự persona do server trả về. Màu trạng thái luôn kèm biểu tượng + chữ ("Đã vượt", "Sắp chạm").
- Có chế độ tối theo cài đặt hệ điều hành; dùng được trên điện thoại.
- Font Be Vietnam Pro tải từ Google Fonts; mất mạng thì dùng font hệ thống.
