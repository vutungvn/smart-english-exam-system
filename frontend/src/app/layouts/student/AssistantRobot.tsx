import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/lib/utils';

const LOOK_X = 5; // mắt lệch tối đa theo đơn vị viewBox, để không chạm viền màn hình
const LOOK_Y = 4;
const LOOK_RANGE = 260; // chuột cách robot chừng này px thì mắt nhìn hết cỡ

const STAR = 'M0-7Q1-1 7 0Q1 1 0 7Q-1 1-7 0Q-1-1 0-7Z';
const STARS = [
  { x: 12, y: 24, color: '#fab005', delay: '0s' },
  { x: 150, y: 28, color: '#7950f2', delay: '0.3s' },
  { x: 150, y: 142, color: '#4c6ef5', delay: '0.6s' },
  { x: 8, y: 112, color: '#38d9a9', delay: '0.9s' },
];

const LETTERS = [
  { x: 14, y: 70, text: 'A', color: '#7950f2', delay: '0s' },
  { x: 148, y: 60, text: 'B', color: '#4263eb', delay: '0.5s' },
  { x: 20, y: 34, text: 'C', color: '#12b886', delay: '1s' },
];
const HEART = 'M0 7C-13-2-7-10 0-4C7-10 13-2 0 7Z';

// Mỗi lần rê chuột vào là một hiệu ứng, lần lượt theo thứ tự này
const EFFECTS = ['jump', 'spin', 'dance'] as const;
const EFFECT_LINGER = 400; // rời chuột chừng này mới dừng, để lướt qua nhanh không bị cắt ngang

/**
 * Linh vật robot của trợ giảng AI, vẽ bằng SVG nên nét ở mọi kích thước.
 * - Bình thường: nhấp nhô, quay mặt trái/phải, chớp mắt, vẫy tay, mắt nhìn theo chuột.
 * - Rê chuột, lần lượt: nhảy lên cười híp mắt → xoay một vòng, mắt sao → nhún nhảy, mắt trái tim.
 * Mỗi chuyển động nằm ở một thẻ <g> riêng vì một thẻ chỉ có một transform. Tất cả tắt khi người
 * dùng chọn giảm chuyển động.
 */
