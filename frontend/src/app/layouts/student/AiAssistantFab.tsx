import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useAppSelector } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { selectCurrentUser } from '@/store/slice/auth-slice';
import { AssistantRobot } from './AssistantRobot';
import { TYPE_SPEED, TypedText } from './TypedText';

const INTRO = 'Mình là trợ giảng AI của Smart English Exam. Kẹt câu nào cứ hỏi mình nhé!';
const TYPE_START = 250; // chờ bong bóng hiện ra rồi mới chạy chữ
const ASSISTANT_PATH = '/app/assistant';
const WIDTH = 208; // nút "Hỏi trợ giảng AI", khớp w-52
const HEIGHT = 56; // khớp h-14
const ROBOT_HEIGHT = 156; // robot đứng trên nút, khớp h-38 + mt-1
const GREETING_HEIGHT = 108; // bong bóng lời chào phía trên robot
const HIDE_DELAY = 250; // rời chuột chừng này mới ẩn, đủ để rê từ robot lên lời chào
const MARGIN = 24; // khoảng cách tới mép vùng nội dung
const DRAG_THRESHOLD = 6; // di chuyển dưới ngưỡng này vẫn tính là bấm
const STORAGE_KEY = 'smart-english-exam:ai-fab-position';
const GREETING_CLOSED_KEY = 'smart-english-exam:ai-greeting-closed';
const SIDEBAR_WIDTH = 272; // w-68, sidebar cố định từ lg
const TOPBAR_HEIGHT = 80; // h-20

interface Position {
  x: number;
  y: number;
}

// Vùng được phép đặt nút: trong màn hình, không chui dưới sidebar (từ lg) hay đè thanh trên.
// Luôn chừa chỗ phía trên cho robot và lời chào; màn hình quá thấp thì ưu tiên giữ nút
function getBounds() {
  const sidebar = window.matchMedia('(min-width: 1024px)').matches ? SIDEBAR_WIDTH : 0;
  const minX = sidebar + MARGIN;
  const top = TOPBAR_HEIGHT + 16;
  const maxY = Math.max(top, window.innerHeight - HEIGHT - MARGIN);
  return {
    minX,
    maxX: Math.max(minX, window.innerWidth - WIDTH - MARGIN),
    minY: Math.min(maxY, top + ROBOT_HEIGHT + GREETING_HEIGHT),
    maxY,
  };
}

function clampToBounds({ x, y }: Position): Position {
  const { minX, maxX, minY, maxY } = getBounds();
  return {
    x: Math.min(Math.max(x, minX), maxX),
    y: Math.min(Math.max(y, minY), maxY),
  };
}

function isNearLeft(x: number): boolean {
  const { minX, maxX } = getBounds();
  return x < (minX + maxX) / 2;
}

// Thả ra thì trượt vào mép trái/phải gần nhất của vùng nội dung, như bong bóng chat
function snapToEdge({ x, y }: Position): Position {
  const { minX, maxX } = getBounds();
  return clampToBounds({ x: isNearLeft(x) ? minX : maxX, y });
}

// Vị trí chỉ là tiện ích cho từng người xem: localStorage có thể lỗi (chế độ ẩn danh...) thì về góc dưới phải
function loadPosition(): Position {
  const { maxX, maxY } = getBounds();
  const fallback = { x: maxX, y: maxY };
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? 'null',
    ) as Partial<Position> | null;
    if (typeof saved?.x === 'number' && typeof saved.y === 'number') {
      return snapToEdge({ x: saved.x, y: saved.y });
    }
  } catch {
    // bỏ qua, dùng vị trí mặc định
  }
  return fallback;
}

function savePosition(position: Position) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(position));
  } catch {
    // không lưu được thì lần sau về vị trí mặc định
  }
}

