import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import {
  DRAG_THRESHOLD_PX,
  HIT_PADDING_SCREEN_PX,
  WHEEL_ZOOM_SENSITIVITY,
} from '../constants/canvas';
import { useAnnotationStore } from '../store/useAnnotationStore';
import type { Point } from '../types/annotation';
import {
  buildGroupHitRadiusMap,
  distanceBetweenPoints,
  findTopCircleAtImagePoint,
  midpointBetweenPoints,
  screenToImagePoint,
  zoomAroundScreenPoint,
} from '../utils/geometry';

type GestureMode = 'idle' | 'pending-pan' | 'pan' | 'drag-circle' | 'delete-scrub' | 'pinch';

export function useCanvasGestures(canvasRef: RefObject<HTMLCanvasElement | null>) {
  const image = useAnnotationStore((s) => s.image);
  const tool = useAnnotationStore((s) => s.tool);
  const groups = useAnnotationStore((s) => s.groups);
  const circles = useAnnotationStore((s) => s.circles);
  const transform = useAnnotationStore((s) => s.transform);

  const addCircle = useAnnotationStore((s) => s.addCircle);
  const moveCircle = useAnnotationStore((s) => s.moveCircle);
  const removeCircle = useAnnotationStore((s) => s.removeCircle);
  const setTransform = useAnnotationStore((s) => s.setTransform);
  const panBy = useAnnotationStore((s) => s.panBy);
  const zoomAtPoint = useAnnotationStore((s) => s.zoomAtPoint);

  const [hoveredCircleId, setHoveredCircleId] = useState<string | null>(null);
  const [draggingCircleId, setDraggingCircleId] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<Point | null>(null);

  const gestureModeRef = useRef<GestureMode>('idle');
  const activeCircleIdRef = useRef<string | null>(null);
  const circleOffsetRef = useRef<Point>({ x: 0, y: 0 });
  const startScreenRef = useRef<Point>({ x: 0, y: 0 });
  const lastScreenRef = useRef<Point>({ x: 0, y: 0 });
  const activePointersRef = useRef<Map<number, Point>>(new Map());
  const pinchPrevDistRef = useRef<number>(0);
  const pinchPrevMidRef = useRef<Point>({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const anchor: Point = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };

      const multiplier = event.ctrlKey ? 3 : 1;
      const zoomFactor = Math.exp(-event.deltaY * WHEEL_ZOOM_SENSITIVITY * multiplier);
      const currentTransform = useAnnotationStore.getState().transform;
      zoomAtPoint(currentTransform.scale * zoomFactor, anchor);
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [canvasRef, zoomAtPoint]);

  const getLocalPoint = (event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  const getGroupHitRadiusMap = (): Map<string, number> => {
    const state = useAnnotationStore.getState();
    const imgWidth = state.image?.width ?? 1000;
    const imgHeight = state.image?.height ?? 1000;
    const hitPaddingImage = HIT_PADDING_SCREEN_PX / state.transform.scale;
    return buildGroupHitRadiusMap(state.groups, imgWidth, imgHeight, hitPaddingImage);
  };

  const clampToImage = (pt: Point): Point => {
    if (!image) return pt;
    return {
      x: Math.max(0, Math.min(image.width, pt.x)),
      y: Math.max(0, Math.min(image.height, pt.y)),
    };
  };

  const deleteAlongScreenSegment = (fromScreen: Point, toScreen: Point) => {
    const hitRadiusMap = getGroupHitRadiusMap();
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sampleScreen: Point = {
        x: fromScreen.x + (toScreen.x - fromScreen.x) * t,
        y: fromScreen.y + (toScreen.y - fromScreen.y) * t,
      };
      const sampleImage = screenToImagePoint(sampleScreen, useAnnotationStore.getState().transform);
      const currentCircles = useAnnotationStore.getState().circles;
      const hit = findTopCircleAtImagePoint(currentCircles, sampleImage, hitRadiusMap);
      if (hit) {
        removeCircle(hit.id);
      }
    }
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!image) return;
    event.currentTarget.setPointerCapture(event.pointerId);

    const pos = getLocalPoint(event);
    activePointersRef.current.set(event.pointerId, pos);
    if (event.pointerType !== 'touch') {
      setCursorPos(pos);
    } else {
      setCursorPos(null);
    }

    if (activePointersRef.current.size === 2) {
      const points = Array.from(activePointersRef.current.values());
      gestureModeRef.current = 'pinch';
      activeCircleIdRef.current = null;
      setDraggingCircleId(null);
      pinchPrevDistRef.current = Math.max(1, distanceBetweenPoints(points[0], points[1]));
      pinchPrevMidRef.current = midpointBetweenPoints(points[0], points[1]);
      return;
    }

    if (activePointersRef.current.size > 2) return;

    if (event.button === 1) {
      gestureModeRef.current = 'pan';
      lastScreenRef.current = pos;
      return;
    }

    if (event.button !== 0 && event.pointerType === 'mouse') return;

    startScreenRef.current = pos;
    lastScreenRef.current = pos;

    const imagePoint = screenToImagePoint(pos, transform);
    const hitRadiusMap = buildGroupHitRadiusMap(
      groups,
      image.width,
      image.height,
      HIT_PADDING_SCREEN_PX / transform.scale,
    );
    const hit = findTopCircleAtImagePoint(circles, imagePoint, hitRadiusMap);

    if (tool === 'delete') {
      if (hit) {
        removeCircle(hit.id);
        gestureModeRef.current = 'delete-scrub';
      } else {
        gestureModeRef.current = 'pan';
      }
      return;
    }

    if (hit) {
      gestureModeRef.current = 'drag-circle';
      activeCircleIdRef.current = hit.id;
      circleOffsetRef.current = {
        x: hit.x - imagePoint.x,
        y: hit.y - imagePoint.y,
      };
      setDraggingCircleId(hit.id);
    } else {
      gestureModeRef.current = 'pending-pan';
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!image) return;
    const pos = getLocalPoint(event);

    if (event.pointerType !== 'touch') {
      setCursorPos(pos);
    }

    if (activePointersRef.current.has(event.pointerId)) {
      activePointersRef.current.set(event.pointerId, pos);
    }

    if (gestureModeRef.current === 'pinch' && activePointersRef.current.size === 2) {
      const points = Array.from(activePointersRef.current.values());
      const nextDist = Math.max(1, distanceBetweenPoints(points[0], points[1]));
      const nextMid = midpointBetweenPoints(points[0], points[1]);

      const current = useAnnotationStore.getState().transform;
      const panned = {
        ...current,
        offsetX: current.offsetX + (nextMid.x - pinchPrevMidRef.current.x),
        offsetY: current.offsetY + (nextMid.y - pinchPrevMidRef.current.y),
      };
      const ratio = nextDist / pinchPrevDistRef.current;
      setTransform(zoomAroundScreenPoint(panned, panned.scale * ratio, nextMid));

      pinchPrevDistRef.current = nextDist;
      pinchPrevMidRef.current = nextMid;
      return;
    }

    const mode = gestureModeRef.current;

    if (mode === 'drag-circle' && activeCircleIdRef.current) {
      const imagePoint = screenToImagePoint(pos, transform);
      const nextPoint = clampToImage({
        x: imagePoint.x + circleOffsetRef.current.x,
        y: imagePoint.y + circleOffsetRef.current.y,
      });
      moveCircle(activeCircleIdRef.current, nextPoint.x, nextPoint.y);
      lastScreenRef.current = pos;
      return;
    }

    if (mode === 'pending-pan') {
      if (distanceBetweenPoints(startScreenRef.current, pos) > DRAG_THRESHOLD_PX) {
        gestureModeRef.current = 'pan';
        panBy(pos.x - lastScreenRef.current.x, pos.y - lastScreenRef.current.y);
      }
      lastScreenRef.current = pos;
      return;
    }

    if (mode === 'pan') {
      panBy(pos.x - lastScreenRef.current.x, pos.y - lastScreenRef.current.y);
      lastScreenRef.current = pos;
      return;
    }

    if (mode === 'delete-scrub') {
      deleteAlongScreenSegment(lastScreenRef.current, pos);
      lastScreenRef.current = pos;
      return;
    }

    if (event.pointerType === 'mouse') {
      const imagePoint = screenToImagePoint(pos, transform);
      const hitRadiusMap = buildGroupHitRadiusMap(
        groups,
        image.width,
        image.height,
        HIT_PADDING_SCREEN_PX / transform.scale,
      );
      const hit = findTopCircleAtImagePoint(circles, imagePoint, hitRadiusMap);
      setHoveredCircleId(hit ? hit.id : null);
    }
  };

  const onPointerUpOrCancel = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const pos = getLocalPoint(event);
    const wasMode = gestureModeRef.current;
    activePointersRef.current.delete(event.pointerId);

    if (wasMode === 'pinch') {
      if (activePointersRef.current.size < 2) {
        gestureModeRef.current = 'idle';
      }
      return;
    }

    if (wasMode === 'pending-pan' && event.type === 'pointerup' && image) {
      const imagePoint = screenToImagePoint(pos, transform);
      const isInsideImage =
        imagePoint.x >= 0 &&
        imagePoint.x <= image.width &&
        imagePoint.y >= 0 &&
        imagePoint.y <= image.height;

      if (isInsideImage) {
        addCircle(imagePoint.x, imagePoint.y);
      }
    }

    gestureModeRef.current = 'idle';
    activeCircleIdRef.current = null;
    setDraggingCircleId(null);
  };

  const clearHover = () => {
    setHoveredCircleId(null);
    setCursorPos(null);
  };

  return {
    hoveredCircleId,
    draggingCircleId,
    cursorPos,
    clearHover,
    onPointerDown,
    onPointerMove,
    onPointerUpOrCancel,
  };
}
