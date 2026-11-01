# CLAUDE.md

## 1. Sản phẩm là gì
Trợ lý tài chính cá nhân: nhận dữ liệu chi tiêu của user → phân tích bằng
model AI + rule logic → trả về insight và khuyến nghị phù hợp với từng user.
KHÔNG dùng n8n hay workflow builder bên ngoài. Toàn bộ orchestration nằm trong code.

## 2. Đối tượng & output
- Người dùng phổ thông, không rành kỹ thuật, muốn biết "tiền mình đi đâu, có đáng lo không".
- Output phải phù hợp ngữ cảnh từng user (dân công sở, sinh viên, người tiết kiệm),
  dựa trên "profile tài chính" lưu trong DB — không sinh câu trả lời chung chung.

## 3. Kiến trúc (tách lớp rõ)
- `data/`     – ingest dữ liệu thô, làm sạch, chuẩn hóa (transaction: ID, số tiền
                VND, category, timestamp, nguồn).
- `logic/`    – rule engine: phân loại chi tiêu, ngân sách theo category,
                cảnh báo vượt hạn mức.
- `ai/`       – gọi model để phân loại tự động và sinh insight/khuyến nghị.
                Prompt phải nhận profile user làm context.
- `api/`      – REST API cho client gọi vào.
- `presentation/` – template output theo persona (text ngắn cho chat,
                báo cáo/thẻ trực quan cho dashboard).

## 4. Tech stack
- Runtime: Node.js 18+ (TypeScript).
- Framework: NestJS.
- DB: PostgreSQL (transaction, user, profile tài chính). Redis nếu cần cache.
- ORM/migration: Prisma.
- Testing: Jest — unit test cho logic, integration test cho API.
- Git: dùng nhánh feature, commit message rõ nghĩa.
- AI: dùng interface + bản mock trước, chọn model thật sau.

## 5. Quy ước
- Mọi số tiền dùng VND, lưu dạng integer (đồng), không dùng float.
  DB dùng BigInt; trong code là `number` nguyên (an toàn tới Number.MAX_SAFE_INTEGER).
- Tất cả category/time phải chuẩn hóa ở lớp data trước khi vào logic/AI.
- Không hardcode API key — dùng `.env`.
- Viết code ngắn gọn, tách hàm nhỏ, có test cho logic tài chính (dễ sai).
- Schema & migration phải đi kèm, không sửa DB bằng tay.

## 6. Lệnh thường dùng
- Cài: `npm install`
- Chạy dev: `npm run dev`
- Test: `npm test`
- Migrate DB: `npx prisma migrate dev`

## 7. Workflow làm việc
1. Làm từng feature nhỏ một, không code nhiều thứ cùng lúc.
2. Trước khi code phải đọc lại SCOPE.md / README để đúng scope.
3. Viết test trước hoặc ngay sau khi code phần logic.
4. Khi xong một phần, tóm tắt thay đổi để PO review.
5. Không tự ý mở rộng scope ngoài yêu cầu.