// Đóng lời chào thì nhớ tới hết phiên của tab, để không hiện lại mỗi lần tải trang
function isGreetingClosed(): boolean {
  try {
    return sessionStorage.getItem(GREETING_CLOSED_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberGreetingClosed() {
  try {
    sessionStorage.setItem(GREETING_CLOSED_KEY, '1');
  } catch {
    // không lưu được thì lần tải trang sau hiện lại
  }
}

// Tên gọi trong tiếng Việt là từ cuối: "Vũ Thanh Tùng" → "Tùng"
function givenName(fullName: string | undefined): string {
  return fullName?.trim().split(/\s+/).at(-1) ?? '';
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  moved: boolean;
}

/**
 * Trợ giảng AI nổi trên khu vực học viên: robot, bong bóng lời chào và nút "Hỏi trợ giảng AI". Kéo
 * thả nút hoặc robot tới chỗ bất kỳ, thả ra tự bám mép gần nhất và nhớ vị trí. Bấm (không kéo) thì
 * mở trang Trợ giảng AI. Nút X chỉ đóng lời chào,
 * robot vẫn ở lại; rê chuột vào robot thì lời chào hiện lại, rời chuột thì ẩn.
 */
export function AiAssistantFab() {
  const user = useAppSelector(selectCurrentUser);
  const { pathname } = useLocation();
  const [greetingClosed, setGreetingClosed] = useState(isGreetingClosed);
  const [hovered, setHovered] = useState(false); // rê chuột vào robot: tạm hiện lại lời chào đã đóng
  const [position, setPosition] = useState<Position>(loadPosition);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<DragState | null>(null);
  const justDragged = useRef(false);
  const hideTimer = useRef<number | undefined>(undefined);

  // Đổi kích thước cửa sổ (xoay màn hình, thu nhỏ trình duyệt): tính lại từ vị trí đã lưu, để phóng
  // to lại thì nút về đúng chỗ cũ
  useEffect(() => {
    const onResize = () => setPosition(loadPosition());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  // Đang ở trang Trợ giảng AI thì nút không còn tác dụng, chỉ che khung chat
  if (pathname === ASSISTANT_PATH) return null;

  const handlePointerDown = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.button !== 0) return; // chỉ chuột trái / chạm
    justDragged.current = false;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLAnchorElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    state.moved = true;
    setDragging(true);
    setPosition(clampToBounds({ x: state.originX + dx, y: state.originY + dy }));
  };

  const handlePointerEnd = (event: PointerEvent<HTMLAnchorElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!state.moved) return; // chỉ là bấm: để onClick điều hướng bình thường
    justDragged.current = true;
    setDragging(false);
    const snapped = snapToEdge(position);
    setPosition(snapped);
    savePosition(snapped);
  };

  // Kéo xong trình duyệt vẫn bắn sự kiện click: chặn lại để không mở trang
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (justDragged.current) {
      event.preventDefault();
      justDragged.current = false;
    }
  };

  const closeGreeting = () => {
    setGreetingClosed(true);
    setHovered(false);
    rememberGreetingClosed();
  };

  // Chỉ tính chuột: chạm trên điện thoại là để mở trang hoặc kéo, không phải rê
  const showOnHover = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') setHovered(true);
  };
  const keepShown = () => window.clearTimeout(hideTimer.current);
  const hideLater = () => {
    keepShown();
    hideTimer.current = window.setTimeout(() => setHovered(false), HIDE_DELAY);
  };

  // Nút và robot cùng kéo được, cùng mở trang Trợ giảng AI
  const linkProps = {
    to: ASSISTANT_PATH,
    draggable: false,
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerEnd,
    onPointerCancel: handlePointerEnd,
    onClick: handleClick,
  };
  const linkClass = cn(
    'pointer-events-auto touch-none select-none',
    dragging ? 'cursor-grabbing' : 'cursor-grab',
  );
  const greeting = !greetingClosed || hovered;
  const onLeft = isNearLeft(position.x);
  const name = givenName(user?.fullName);
  const hello = name ? `Chào ${name}!` : 'Chào bạn!';

  return (
    // Khung không nhận chuột: khoảng trống quanh robot vẫn bấm được nội dung phía dưới
    <div
      style={{ left: position.x, top: position.y }}
      className={cn(
        'pointer-events-none fixed z-30 h-14 w-52',
        !dragging && 'transition-[left,top] duration-300 ease-out',
      )}
    >
      <div
        onPointerEnter={keepShown}
        onPointerLeave={hideLater}
        className={cn(
          'absolute bottom-full flex w-76 flex-col motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in motion-safe:slide-in-from-bottom-4',
          onLeft ? 'left-0 items-start' : 'right-0 items-end',
        )}
      >
        {greeting && (
          <div
            className={cn(
              'pointer-events-auto relative w-full rounded-2xl motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 border border-skill-speaking/25 bg-card px-4 py-3 pr-7 shadow-card-hover',
              onLeft ? 'rounded-bl-sm' : 'rounded-br-sm',
            )}
          >
            <p className="font-bold text-skill-speaking-ink">
              <TypedText text={hello} delay={TYPE_START} />
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-foreground">
              <TypedText text={INTRO} delay={TYPE_START + hello.length * TYPE_SPEED + 150} />
            </p>
            <button
              type="button"
              onClick={closeGreeting}
              aria-label="Đóng lời chào"
              className="absolute -top-4 -right-3 grid size-9 place-items-center rounded-full border bg-card text-muted-foreground shadow-card-hover transition-colors hover:text-foreground focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        )}
        {/* Trùng đích với nút bên dưới nên bỏ qua khi dùng bàn phím, trình đọc màn hình */}
        <Link
          {...linkProps}
          onPointerEnter={showOnHover}
          tabIndex={-1}
          aria-hidden
          className={cn(linkClass, 'mt-1', onLeft ? 'ml-8' : 'mr-8')}
        >
          <AssistantRobot
            className={cn('h-38 w-auto transition-transform duration-300', dragging && 'rotate-6')}
          />
        </Link>
      </div>

      <Link
        {...linkProps}
        title="Hỏi trợ giảng AI (nhấn giữ để kéo)"
        className={cn(
          linkClass,
          'flex size-full items-center justify-center gap-2.5 rounded-full border bg-card font-semibold text-foreground shadow-card-hover transition hover:border-skill-speaking/40 hover:shadow-xl focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none',
        )}
      >
        <Sparkles aria-hidden className="size-5 text-skill-speaking" />
        Hỏi trợ giảng AI
      </Link>
    </div>
  );
}
