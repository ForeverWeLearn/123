export type AppScreen = 'start' | 'camera' | 'workspace';

export type ToolMode = 'annotate' | 'delete';

export type ThemeMode = 'light' | 'dark';

export interface Point {
  x: number;
  y: number;
}

export interface AnnotationGroup {
  id: string;
  color: string;
  textColor: string;
  oklch: string;
  radiusRatio: number;
}

export interface AnnotationCircle {
  id: string;
  groupId: string;
  x: number;
  y: number;
}

export interface LoadedImage {
  src: string;
  width: number;
  height: number;
  name: string;
}

export interface CameraTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}
