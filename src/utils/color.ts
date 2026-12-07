interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

const GOLDEN_ANGLE_DEG = 137.50776405;

function oklchToLinearSrgb(l: number, c: number, hDeg: number): RgbTuple {
  const hRad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const r = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bOut = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

  return { r, g, b: bOut };
}

function isInGamut(rgb: RgbTuple): boolean {
  return (
    rgb.r >= 0 &&
    rgb.r <= 1 &&
    rgb.g >= 0 &&
    rgb.g <= 1 &&
    rgb.b >= 0 &&
    rgb.b <= 1
  );
}

function linearToSrgbChannel(value: number): number {
  const clamped = Math.max(0, Math.min(1, value));
  if (clamped <= 0.0031308) {
    return 12.92 * clamped;
  }
  return 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function clampChromaToSrgb(l: number, targetC: number, hDeg: number): { c: number; linear: RgbTuple } {
  const initial = oklchToLinearSrgb(l, targetC, hDeg);
  if (isInGamut(initial)) {
    return { c: targetC, linear: initial };
  }

  let low = 0;
  let high = targetC;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    if (isInGamut(oklchToLinearSrgb(l, mid, hDeg))) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return {
    c: low,
    linear: oklchToLinearSrgb(l, low, hDeg),
  };
}

function toHexByte(channel01: number): string {
  return Math.round(Math.max(0, Math.min(1, channel01)) * 255)
    .toString(16)
    .padStart(2, '0');
}

function getContrastTextColor(linear: RgbTuple): string {
  const luminance = 0.2126 * linear.r + 0.7152 * linear.g + 0.0722 * linear.b;
  return luminance > 0.34 ? '#0a0a0a' : '#ffffff';
}

function parseHueFromOklch(oklch: string): number | null {
  const match = oklch.match(/oklch\([^)]+\s([\d.]+)\)/);
  if (!match) return null;
  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

function pickDistinctHue(existingOklchList: string[]): number {
  const existingHues = existingOklchList
    .map(parseHueFromOklch)
    .filter((hue): hue is number => hue !== null);

  if (existingHues.length === 0) {
    return Math.random() * 360;
  }

  const lastHue = existingHues[existingHues.length - 1];
  const candidateBase = (lastHue + GOLDEN_ANGLE_DEG) % 360;

  let bestHue = candidateBase;
  let bestMinDistance = -1;

  for (let i = 0; i < 16; i++) {
    const candidate = i === 0 ? candidateBase : Math.random() * 360;
    let minDistance = 360;
    for (const hue of existingHues) {
      const diff = Math.abs(candidate - hue);
      const circularDiff = Math.min(diff, 360 - diff);
      if (circularDiff < minDistance) {
        minDistance = circularDiff;
      }
    }
    if (minDistance > bestMinDistance) {
      bestMinDistance = minDistance;
      bestHue = candidate;
    }
  }

  return bestHue;
}

export interface GeneratedGroupColor {
  color: string;
  textColor: string;
  oklch: string;
}

export function generateOklchGroupColor(existingOklchList: string[] = []): GeneratedGroupColor {
  const hue = pickDistinctHue(existingOklchList);
  const lightness = 0.6 + Math.random() * 0.16; // 0.60 - 0.76 for crisp visibility
  const desiredChroma = 0.16 + Math.random() * 0.07; // 0.16 - 0.23 vibrant saturation

  const { c, linear } = clampChromaToSrgb(lightness, desiredChroma, hue);

  const rHex = toHexByte(linearToSrgbChannel(linear.r));
  const gHex = toHexByte(linearToSrgbChannel(linear.g));
  const bHex = toHexByte(linearToSrgbChannel(linear.b));

  const color = `#${rHex}${gHex}${bHex}`;
  const textColor = getContrastTextColor(linear);
  const oklch = `oklch(${lightness.toFixed(3)} ${c.toFixed(3)} ${hue.toFixed(1)})`;

  return {
    color,
    textColor,
    oklch,
  };
}
