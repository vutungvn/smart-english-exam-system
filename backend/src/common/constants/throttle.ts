const MINUTE_MS = 60_000;

/**
 * Giới hạn số request mỗi phút, đếm riêng từng route (SPRINT-79). Đã đăng nhập thì đếm theo tài khoản,
 * nên cả lớp dùng chung một địa chỉ mạng không ảnh hưởng nhau; chưa đăng nhập thì đếm theo IP.
 * Route auth có mức riêng, chặt hơn (AUTH_THROTTLE)
 */
export const API_THROTTLE = {
  // Mức chung: thao tác tay, tự động lưu bài và hỏi lại trạng thái đều còn cách rất xa
  default: { limit: 300, ttl: MINUTE_MS },
  // Route công khai: cả phòng máy chung IP cùng mở trang
  public: { limit: 1000, ttl: MINUTE_MS },
  // Tải tệp lên: đọc cả tệp vào bộ nhớ, bài nói còn phải chạy ffmpeg
  upload: { limit: 60, ttl: MINUTE_MS },
  // Gọi AI: ngoài hạn mức theo ngày, chặn gửi dồn dập
  ai: { limit: 30, ttl: MINUTE_MS },
  // Nhập tệp Excel/.zip, xuất báo cáo: tốn CPU và bộ nhớ nhất
  heavy: { limit: 10, ttl: MINUTE_MS },
} satisfies Record<string, { limit: number; ttl: number }>;
