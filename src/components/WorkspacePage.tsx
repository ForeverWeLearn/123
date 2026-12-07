import { useCallback, useRef } from 'react';
import { useAnnotationStore } from '../store/useAnnotationStore';
import { renderExportCanvas } from '../utils/canvasRenderer';
import { triggerCanvasDownload } from '../utils/imageLoader';
import { AnnotationCanvas } from './AnnotationCanvas';
import { BottomHud } from './BottomHud';
import { TopHud } from './TopHud';

export function WorkspacePage() {
  const imageElementRef = useRef<HTMLImageElement | null>(null);

  const image = useAnnotationStore((s) => s.image);
  const groups = useAnnotationStore((s) => s.groups);
  const circles = useAnnotationStore((s) => s.circles);
  const tool = useAnnotationStore((s) => s.tool);

  const handleImageElementReady = useCallback((img: HTMLImageElement | null) => {
    imageElementRef.current = img;
  }, []);

  const handleDownload = useCallback(() => {
    const imgEl = imageElementRef.current;
    if (!imgEl || !image) return;

    const exportCanvas = renderExportCanvas(
      imgEl,
      image.width,
      image.height,
      groups,
      circles,
    );
    triggerCanvasDownload(exportCanvas, image.name);
  }, [image, groups, circles]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-canvas">
      <AnnotationCanvas onImageElementReady={handleImageElementReady} />

      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-2 bg-red-600/12 transition-opacity duration-150 ${
          tool === 'delete' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
        <TopHud onDownload={handleDownload} />
        <BottomHud />
      </div>
    </div>
  );
}
