import { useRef, type TouchEvent } from "react";

export function swipeDirection(dx: number, dy: number): -1 | 1 | null {
  if (Math.abs(dx) < 45 || Math.abs(dx) <= 1.5 * Math.abs(dy)) return null;
  return dx < 0 ? 1 : -1;
}

export function usePhotoSwipe(navigate: (direction: -1 | 1) => void, enabled: boolean) {
  const start = useRef<{ id: number; x: number; y: number; target: HTMLElement } | null>(null);

  function onTouchStart(event: TouchEvent<HTMLElement>) {
    start.current = null;
    if (!enabled || event.touches.length !== 1 ||
        (event.target instanceof Element && event.target.closest("a, button, input, video"))) return;
    const touch = event.touches[0];
    start.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY, target: event.currentTarget };
  }

  function onTouchMove(event: TouchEvent<HTMLElement>) {
    if (event.touches.length !== 1) start.current = null;
  }

  function onTouchEnd(event: TouchEvent<HTMLElement>) {
    const gesture = start.current;
    start.current = null;
    if (!enabled || !gesture || gesture.target !== event.currentTarget ||
        event.touches.length !== 0 || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    if (touch.identifier !== gesture.id) return;
    const direction = swipeDirection(touch.clientX - gesture.x, touch.clientY - gesture.y);
    if (direction !== null) navigate(direction);
  }

  return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: () => { start.current = null; } };
}
