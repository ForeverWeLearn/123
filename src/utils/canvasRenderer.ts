import type {
  AnnotationCircle,
  AnnotationGroup,
  CameraTransform,
  Point,
  ToolMode,
} from '../types/annotation';
import { getGroupCircleImageRadius, screenToImagePoint } from './geometry';

export function buildCircleIndexMap(circles: AnnotationCircle[]): Map<string, number> {
  const groupCounters = new Map<string, number>();
  const indexMap = new Map<string, number>();

  for (const circle of circles) {
    const nextIndex = (groupCounters.get(circle.groupId) ?? 0) + 1;
    groupCounters.set(circle.groupId, nextIndex);
    indexMap.set(circle.id, nextIndex);
  }

  return indexMap;
}

export function buildGroupCountMap(circles: AnnotationCircle[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const circle of circles) {
    counts.set(circle.groupId, (counts.get(circle.groupId) ?? 0) + 1);
  }
  return counts;
}

interface DrawCirclesOptions {
  ctx: CanvasRenderingContext2D;
  imageWidth: number;
  imageHeight: number;
  groups: AnnotationGroup[];
  circles: AnnotationCircle[];
  hoveredCircleId: string | null;
  draggingCircleId: string | null;
  tool: ToolMode;
  scale: number;
}

function drawAnnotationCircles({
  ctx,
  imageWidth,
  imageHeight,
  groups,
  circles,
  hoveredCircleId,
  draggingCircleId,
  tool,
  scale,
}: DrawCirclesOptions): void {
  const groupMap = new Map<string, AnnotationGroup>(groups.map((g) => [g.id, g]));
  const indexMap = buildCircleIndexMap(circles);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const circle of circles) {
    const group = groupMap.get(circle.groupId);
    if (!group) continue;

    const radius = getGroupCircleImageRadius(imageWidth, imageHeight, group.radiusRatio);
    const borderWidth = Math.max(1.2, radius * 0.12);
    const fontSize = Math.max(8, Math.round(radius * 0.92));

    const index = indexMap.get(circle.id) ?? 1;
    const isHovered = circle.id === hoveredCircleId;
    const isDragging = circle.id === draggingCircleId;
    const isDeleteHover = tool === 'delete' && isHovered;

    ctx.save();
    ctx.beginPath();
    ctx.arc(circle.x, circle.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = isDeleteHover ? '#dc2626' : group.color;
    ctx.fill();

    // High-contrast ring so markers stay sharp against bright or dark photo regions
    ctx.lineWidth = isDragging || isHovered ? borderWidth * 1.45 : borderWidth;
    ctx.strokeStyle = isDeleteHover
      ? '#ffffff'
      : group.textColor === '#ffffff'
        ? '#ffffff'
        : '#0a0a0a';
    ctx.stroke();

    if (isDragging) {
      ctx.beginPath();
      ctx.arc(circle.x, circle.y, radius + Math.max(3, 4 / scale), 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1, 1.5 / scale);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    const label = isDeleteHover ? '×' : String(index);
    ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillStyle = isDeleteHover ? '#ffffff' : group.textColor;
    ctx.fillText(label, circle.x, circle.y + fontSize * 0.04);
    ctx.restore();
  }
}

export interface RenderWorkspaceOptions {
  canvas: HTMLCanvasElement;
  imageElement: HTMLImageElement;
  imageWidth: number;
  imageHeight: number;
  transform: CameraTransform;
  groups: AnnotationGroup[];
  activeGroupId: string;
  circles: AnnotationCircle[];
  hoveredCircleId: string | null;
  draggingCircleId: string | null;
  cursorScreenPos: Point | null;
  tool: ToolMode;
  backgroundColor: string;
}

function drawGhostAnnotateCursor(
  ctx: CanvasRenderingContext2D,
  imageWidth: number,
  imageHeight: number,
  transform: CameraTransform,
  activeGroup: AnnotationGroup | undefined,
  circles: AnnotationCircle[],
  cursorScreenPos: Point,
  isOverExistingCircle: boolean,
): void {
  if (!activeGroup) return;

  const imagePoint = screenToImagePoint(cursorScreenPos, transform);
  const isInsideImage =
    imagePoint.x >= 0 &&
    imagePoint.x <= imageWidth &&
    imagePoint.y >= 0 &&
    imagePoint.y <= imageHeight;

  if (isInsideImage && !isOverExistingCircle) {
    const radius = getGroupCircleImageRadius(imageWidth, imageHeight, activeGroup.radiusRatio);
    const borderWidth = Math.max(1.2, radius * 0.12);
    const fontSize = Math.max(8, Math.round(radius * 0.92));
    const nextIndex = circles.filter((c) => c.groupId === activeGroup.id).length + 1;

    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(imagePoint.x, imagePoint.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = activeGroup.color;
    ctx.fill();

    ctx.lineWidth = borderWidth;
    ctx.strokeStyle = activeGroup.textColor === '#ffffff' ? '#ffffff' : '#0a0a0a';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillStyle = activeGroup.textColor;
    ctx.fillText(String(nextIndex), imagePoint.x, imagePoint.y + fontSize * 0.04);
    ctx.restore();
    return;
  }

  // Fallback crosshair when hovering an existing circle or outside image bounds
  const arm = 8 / transform.scale;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.5 / transform.scale;
  ctx.strokeStyle = activeGroup.color;
  ctx.beginPath();
  ctx.moveTo(imagePoint.x - arm, imagePoint.y);
  ctx.lineTo(imagePoint.x + arm, imagePoint.y);
  ctx.moveTo(imagePoint.x, imagePoint.y - arm);
  ctx.lineTo(imagePoint.x, imagePoint.y + arm);
  ctx.stroke();
  ctx.restore();
}

export function renderWorkspaceCanvas(options: RenderWorkspaceOptions): void {
  const {
    canvas,
    imageElement,
    imageWidth,
    imageHeight,
    transform,
    groups,
    activeGroupId,
    circles,
    hoveredCircleId,
    draggingCircleId,
    cursorScreenPos,
    tool,
    backgroundColor,
  } = options;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const width = canvas.width / dpr;
  const height = canvas.height / dpr;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Fill background
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, width, height);

  // Apply camera transform
  ctx.translate(transform.offsetX, transform.offsetY);
  ctx.scale(transform.scale, transform.scale);

  // Draw base image
  ctx.imageSmoothingEnabled = transform.scale < 2.5;
  ctx.drawImage(imageElement, 0, 0, imageWidth, imageHeight);

  // Draw subtle 1px frame around image
  ctx.lineWidth = 1 / transform.scale;
  ctx.strokeStyle = 'rgba(128, 128, 128, 0.35)';
  ctx.strokeRect(0, 0, imageWidth, imageHeight);

  // Draw circles in image coordinate space
  drawAnnotationCircles({
    ctx,
    imageWidth,
    imageHeight,
    groups,
    circles,
    hoveredCircleId,
    draggingCircleId,
    tool,
    scale: transform.scale,
  });

  // Draw ghost annotate preview at cursor position
  if (tool === 'annotate' && cursorScreenPos && !draggingCircleId) {
    const activeGroup = groups.find((g) => g.id === activeGroupId) ?? groups[0];
    drawGhostAnnotateCursor(
      ctx,
      imageWidth,
      imageHeight,
      transform,
      activeGroup,
      circles,
      cursorScreenPos,
      hoveredCircleId !== null,
    );
  }

  ctx.restore();
}

export function renderExportCanvas(
  imageElement: HTMLImageElement,
  imageWidth: number,
  imageHeight: number,
  groups: AnnotationGroup[],
  circles: AnnotationCircle[],
): HTMLCanvasElement {
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = imageWidth;
  exportCanvas.height = imageHeight;

  const ctx = exportCanvas.getContext('2d');
  if (!ctx) return exportCanvas;

  ctx.drawImage(imageElement, 0, 0, imageWidth, imageHeight);

  drawAnnotationCircles({
    ctx,
    imageWidth,
    imageHeight,
    groups,
    circles,
    hoveredCircleId: null,
    draggingCircleId: null,
    tool: 'annotate',
    scale: 1,
  });

  return exportCanvas;
}
