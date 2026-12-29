import { z } from 'zod';

// Zod mặc định thử biên dịch schema bằng eval để chạy nhanh hơn; Content-Security-Policy chặn eval nên
// mỗi lần mở trang trình duyệt lại báo một vi phạm (SPRINT-79). Phải chạy trước khi tạo schema đầu tiên:
// main.tsx import tệp này đầu tiên
z.config({ jitless: true });
