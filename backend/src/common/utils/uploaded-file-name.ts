/**
 * Tên tệp người dùng tải lên (multer, trường originalname), dùng để hiển thị lại: multer đọc tên
 * theo latin1 nên tên tiếng Việt UTF-8 bị vỡ dấu thì đọc lại; bỏ phần thư mục, tối đa 255 ký tự
 */
export function uploadedFileName(name: string, fallback: string): string {
  // Đã có ký tự ngoài latin1 nghĩa là tên đã được đọc đúng UTF-8
  const decoded = [...name].some((char) => char.charCodeAt(0) > 0xff);
  const fixed = decoded ? name : Buffer.from(name, 'latin1').toString('utf8');
  const path = fixed.replace(/\\/g, '/');
  return path.slice(path.lastIndexOf('/') + 1).slice(0, 255) || fallback;
}
