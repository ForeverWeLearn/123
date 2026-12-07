import { useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';
import { useCanvasGestures } from '../hooks/useCanvasGestures';
import { useAnnotationStore } from '../store/useAnnotationStore';
import { renderWorkspaceCanvas } from '../utils/canvasRenderer';

interface AnnotationCanvasProps {
  onImageElementReady: (img: HTMLImageElement | null) => void;
}

export function AnnotationCanvas({ onImageElementReady }: AnnotationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const image = useAnnotationStore((s) => s.image);
  const theme = useAnnotationStore((s) => s.theme);
  const tool = useAnnotationStore((s) => s.tool);
  const groups = useAnnotationStore((s) => s.groups);
  const activeGroupId = useAnnotationStore((s) => s.activeGroupId);
  const circles = useAnnotationStore((s) => s.circles);
  const transform = useAnnotationStore((s) => s.transform);

  const [imageReadyTick, setImageReadyTick] = useState(0);

  const {
    hoveredCircleId,
    draggingCircleId,
    cursorPos,
    clearHover,
    onPointerDown,
    onPointerMove,
    onPointerUpOrCancel,
  } = useCanvasGestures(canvasRef);

  useEffect(() => {
    if (!image) {
      imageRef.current = null;
      onImageElementReady(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      imageRef.current = img;
      onImageElementReady(img);
      setImageReadyTick((t) => t + 1);
    };
    img.src = image.src;

    return () => {
      cancelled = true;
    };
  }, [image, onImageElementReady]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetWidth = Math.max(1, Math.round(rect.width * dpr));
      const targetHeight = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        setImageReadyTick((t) => t + 1);
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const imgEl = imageRef.current;
    if (!canvas || !imgEl || !image) return;

    const frameId = requestAnimationFrame(() => {
      const bg = theme === 'dark' ? '#080808' : '#ebebeb';
      renderWorkspaceCanvas({
        canvas,
        imageElement: imgEl,
        imageWidth: image.width,
        imageHeight: image.height,
        transform,
        groups,
        activeGroupId,
        circles,
        hoveredCircleId,
        draggingCircleId,
        cursorScreenPos: cursorPos,
        tool,
        backgroundColor: bg,
      });
    });

    return () => cancelAnimationFrame(frameId);
  }, [
    image,
    imageReadyTick,
    theme,
    transform,
    groups,
    activeGroupId,
    circles,
    hoveredCircleId,
    draggingCircleId,
    cursorPos,
    tool,
  ]);

  return (
    <>
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUpOrCancel}
        onPointerCancel={onPointerUpOrCancel}
        onPointerLeave={clearHover}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed inset-0 block h-full w-full cursor-none touch-none bg-canvas"
      />

      {tool === 'delete' && cursorPos && (
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0) translate(-50%, -50%)`,
          }}
          className="pointer-events-none fixed left-0 top-0 z-5 flex items-center justify-center size-10 bg-red-600/25 rounded-full"
        >
          <Eraser
            className="h-6 w-6 text-background outline-foreground"
            strokeWidth={2.25}
          />
        </div>
      )}
    </>
  );
}
