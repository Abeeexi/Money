# Tài liệu kỹ thuật — Sổ tiền (Money)

Trợ lý tài chính cá nhân: nhận dữ liệu chi tiêu → chuẩn hóa → phân tích (rule + AI) → insight theo profile từng user.
Quy ước dự án xem trong [CLAUDE.md](../CLAUDE.md).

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
| POST   | `/api/auth/register` | `{ email, password, name?, persona, monthlyIncome?, monthlySavingGoal? }` | 201 `{ token, user }` |
| POST   | `/api/auth/login` | `{ email, password }` | `{ token, user }` |
| GET    | `/api/auth/me` | | user + profile của người đang đăng nhập |
| GET    | `/api/users/:userId` | | user + profile |
| PATCH  | `/api/users/:userId/profile` | `{ name?, persona?, monthlyIncome?, monthlySavingGoal? }` (null = xóa) | user + profile |
| POST   | `/api/users/:userId/transactions` | `{ transactions: [...] }` (tối đa 1000) | 201 `{ received, saved, skippedDuplicates, rejected }` |
| GET    | `/api/users/:userId/transactions?month=YYYY-MM` | | `{ transactions: [...] }` mới nhất trước |
| POST   | `/api/users/:userId/transactions/quick` | `{ text: "45k cơm tấm hôm qua", category? }` | 201 giao dịch + ngân sách nhóm đó + `reply` |
| PATCH  | `/api/users/:userId/transactions/:id` | `{ amount?, direction?, category?, description?, timestamp? }` | giao dịch đã sửa |
| DELETE | `/api/users/:userId/transactions/:id` | | 204 |
| GET    | `/api/users/:userId/budgets` | | `{ budgets: [...] }` |
| PUT    | `/api/users/:userId/budgets/:category` | `{ monthlyLimit }` | ngân sách vừa đặt |
| DELETE | `/api/users/:userId/budgets/:category` | | 204 |
| GET    | `/api/users/:userId/reports/monthly?month=YYYY-MM` | | báo cáo tháng (bỏ trống = tháng này) |
| GET    | `/api/users/:userId/insights/monthly?month=YYYY-MM` | | nhận xét + khuyến nghị theo persona, kèm báo cáo |
| GET    | `/api/users/:userId/insights/monthly/chat?month=YYYY-MM` | | `{ text }` tin nhắn chat ngắn |
| GET    | `/api/users/:userId/insights/monthly/dashboard?month=YYYY-MM` | | `{ cards: [...] }` thẻ cho dashboard |

- `persona`: `OFFICE_WORKER` / `STUDENT` / `SAVER`, hoặc tiếng Việt: "công sở", "sinh viên", "tiết kiệm".
- `:category`: mã enum (`FOOD`) hoặc nhãn tiếng Việt đã encode URL.
- Lỗi trả về `{ statusCode, error, message }`: 400 dữ liệu sai, 401 chưa đăng nhập / sai mật khẩu,
  403 truy cập dữ liệu người khác, 404 không tìm thấy, 409 email trùng.
- Trừ `/api/health`, `/api/auth/register`, `/api/auth/login`: mọi route cần header `Authorization: Bearer <token>`,
  và `:userId` phải là chính người đăng nhập (xem mục Đăng nhập bên dưới).

Ví dụ (PowerShell):

```powershell
$r = Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/auth/register -ContentType 'application/json' `
  -Body '{"email":"an@example.com","password":"mat-khau-123","persona":"sinh vien","monthlyIncome":5000000}'
$h = @{ Authorization = "Bearer $($r.token)" }
$id = $r.user.id
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/users/$id/transactions" -Headers $h -ContentType 'application/json' `
  -Body '{"transactions":[{"amount":"-45k","description":"Com trua","timestamp":"01/11/2026","source":"MoMo"}]}'
Invoke-RestMethod -Method Put -Uri "http://localhost:3000/api/users/$id/budgets/FOOD" -Headers $h -ContentType 'application/json' `
  -Body '{"monthlyLimit":2000000}'
Invoke-RestMethod "http://localhost:3000/api/users/$id/reports/monthly?month=2026-11" -Headers $h | ConvertTo-Json -Depth 5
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

Mở `http://localhost:3000/` khi đang chạy `npm run dev`, đăng nhập (hoặc tạo tài khoản) rồi chọn tháng.

- HTML/CSS/JS thuần trong `public/`, không cần build. Gọi `/insights/monthly/dashboard` và `/chat`.
- Link có thể lưu lại: `http://localhost:3000/?month=2026-11`. Trang nhớ phiên đăng nhập (token trong localStorage, 30 ngày).
- Thẻ hiển thị theo thứ tự persona do server trả về. Màu trạng thái luôn kèm biểu tượng + chữ ("Đã vượt", "Sắp chạm").
- Có chế độ tối theo cài đặt hệ điều hành; dùng được trên điện thoại.
- Font Be Vietnam Pro tải từ Google Fonts; mất mạng thì dùng font hệ thống.

