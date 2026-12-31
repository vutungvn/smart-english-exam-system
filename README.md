# Smart English Exam

[![CI](https://github.com/vutungvn/smart-english-exam-system/actions/workflows/ci.yml/badge.svg)](https://github.com/vutungvn/smart-english-exam-system/actions/workflows/ci.yml)

Nền tảng web luyện thi TOEIC đủ 4 kỹ năng (Listening, Reading, Speaking, Writing), dùng AI để chấm bài, phân tích năng lực và gợi ý luyện tập.

## Tính năng

- **Học viên:** làm đề có tính giờ, xem kết quả và tiến độ, nhận phân tích năng lực, bộ luyện tập và chatbot trợ giảng AI.
- **Giáo viên:** quản lý ngân hàng câu hỏi, nhập câu hỏi từ tệp, soạn và xuất bản đề, chấm lại bài Speaking/Writing.
- **Quản trị viên:** quản lý người dùng và phân quyền, duyệt giáo viên, cấu hình hệ thống, theo dõi AI, báo cáo và nhật ký thao tác.

Giao diện có tiếng Việt và tiếng Anh, chế độ sáng và tối.

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Redux Toolkit (RTK Query), Tailwind CSS, shadcn/ui |
| Backend | NestJS 12, TypeScript, Prisma, BullMQ, Socket.IO |
| Dữ liệu | PostgreSQL 16 (pgvector), Redis 7, RustFS (tương thích S3) |
| AI | Google Gemini |
| Hạ tầng | Docker Compose, Nginx, GitHub Actions, AWS EC2 |

## Kiến trúc

```mermaid
flowchart LR
  Browser[Trình duyệt] --> Web[React]
  Web -->|REST, Socket.IO| API[NestJS API]
  API --> DB[(PostgreSQL)]
  API --> Redis[(Redis)]
  API --> S3[(RustFS)]
  API --> AI[Gemini]
```

## Bắt đầu

Yêu cầu: [Node.js](https://nodejs.org) 24 trở lên, [Docker](https://www.docker.com) và [ffmpeg](https://ffmpeg.org) (xử lý bài nói Speaking).

**1. Tải mã nguồn và chạy hạ tầng**

```bash
git clone https://github.com/vutungvn/smart-english-exam-system.git
cd smart-english-exam-system
docker compose -f infra/docker-compose.yml up -d
```

**2. Chạy backend**

```bash
cd backend
npm install
cp .env.example .env      # điền giá trị theo backend/README.md
npx prisma generate
npm run db:migrate
npm run db:seed
npm run dev
```

**3. Chạy frontend** (mở terminal khác, từ thư mục gốc)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

| Dịch vụ | Địa chỉ |
| --- | --- |
| Ứng dụng web | http://localhost:5173 |
| API | http://localhost:3000/api/v1 |
| Swagger | http://localhost:3000/api/docs |
| Giao diện RustFS | http://localhost:9001 |

`db:seed` tạo sẵn ba tài khoản mẫu cho môi trường dev: `admin@gmail.com`, `teacher@gmail.com`, `student@gmail.com`. Mật khẩu nằm trong các file `*.seed.ts` tương ứng ở [backend/prisma/seed](backend/prisma/seed).

## Cấu trúc

```text
backend/     API NestJS, Prisma schema và migration
frontend/    Ứng dụng React
infra/       Docker Compose, Nginx, script deploy và sao lưu
.github/     Workflow CI/CD
```

`backend/` và `frontend/` là hai project npm độc lập, chạy lệnh npm bên trong từng thư mục.

## Tài liệu

- [Backend](backend/README.md): biến môi trường, lệnh, kiểm thử
- [Frontend](frontend/README.md): cấu trúc, lệnh, sinh API client
- [Hạ tầng](infra/README.md): deploy lên AWS EC2, HTTPS, sao lưu

## Đóng góp

1. Tạo nhánh từ `develop`: `feature/SPRINT-<số>-<mô-tả>`.
2. Commit theo [Conventional Commits](https://www.conventionalcommits.org), ví dụ `feat(auth): add login API`.
3. Mở pull request vào `develop`, merge khi CI đã xanh.
