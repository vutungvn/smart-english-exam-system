# Backend

REST API của Smart English Exam, viết bằng NestJS 12, Prisma và PostgreSQL.

## Bắt đầu

Cần Node.js 24 trở lên, ffmpeg và [hạ tầng Docker](../README.md#bắt-đầu) đang chạy.

```bash
npm install
cp .env.example .env      # điền giá trị theo bảng bên dưới
npx prisma generate
npm run db:migrate
npm run db:seed
npm run dev
```

- API: http://localhost:3000/api/v1
- Swagger: http://localhost:3000/api/docs (tắt ở production)

## Biến môi trường

`.env.example` đã có sẵn giá trị khớp với hạ tầng Docker ở local. Bạn chỉ cần điền:

| Biến                                       | Giá trị                                                    |
| ------------------------------------------ | ---------------------------------------------------------- |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`  | Bắt buộc. Hai chuỗi ngẫu nhiên khác nhau, ít nhất 32 ký tự |
| `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`      | Địa chỉ Gmail và App Password, cần để gửi email            |
| `GEMINI_API_KEY`                           | Để trống thì dùng AI giả lập với dữ liệu mẫu               |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Để trống thì tắt đăng nhập bằng Google                     |

Danh sách đầy đủ và quy tắc kiểm tra: [src/config/env.schema.ts](src/config/env.schema.ts).

## Lệnh

| Lệnh                     | Mô tả                                        |
| ------------------------ | -------------------------------------------- |
| `npm run dev`            | Chạy API, tự tải lại khi sửa code            |
| `npm run build`          | Build ra `dist/`                             |
| `npm run start:prod`     | Chạy bản đã build                            |
| `npm run lint`           | Kiểm tra ESLint và Prettier                  |
| `npm run format`         | Định dạng code                               |
| `npm run typecheck`      | Kiểm tra kiểu TypeScript                     |
| `npm run db:migrate`     | Tạo và áp dụng migration                     |
| `npm run db:seed`        | Nạp dữ liệu ban đầu, chạy lại nhiều lần được |
| `npm run openapi:export` | Xuất `openapi.json` cho frontend             |

## Kiểm thử

```bash
npm test                  # unit test
npm run test:e2e          # e2e test
npm run test:e2e:cov      # e2e test kèm coverage
```

Test e2e cần file `.env.test` và hạ tầng Docker đang chạy. Tạo file này theo bước "Tạo .env.test" trong [ci.yml](../.github/workflows/ci.yml), với `DATABASE_URL` trỏ tới `smart_exam_test`. Database này bị xóa sạch mỗi lần chạy test.

## Cấu trúc

```text
prisma/          Schema, migration, seed
src/
  common/        Guard, filter, interceptor, mã lỗi dùng chung
  config/        Kiểm tra biến môi trường
  infra/         Prisma, Redis, kho tệp, email, AI, audit
  modules/       Module nghiệp vụ (auth, exams, attempts, ...)
test/            Test e2e
perf/            Kịch bản đo hiệu năng (k6)
```

## Quy ước

- Mọi route cần JWT, trừ route gắn `@Public()`. Quyền sở hữu tài nguyên kiểm tra trong service.
- Phản hồi thành công: `{ success, status, data, meta }`.
- Phản hồi lỗi: `{ success, status, error: { code, message, details } }`.
- Project dùng ESM: import tương đối phải có đuôi `.js`.
- Không sửa migration đã áp dụng, hãy tạo migration mới.
