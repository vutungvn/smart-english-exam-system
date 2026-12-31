import { useEffect, useState } from 'react';

/**
 * Vùng còn nhìn thấy khi bàn phím điện thoại mở. iOS không thu nhỏ trang khi hiện bàn phím nên khung
 * toàn màn hình phải tự co theo vùng này, nếu không ô nhập bị che
 */
export function useVisualViewport(enabled: boolean): { top: number; height: number } | null {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;
    const update = () => setArea({ top: viewport.offsetTop, height: viewport.height });
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, [enabled]);
  return enabled ? area : null;
}
