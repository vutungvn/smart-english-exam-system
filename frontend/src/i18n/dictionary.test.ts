// @vitest-environment node
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { en } from './en';

/*
 * Quét mã nguồn để chắc chắn mọi câu tiếng Việt trên giao diện đều có bản dịch tiếng Anh.
 * Thêm chữ mới mà quên dịch thì test này báo đúng câu và đúng file.
 */

// Không phải chữ trên giao diện, hoặc cố ý giữ tiếng Việt
const NOT_TRANSLATED = new Set([
  'Tiếng Việt', // tên ngôn ngữ giữ nguyên ở mọi giao diện
  'Xác minh email tài khoản Smart English Exam', // tiêu đề email thật, dùng để tìm trong hộp thư
  'Đặt lại mật khẩu Smart English Exam',
  'hủy', // so khớp câu lỗi gốc của backend
  'Không tìm thấy phần tử #root',
  'Chỗ trống [{{0}}]', // nội dung đáp án mặc định của R6, lưu vào CSDL
  'Chỗ trống',
]);
// Từ dùng chung cho cả hai ngôn ngữ (tên kỹ năng, dạng đề, sheet trong tệp Excel…)
const SAME_IN_BOTH = new Set(
  [
    '',
    'English',
    'Part',
    'AI',
    'Listening',
    'Reading',
    'Speaking',
    'Writing',
    'CSV',
    'Excel',
  ].concat(
    ['TOEIC Listening & Reading', 'TOEIC Speaking & Writing', 'Speaking & Writing', 'TOEIC LR'],
    ['TOEIC SW', 'LR · 990', 'LR 990', 'SW', 'groups', 'questions', 'media/'],
  ),
);
const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

const sources = import.meta.glob<string>(
  ['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!./en/**', '!../test/**', '!../api/generated.ts'],
  { query: '?raw', import: 'default', eager: true },
);

interface Found {
  file: string;
  text: string;
}

const isTranslated = (text: string) =>
  text in en || numberPattern(text) in en || NOT_TRANSLATED.has(text) || SAME_IN_BOTH.has(text);

/** Giống translateMessage(): mọi số trong câu lỗi đổi thành {{0}}, {{1}}… theo thứ tự */
function numberPattern(text: string) {
  let index = 0;
  return text.replace(/\{\{\d+\}\}|\d+/g, () => `{{${index++}}}`);
}

function insideFunction(node: ts.Node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isFunctionLike(parent)) return true;
  }
  return false;
}

function scan() {
  const messages: Found[] = []; // câu phải có trong từ điển
  const bareJsx: Found[] = []; // chữ viết thẳng trong JSX, quên t()
  const translatedOnLoad: Found[] = []; // t() ngoài hàm: chỉ dịch một lần lúc nạp file, phải dùng msg()

  for (const [file, code] of Object.entries(sources)) {
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

    const visit = (node: ts.Node) => {
      if (ts.isJsxText(node) && VIETNAMESE.test(node.text)) {
        bareJsx.push({ file, text: node.text.trim() });
      } else if (ts.isStringLiteralLike(node)) {
        const call = node.parent;
        const isMessageCall =
          ts.isCallExpression(call) &&
          call.arguments[0] === node &&
          ['t', 'msg'].includes(call.expression.getText(source));
        const context =
          isMessageCall && call.arguments[1]?.getText(source).match(/\bcontext: '(\w+)'/)?.[1];
        if (isMessageCall && call.expression.getText(source) === 't' && !insideFunction(node)) {
          translatedOnLoad.push({ file, text: node.text });
        }
        if (isMessageCall || VIETNAMESE.test(node.text)) {
          messages.push({ file, text: context ? `${node.text}_${context}` : node.text });
        }
      } else if (ts.isTemplateExpression(node)) {
        // Câu Zod ghép số: `Tối đa ${max} ký tự` được tra theo mẫu "Tối đa {{0}} ký tự"
        const text = node.templateSpans.reduce(
          (result, span, index) => `${result}{{${index}}}${span.literal.text}`,
          node.head.text,
        );
        if (VIETNAMESE.test(text)) messages.push({ file, text });
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { messages, bareJsx, translatedOnLoad };
}

const names = (text: string) =>
  [...new Set([...text.matchAll(/\{\{(\w+)/g)].map((match) => match[1]))].sort();

describe('từ điển tiếng Anh', () => {
  const { messages, bareJsx, translatedOnLoad } = scan();

  it('có bản dịch cho mọi câu trong mã nguồn', () => {
    expect(messages.length).toBeGreaterThan(1000); // chắc chắn đã quét được mã nguồn
    const missing = messages.filter(({ text }) => !isTranslated(text));
    expect(missing).toEqual([]);
  });

  it('không còn chữ tiếng Việt viết thẳng trong JSX', () => {
    expect(bareJsx).toEqual([]);
  });

  it('không gọi t() ngoài hàm', () => {
    expect(translatedOnLoad).toEqual([]);
  });

  it('bản dịch không rỗng, không sót tiếng Việt', () => {
    const wrong = Object.entries(en).filter(([, text]) => !text.trim() || VIETNAMESE.test(text));
    expect(wrong).toEqual([]);
  });

  it('bản dịch chỉ dùng tham số có trong câu gốc', () => {
    const wrong = Object.entries(en).filter(([key, text]) =>
      names(text).some((name) => !names(key).includes(name)),
    );
    expect(wrong).toEqual([]);
  });
});
