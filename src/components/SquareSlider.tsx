import { useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';

interface SquareSliderProps {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  className?: string;
}

export function SquareSlider({
  min,
  max,
  step,
  value,
  onChange,
  ariaLabel,
  className = '',
}: SquareSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;

  const updateFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;

    const rawRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const rawValue = min + rawRatio * (max - min);
    const snapped = Math.round((rawValue - min) / step) * step + min;
    const clamped = Math.max(min, Math.min(max, Number(snapped.toFixed(6))));
    onChange(clamped);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    event.stopPropagation();
    updateFromClientX(event.clientX);
  };

  const handlePointerUpOrCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next = value;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      next = value + step;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      next = value - step;
    } else if (event.key === 'Home') {
      next = min;
    } else if (event.key === 'End') {
      next = max;
    } else {
      return;
    }
    event.preventDefault();
    onChange(Math.max(min, Math.min(max, next)));
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      className={`slider-hitbox ${className}`}
    >
      <div ref={trackRef} className="slider-track">
        <div className="slider-fill" style={{ width: `${ratio * 100}%` }} />
        <div className="slider-thumb" style={{ left: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}
