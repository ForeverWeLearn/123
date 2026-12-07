import { create } from 'zustand';
import {
  DEFAULT_GROUP_RADIUS_RATIO,
  MAX_GROUP_COUNT,
  ZOOM_STEP,
} from '../constants/canvas';
import type {
  AnnotationCircle,
  AnnotationGroup,
  AppScreen,
  CameraTransform,
  LoadedImage,
  Point,
  ThemeMode,
  ToolMode,
} from '../types/annotation';
import { generateOklchGroupColor } from '../utils/color';
import {
  clampGroupRadiusRatio,
  computeFitTransform,
  zoomAroundScreenPoint,
} from '../utils/geometry';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function createInitialGroup(): AnnotationGroup {
  const generated = generateOklchGroupColor([]);
  return {
    id: createId('grp'),
    color: generated.color,
    textColor: generated.textColor,
    oklch: generated.oklch,
    radiusRatio: DEFAULT_GROUP_RADIUS_RATIO,
  };
}

interface AnnotationState {
  screen: AppScreen;
  theme: ThemeMode;
  image: LoadedImage | null;
  tool: ToolMode;
  groups: AnnotationGroup[];
  activeGroupId: string;
  circles: AnnotationCircle[];
  transform: CameraTransform;

  setScreen: (screen: AppScreen) => void;
  toggleTheme: () => void;
  openImageInWorkspace: (image: LoadedImage, viewportWidth: number, viewportHeight: number) => void;
  resetToStart: () => void;

  setTool: (tool: ToolMode) => void;
  addGroup: () => void;
  deleteActiveGroup: () => void;
  selectGroup: (groupId: string) => void;
  setActiveGroupRadiusRatio: (radiusRatio: number) => void;

  addCircle: (x: number, y: number) => void;
  moveCircle: (circleId: string, x: number, y: number) => void;
  removeCircle: (circleId: string) => void;

  setTransform: (transform: CameraTransform) => void;
  panBy: (deltaX: number, deltaY: number) => void;
  zoomAtPoint: (nextScale: number, anchorScreen: Point) => void;
  zoomByFactor: (factor: number, viewportWidth: number, viewportHeight: number) => void;
  resetZoom: (viewportWidth: number, viewportHeight: number) => void;
}

const initialGroup = createInitialGroup();

export const useAnnotationStore = create<AnnotationState>((set, get) => ({
  screen: 'start',
  theme: 'dark',
  image: null,
  tool: 'annotate',
  groups: [initialGroup],
  activeGroupId: initialGroup.id,
  circles: [],
  transform: { scale: 1, offsetX: 0, offsetY: 0 },

  setScreen: (screen) => set({ screen }),

  toggleTheme: () =>
    set((state) => ({
      theme: state.theme === 'dark' ? 'light' : 'dark',
    })),

  openImageInWorkspace: (image, viewportWidth, viewportHeight) => {
    const firstGroup = createInitialGroup();
    const fitTransform = computeFitTransform(
      viewportWidth,
      viewportHeight,
      image.width,
      image.height,
    );
    set({
      screen: 'workspace',
      image,
      tool: 'annotate',
      groups: [firstGroup],
      activeGroupId: firstGroup.id,
      circles: [],
      transform: fitTransform,
    });
  },

  resetToStart: () => {
    const firstGroup = createInitialGroup();
    set({
      screen: 'start',
      image: null,
      tool: 'annotate',
      groups: [firstGroup],
      activeGroupId: firstGroup.id,
      circles: [],
      transform: { scale: 1, offsetX: 0, offsetY: 0 },
    });
  },

  setTool: (tool) => set({ tool }),

  addGroup: () => {
    const { groups, activeGroupId } = get();
    if (groups.length >= MAX_GROUP_COUNT) return;
    const activeGroup = groups.find((g) => g.id === activeGroupId);
    const generated = generateOklchGroupColor(groups.map((g) => g.oklch));
    const newGroup: AnnotationGroup = {
      id: createId('grp'),
      color: generated.color,
      textColor: generated.textColor,
      oklch: generated.oklch,
      radiusRatio: activeGroup?.radiusRatio ?? DEFAULT_GROUP_RADIUS_RATIO,
    };
    set({
      groups: [...groups, newGroup],
      activeGroupId: newGroup.id,
    });
  },

  deleteActiveGroup: () => {
    const { groups, activeGroupId, circles } = get();
    if (groups.length <= 1) return;
    const activeIndex = groups.findIndex((g) => g.id === activeGroupId);
    const nextGroups = groups.filter((g) => g.id !== activeGroupId);
    const nextCircles = circles.filter((c) => c.groupId !== activeGroupId);
    const fallbackIndex = Math.max(0, Math.min(activeIndex, nextGroups.length - 1));
    set({
      groups: nextGroups,
      circles: nextCircles,
      activeGroupId: nextGroups[fallbackIndex].id,
    });
  },

  selectGroup: (groupId) => set({ activeGroupId: groupId }),

  setActiveGroupRadiusRatio: (radiusRatio) => {
    const clamped = clampGroupRadiusRatio(radiusRatio);
    set((state) => ({
      groups: state.groups.map((group) =>
        group.id === state.activeGroupId ? { ...group, radiusRatio: clamped } : group,
      ),
    }));
  },

  addCircle: (x, y) => {
    const { activeGroupId, circles } = get();
    const newCircle: AnnotationCircle = {
      id: createId('pt'),
      groupId: activeGroupId,
      x,
      y,
    };
    set({ circles: [...circles, newCircle] });
  },

  moveCircle: (circleId, x, y) =>
    set((state) => ({
      circles: state.circles.map((circle) =>
        circle.id === circleId ? { ...circle, x, y } : circle,
      ),
    })),

  removeCircle: (circleId) =>
    set((state) => ({
      circles: state.circles.filter((circle) => circle.id !== circleId),
    })),

  setTransform: (transform) => set({ transform }),

  panBy: (deltaX, deltaY) =>
    set((state) => ({
      transform: {
        ...state.transform,
        offsetX: state.transform.offsetX + deltaX,
        offsetY: state.transform.offsetY + deltaY,
      },
    })),

  zoomAtPoint: (nextScale, anchorScreen) =>
    set((state) => ({
      transform: zoomAroundScreenPoint(state.transform, nextScale, anchorScreen),
    })),

  zoomByFactor: (factor, viewportWidth, viewportHeight) => {
    const { transform } = get();
    const center: Point = { x: viewportWidth / 2, y: viewportHeight / 2 };
    const nextScale = transform.scale * (factor || ZOOM_STEP);
    set({
      transform: zoomAroundScreenPoint(transform, nextScale, center),
    });
  },

  resetZoom: (viewportWidth, viewportHeight) => {
    const { image } = get();
    if (!image) return;
    set({
      transform: computeFitTransform(
        viewportWidth,
        viewportHeight,
        image.width,
        image.height,
      ),
    });
  },
}));
