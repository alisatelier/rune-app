export const WHEEL = {
headerRatio: 0.75, // 75% from center = house header ring
tick1Ratio: 0.25, // 25% inner tick
tick2Ratio: 0.50, // 50% middle tick
outerBoundRatio: 0.95, // DO NOT exceed 0.95 (falls off cloth)
startDeg: 180, // First House starts at 180° (left, ~9 o'clock)
houseCount: 12,
} as const;

//Converts pixel position (x,y) to polar coordinates (r, deg) relative to wheel center (cx,cy)
export function toPolar(x: number, y: number, cx: number, cy: number) {
  const dx = x - cx, dy = y - cy;
  const r = Math.hypot(dx, dy);
  // Flip Y so angles increase CCW instead of CW in screen coords
  const theta = Math.atan2(-dy, dx);
  const deg0 = (theta * 180) / Math.PI;     // [-180, 180]
  const deg = (deg0 + 360) % 360;           // [0, 360)
  return { r, deg };
}

// Shift so 0° aligns with WHEEL.startDeg, then CCW segmentation by 30°
export function houseFromAngle(deg: number) {

const shifted = (deg - WHEEL.startDeg + 360) % 360; // 0° at First House boundary
const sector = Math.floor(shifted / (360 / WHEEL.houseCount)); // 0..11
return { index: sector };
}

export function clamp(v: number, min: number, max: number) {
return Math.max(min, Math.min(max, v));
}