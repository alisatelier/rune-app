// components/runes/pixi/calibration.ts
import { WHEEL } from "../../../lib/geometry";

export type CalMode = "scale" | "piecewise";
export type CalAnchors = { r25: number; r50: number; r75: number; r100: number };

export type CalConfig = {
  mode: CalMode;
  anchors: CalAnchors;
  /** Defaults to WHEEL.headerRatio (usually 0.75) */
  headerRatio?: number;
  /** Defaults to WHEEL.outerBoundRatio */
  outerBoundRatio?: number;
};

// ---------- tiny helpers (pure, no React) ----------
function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function invlerp(a: number, b: number, v: number) {
  return b === a ? 0 : (v - a) / (b - a);
}
function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

/**
 * Build a calibrator from raw→ideal anchors.
 * - calibrate(raw) -> ideal in [0..1]
 * - rawForIdeal(ideal) -> raw where that ideal ring lives (great for debug rings)
 */
export function createCalibrator(config: CalConfig) {
  const header = config.headerRatio ?? WHEEL.headerRatio;         // ~0.75 typically
  const outer  = config.outerBoundRatio ?? WHEEL.outerBoundRatio; // used for clamping if needed
  const A = config.anchors;

  // piecewise anchor pairs: raw -> ideal
  const pairs: ReadonlyArray<readonly [number, number]> = [
    [0,    0],
    [A.r25, 0.25],
    [A.r50, 0.50],
    [A.r75, header],
    [A.r100, 1.0],
  ];

  function calibrate(raw: number): number {
    const r = Math.max(0, Math.min(raw, pairs[pairs.length - 1][0]));
    if (config.mode === "scale") {
      const k = header / A.r75;            // scale so r75 maps to headerRatio
      return clamp01(r * k);
    }
    // piecewise linear mapping
    for (let i = 1; i < pairs.length; i++) {
      const [x1, y1] = pairs[i - 1];
      const [x2, y2] = pairs[i];
      if (r <= x2) return lerp(y1, y2, invlerp(x1, x2, r));
    }
    return 1;
  }

  function rawForIdeal(ideal: number): number {
    const t = clamp01(ideal);
    if (config.mode === "scale") {
      const k = header / A.r75;
      return t / k;
    }
    for (let i = 1; i < pairs.length; i++) {
      const [x1, y1] = pairs[i - 1];
      const [x2, y2] = pairs[i];
      if (t <= y2) return lerp(x1, x2, invlerp(y1, y2, t));
    }
    return A.r100;
  }

  return {
    calibrate,     // raw -> ideal [0..1]
    rawForIdeal,   // ideal [0..1] -> raw (useful for drawing rings)
    headerRatio: header,
    outerBoundRatio: outer,
    anchors: A,
    pairs,
  };
}