export function AssistantRobot({ className }: { className?: string }) {
  const id = useId();
  const fill = (name: string) => `url(#${id}-${name})`;
  const svgRef = useRef<SVGSVGElement>(null);
  const eyesRef = useRef<SVGGElement>(null);

  const hoverCount = useRef(0);
  const effectTimer = useRef<number | undefined>(undefined);
  const [effect, setEffect] = useState<(typeof EFFECTS)[number] | null>(null);

  const startEffect = (event: ReactPointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(effectTimer.current);
    setEffect(EFFECTS[hoverCount.current % EFFECTS.length]);
    hoverCount.current += 1;
  };
  const stopEffect = () => {
    window.clearTimeout(effectTimer.current);
    effectTimer.current = window.setTimeout(() => setEffect(null), EFFECT_LINGER);
  };
  useEffect(() => () => window.clearTimeout(effectTimer.current), []);

  // Mắt nhìn theo chuột: ghi thẳng vào style, không qua state để khỏi render lại mỗi lần di chuột
  useEffect(() => {
    let frame = 0;
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const { clientX, clientY } = event;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = svgRef.current?.getBoundingClientRect();
        if (!box || !eyesRef.current) return;
        const dx = clientX - (box.left + box.width / 2);
        const dy = clientY - (box.top + box.height / 3);
        const scale = 1 / Math.max(LOOK_RANGE, Math.hypot(dx, dy));
        eyesRef.current.style.transform = `translate(${dx * scale * LOOK_X}px, ${dy * scale * LOOK_Y}px)`;
      });
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 160 196"
      overflow="visible"
      aria-hidden
      data-effect={effect ?? undefined}
      onPointerEnter={startEffect}
      onPointerLeave={stopEffect}
      className={className}
    >
      <defs>
        <radialGradient id={`${id}-shell`} cx="0.35" cy="0.2" r="0.95">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#eef1fa" />
          <stop offset="1" stopColor="#b7c1dd" />
        </radialGradient>
        <linearGradient id={`${id}-screen`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#33416b" />
          <stop offset="0.5" stopColor="#17213f" />
          <stop offset="1" stopColor="#0c1329" />
        </linearGradient>
        <linearGradient id={`${id}-violet`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d0a8ff" />
          <stop offset="1" stopColor="#7950f2" />
        </linearGradient>
        <linearGradient id={`${id}-blue`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9bbff" />
          <stop offset="1" stopColor="#4263eb" />
        </linearGradient>
        <radialGradient id={`${id}-shadow`}>
          <stop offset="0" stopColor="#14213d" stopOpacity="0.35" />
          <stop offset="1" stopColor="#14213d" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-face`}>
          <rect x="30" y="35" width="100" height="58" rx="19" />
        </clipPath>
      </defs>

      <ellipse
        cx="80"
        cy="187"
        rx="46"
        ry="8"
        fill={fill('shadow')}
        className="origin-[80px_187px] motion-safe:animate-robot-shadow"
      />

      <g className="origin-[80px_180px] motion-safe:animate-robot-enter">
        <g
          className={cn(
            'origin-[80px_178px]',
            effect === 'jump' && 'motion-safe:animate-robot-jump',
            effect === 'spin' && 'motion-safe:animate-robot-spin',
            effect === 'dance' && 'motion-safe:animate-robot-dance',
          )}
        >
          <g className="motion-safe:animate-robot-float">
            {/* Tay trái đung đưa, tay phải vẫy quanh khớp vai */}
            <g
              className={cn(
                'origin-[50px_122px]',
                effect === 'dance'
                  ? 'motion-safe:animate-robot-cheer'
                  : 'motion-safe:animate-robot-arm',
              )}
            >
              <path
                d="M50 122 Q32 130 31 150"
                stroke="#dfe4f3"
                strokeWidth="13"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="31" cy="154" r="8.5" fill={fill('violet')} />
            </g>
            <g
              className={cn(
                'origin-[112px_124px]',
                effect ? 'motion-safe:animate-robot-wave-fast' : 'motion-safe:animate-robot-wave',
              )}
            >
              <path
                d="M110 124 Q134 124 141 108"
                stroke="#d3daed"
                strokeWidth="13"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="143" cy="104" r="8.5" fill={fill('blue')} />
            </g>

            {/* Thân và bảng trên ngực */}
            <ellipse cx="80" cy="169" rx="19" ry="9" fill={fill('blue')} />
            <rect x="68" y="98" width="24" height="16" rx="6" fill="#5b678f" />
            <path
              d="M80 106c24 0 36 14 36 32 0 20-16 32-36 32s-36-12-36-32c0-18 12-32 36-32Z"
              fill={fill('shell')}
            />
            <g className="[--turn:5px] motion-safe:animate-robot-turn">
              <rect x="61" y="123" width="38" height="25" rx="7" fill={fill('screen')} />
              <text
                x="80"
                y="140.5"
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fill="#66e3ff"
              >
                Aa
              </text>
            </g>

            {/* Đầu nghiêng qua lại quanh cổ */}
            <g className="origin-[80px_100px] motion-safe:animate-robot-head">
              <rect x="78" y="14" width="4" height="16" rx="2" fill="#8c98bd" />
              <circle
                cx="80"
                cy="11"
                r="9"
                fill="#9775fa"
                opacity="0.2"
                className="origin-[80px_11px] motion-safe:animate-robot-glow"
              />
              <circle cx="80" cy="11" r="7" fill={fill('shell')} />
              <circle cx="80" cy="11" r="3.5" fill="#7950f2" />

              <g className="[--turn:-5px] motion-safe:animate-robot-turn">
                <rect x="12" y="48" width="15" height="32" rx="7" fill={fill('violet')} />
                <rect x="133" y="48" width="15" height="32" rx="7" fill={fill('violet')} />
              </g>
              <rect x="20" y="25" width="120" height="78" rx="27" fill={fill('shell')} />
              <g className="[--turn:7px] motion-safe:animate-robot-turn">
                <rect x="30" y="35" width="100" height="58" rx="19" fill={fill('screen')} />

                {/* Vệt sáng lướt qua màn hình */}
                <g clipPath={fill('face')}>
                  <path
                    d="M30 30h26L36 98H10Z"
                    fill="#ffffff"
                    opacity="0.09"
                    className="-translate-x-[70px] motion-safe:animate-robot-sheen"
                  />
                </g>

                {/* Mặt đổi theo hiệu ứng */}
                <g ref={eyesRef} className="transition-transform duration-200 ease-out">
                  {effect === null && (
                    <g
                      fill="#5be7ff"
                      className="origin-[80px_60px] motion-safe:animate-robot-blink"
                    >
                      <ellipse cx="61" cy="60" rx="6.5" ry="9" />
                      <ellipse cx="99" cy="60" rx="6.5" ry="9" />
                    </g>
                  )}
                  {effect === 'jump' && (
                    <path
                      d="M53 63q8-13 16 0M91 63q8-13 16 0"
                      stroke="#5be7ff"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      fill="none"
                    />
                  )}
                  {effect === 'spin' && (
                    <g fill="#ffd43b">
                      <path d={STAR} transform="translate(61 60) scale(1.6)" />
                      <path d={STAR} transform="translate(99 60) scale(1.6)" />
                    </g>
                  )}
                  {effect === 'dance' && (
                    <g fill="#ff6b9d">
                      <path d={HEART} transform="translate(61 61) scale(1.15)" />
                      <path d={HEART} transform="translate(99 61) scale(1.15)" />
                    </g>
                  )}
                  {(effect === 'jump' || effect === 'dance') && (
                    <g fill="#ff8fab" opacity="0.7">
                      <ellipse cx="50" cy="74" rx="6" ry="3.5" />
                      <ellipse cx="110" cy="74" rx="6" ry="3.5" />
                    </g>
                  )}
                  {effect === null || effect === 'jump' ? (
                    <path
                      d="M71 74q9 8 18 0"
                      stroke="#5be7ff"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      fill="none"
                    />
                  ) : (
                    <path d="M71 74h18q-1 11-9 11t-9-11Z" fill="#5be7ff" />
                  )}
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>

      {(effect === 'jump' || effect === 'spin') &&
        STARS.map(({ x, y, color, delay }) => (
          <g key={color} transform={`translate(${x} ${y})`}>
            <path
              d={STAR}
              fill={color}
              style={{ animationDelay: delay }}
              className="origin-[0px_0px] opacity-0 motion-safe:animate-robot-twinkle"
            />
          </g>
        ))}
      {effect === 'dance' &&
        LETTERS.map(({ x, y, text, color, delay }) => (
          <g key={text} transform={`translate(${x} ${y})`}>
            <text
              textAnchor="middle"
              fontSize="17"
              fontWeight="800"
              fill={color}
              style={{ animationDelay: delay }}
              className="origin-[0px_0px] opacity-0 motion-safe:animate-robot-rise"
            >
              {text}
            </text>
          </g>
        ))}
    </svg>
  );
}
