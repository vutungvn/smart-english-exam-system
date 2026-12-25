// Họa tiết đường tròn mảnh trên banner gradient (theo Stitch: Trang chủ, Kết quả bài làm).
// Đặt trong phần tử cha có `relative overflow-hidden`; nội dung phía sau cần `relative` để nằm trên.
export function BannerPattern() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 800 320"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      stroke="white"
      className="pointer-events-none absolute inset-0 size-full opacity-15"
    >
      <circle cx="680" cy="40" r="140" strokeWidth="1.5" />
      <circle cx="680" cy="40" r="95" />
      <circle cx="120" cy="290" r="110" strokeWidth="1.5" />
      <path d="M380 0L460 320" strokeDasharray="6 6" />
      <path d="M440 0L520 320" />
    </svg>
  );
}
