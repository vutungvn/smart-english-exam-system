// Đặt giao diện tối, ngôn ngữ của trang trước khi trang vẽ lần đầu để không chớp trắng. Khớp với
// src/lib/theme.ts, src/i18n/language.ts. Để ở tệp riêng (không viết thẳng trong index.html) vì
// Content-Security-Policy của Nginx chặn mọi script nội tuyến (SPRINT-79)
(function () {
  var theme = 'light';
  try {
    theme = localStorage.getItem('theme');
    if (localStorage.getItem('language') === 'en') document.documentElement.lang = 'en';
  } catch {
    // localStorage bị chặn (chế độ riêng tư): dùng giao diện sáng, tiếng Việt
  }
  var dark =
    theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
})();