## Nhập liệu trên trang + ghi nhanh (feature 7)

Trang `http://localhost:3000/` theo thiết kế "trò chuyện với trợ lý" (màu xanh mòng két):

- **Ghi nhanh**: gõ như nhắn tin vào ô dưới cùng → trợ lý trả lời đã ghi vào nhóm nào và tình trạng ngân sách.
  Có nút **Đổi nhóm** và **Hoàn tác** ngay trong câu trả lời. Các nút nhóm bên dưới ô dùng để chọn nhóm thay vì tự đoán.
- **Cột bên**: ngân sách (thêm / sửa hạn mức / xóa) và các khoản đã ghi trong tháng (sửa / xóa có xác nhận).
- Nút ‹ › để xem tháng khác. "Đăng xuất" để thoát / đổi tài khoản.

Cách hiểu câu ghi nhanh (`src/logic/quick-entry.ts`):

| Gõ | Hiểu là |
|----|---------|
| `45k cơm tấm` | chi 45.000đ, Ăn uống, bây giờ |
| `200 nghìn tiền điện hôm qua` | chi 200.000đ, Hóa đơn, hôm qua |
| `1,5 tr tiền trọ 01/11` | chi 1.500.000đ, Nhà ở, 01/11 năm nay |
| `5tr lương` | thu 5.000.000đ (nhóm Lương → thu) |
| `+500k mẹ cho` | thu 500.000đ (dấu `+`), chưa phân loại |
| `phở 24 50k` | chi 50.000đ (số có đơn vị được ưu tiên), ghi chú "phở 24" |

Khoản "chưa phân loại" hiện nhóm rule đoán được kèm chữ "(tự đoán)" trong danh sách.

## Đăng nhập (feature 8)

- Email + mật khẩu (tối thiểu 8 ký tự). Mật khẩu băm bằng scrypt (`src/logic/password.ts`), không lưu bản gốc.
- Đăng ký / đăng nhập trả về `token` (HMAC-SHA256, hạn 30 ngày, `src/logic/auth-token.ts`). Server không lưu phiên.
- `AuthGuard` (`src/api/auth.guard.ts`) chặn mọi route theo user: thiếu/sai/hết hạn token → 401;
  `:userId` khác người đăng nhập → 403.
- Sai email hay sai mật khẩu đều trả cùng một thông báo, để không lộ email nào đã đăng ký.
- `AUTH_SECRET` (≥ 32 ký tự) bắt buộc khi `NODE_ENV=production`; dev bỏ trống thì server tạo khóa tạm.
- User tạo trước khi có tính năng này không có mật khẩu → không đăng nhập được, cần tạo tài khoản mới.
- Chưa có: quên mật khẩu, giới hạn số lần đăng nhập sai, đổi mật khẩu.

## Đưa lên mạng (Render + Neon)

Cấu hình sẵn trong `render.yaml`. Khi chạy trên Render: `npm ci --include=dev && npm run build`,
sau đó `npm run start:prod` (= `prisma migrate deploy` rồi bật server).

1. **Đẩy code lên GitHub** (repo private).
2. **Neon** (neon.tech) → tạo project, region Singapore → copy *connection string* (bản **không** pooled,
   có `sslmode=require`).
3. **Render** (render.com) → đăng nhập bằng GitHub → **New → Blueprint** → chọn repo →
   dán connection string vào `DATABASE_URL` → **Apply**. `AUTH_SECRET` được Render tự tạo.
4. Mở link `https://so-tien-xxxx.onrender.com` trên bất kỳ máy / điện thoại nào, tạo tài khoản.

Lưu ý gói miễn phí của Render: không có ai truy cập 15 phút thì server ngủ, lần mở sau chờ ~1 phút.

## Mục tiêu để dành (feature 10)

- Nhóm mới **SAVING ("Để dành")**: ghi nhanh "bỏ heo 500k", "gửi tiết kiệm 2tr" hoặc chọn nút "Để dành".
  Khoản này **không tính vào chi tiêu** (không vào tổng chi, "tiền đi đâu", ngân sách), nhưng trừ vào tiền còn lại:
  `net = thu − chi − để dành`. Không đặt ngân sách cho nhóm này được.
- Tiến độ mục tiêu (`src/logic/saving.ts`): có ghi khoản để dành → tổng các khoản đó; chưa ghi nhưng tháng đã có
  tiền vào → ước tính = tiền vào − chi (`estimated: true`); chưa có gì → 0đ. Không ước tính từ thu nhập khai trong
  hồ sơ (đầu tháng sẽ báo nhầm "đã đạt").
- Trợ lý chỉ nhắc mục tiêu khi đã có số liệu.
- Sửa mục tiêu / thu nhập / tên / kiểu người dùng bất cứ lúc nào: `PATCH /api/users/:userId/profile`,
  nút Cài đặt trên web và app.
