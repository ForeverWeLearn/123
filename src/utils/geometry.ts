import {
  DEFAULT_GROUP_RADIUS_RATIO,
  FIT_PADDING_RATIO,
  MAX_GROUP_RADIUS_RATIO,
  MAX_ZOOM,
  MIN_GROUP_RADIUS_RATIO,
  MIN_ZOOM,
} from '../constants/canvas';
import type { AnnotationCircle, AnnotationGroup, CameraTransform, Point } from '../types/annotation';

export function clampZoom(scale: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale));
}

export function clampGroupRadiusRatio(ratio: number): number {
  return Math.max(MIN_GROUP_RADIUS_RATIO, Math.min(MAX_GROUP_RADIUS_RATIO, ratio));
}

export function getGroupCircleImageRadius(
  imageWidth: number,
  imageHeight: number,
  radiusRatio: number,
): number {
  return Math.max(2, Math.min(imageWidth, imageHeight) * clampGroupRadiusRatio(radiusRatio));
}

export function buildGroupHitRadiusMap(
  groups: AnnotationGroup[],
  imageWidth: number,
  imageHeight: number,
  hitPaddingImage: number,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const group of groups) {
    map.set(
      group.id,
      getGroupCircleImageRadius(imageWidth, imageHeight, group.radiusRatio) + hitPaddingImage,
    );
  }
  return map;
}

export function computeFitTransform(
  viewportWidth: number,
  viewportHeight: number,
  imageWidth: number,
  imageHeight: number,
): CameraTransform {
  if (viewportWidth <= 0 || viewportHeight <= 0 || imageWidth <= 0 || imageHeight <= 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }

  const scaleX = (viewportWidth * FIT_PADDING_RATIO) / imageWidth;
  const scaleY = (viewportHeight * FIT_PADDING_RATIO) / imageHeight;
  const scale = clampZoom(Math.min(scaleX, scaleY));

  const offsetX = (viewportWidth - imageWidth * scale) / 2;
  const offsetY = (viewportHeight - imageHeight * scale) / 2;

  return { scale, offsetX, offsetY };
}

export function screenToImagePoint(
  screenPoint: Point,
  transform: CameraTransform,
): Point {
  return {
    x: (screenPoint.x - transform.offsetX) / transform.scale,
    y: (screenPoint.y - transform.offsetY) / transform.scale,
  };
}

export function imageToScreenPoint(
  imagePoint: Point,
  transform: CameraTransform,
): Point {
  return {
    x: imagePoint.x * transform.scale + transform.offsetX,
    y: imagePoint.y * transform.scale + transform.offsetY,
  };
}

export function zoomAroundScreenPoint(
  transform: CameraTransform,
  nextScaleRaw: number,
  anchorScreen: Point,
): CameraTransform {
  const nextScale = clampZoom(nextScaleRaw);
  const imagePoint = screenToImagePoint(anchorScreen, transform);

  return {
    scale: nextScale,
    offsetX: anchorScreen.x - imagePoint.x * nextScale,
    offsetY: anchorScreen.y - imagePoint.y * nextScale,
  };
}

export function findTopCircleAtImagePoint(
  circles: AnnotationCircle[],
  imagePoint: Point,
  groupHitRadiusMap: Map<string, number>,
  fallbackHitRadius: number = getGroupCircleImageRadius(1000, 1000, DEFAULT_GROUP_RADIUS_RATIO),
): AnnotationCircle | null {
  for (let i = circles.length - 1; i >= 0; i--) {
    const circle = circles[i];
    const hitRadius = groupHitRadiusMap.get(circle.groupId) ?? fallbackHitRadius;
    const dx = circle.x - imagePoint.x;
    const dy = circle.y - imagePoint.y;
    if (dx * dx + dy * dy <= hitRadius * hitRadius) {
      return circle;
    }
  }
  return null;
}

export function distanceBetweenPoints(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function midpointBetweenPoints(a: Point, b: Point): Point {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}
