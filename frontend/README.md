# Frontend

Ứng dụng web của Smart English Exam, viết bằng React 19, Vite và TypeScript.

## Bắt đầu

Cần Node.js 24 trở lên và [backend](../backend/README.md) đang chạy ở cổng 3000.

```bash
npm install
cp .env.example .env
npm run dev
```

Mở http://localhost:5173. Vite chuyển tiếp `/api` và `/socket.io` sang `http://localhost:3000`.

## Biến môi trường

| Biến                | Mặc định  | Mô tả                 |
| ------------------- | --------- | --------------------- |
| `VITE_API_BASE_URL` | `/api/v1` | Đường dẫn gốc của API |

## Lệnh

| Lệnh                | Mô tả                             |
| ------------------- | --------------------------------- |
| `npm run dev`       | Chạy môi trường phát triển        |
| `npm run build`     | Kiểm tra kiểu và build ra `dist/` |
| `npm run preview`   | Xem thử bản đã build              |
| `npm run lint`      | Kiểm tra ESLint và Prettier       |
| `npm run format`    | Định dạng code                    |
| `npm run typecheck` | Kiểm tra kiểu TypeScript          |
| `npm test`          | Chạy unit test                    |
| `npm run api:gen`   | Sinh hook RTK Query từ OpenAPI    |

## Cấu trúc

```text
src/
  api/           API client và hook RTK Query
  app/           Router, guard, layout
  components/    Component dùng chung
  features/      Tính năng theo nghiệp vụ (auth, exams, practice, ...)
  hooks/         Hook dùng chung
  i18n/          Đa ngôn ngữ (Việt, Anh)
  lib/           Hàm tiện ích
  store/         Redux store và slice
```

## Cập nhật API client

Khi API của backend thay đổi, chạy từ thư mục gốc của repo:

```bash
cd backend && npm run openapi:export
cd ../frontend && npm run api:gen
```

Không sửa tay `src/api/generated.ts`, file này được sinh tự động.

## Quy ước

- Dữ liệu từ server lấy qua hook RTK Query; Redux slice chỉ giữ trạng thái phía client.
- Access token chỉ giữ trong bộ nhớ, refresh token nằm ở cookie httpOnly.
- Giao diện responsive từ 375px, có đủ trạng thái loading, empty và error.
