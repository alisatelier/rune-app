import * as PIXI from "pixi.js";

export type RuneVisual = {
  view: PIXI.Container;
  setScale: (s: number) => void;
  setInteractive: (on: boolean) => void;
  onTap: (fn: () => void) => void;
  destroy: () => void;
};

export function makeRuneVisual(opts: {
  size: number;                 // square size in pixels
  url: string;                  // image URL (front/back)
  faceUp: boolean;
  zIndex?: number;
  showFallback?: boolean;       // <- default false (no circle)
  fallback?: {
    fill?: number;
    alpha?: number;
    stroke?: number;
    strokeWidth?: number;
  };
}): RuneVisual {
  const {
    size,
    url,
    faceUp,
    zIndex = 10,
    showFallback = false,
    fallback = {},
  } = opts;

  const view = new PIXI.Container();
  view.zIndex = zIndex;

  // Optional fallback shape (removed once texture loads)
  let fallbackShape: PIXI.Graphics | null = null;
  if (showFallback) {
    const r = size * 0.5;
    fallbackShape = new PIXI.Graphics();
    fallbackShape.circle(0, 0, r);
    fallbackShape.fill({
      color: fallback.fill ?? 0x111111,
      alpha: fallback.alpha ?? 0.95,
    });
    const sw = fallback.strokeWidth ?? 0;
    if (sw > 0) {
      fallbackShape.stroke({
        width: sw,
        color: fallback.stroke ?? 0x000000,
      });
    }
    view.addChild(fallbackShape);
  }

  // Rune sprite
  const sprite = new PIXI.Sprite();
  sprite.anchor.set(0.5);
  sprite.width = size;
  sprite.height = size;
  view.addChild(sprite);

  // Load image; remove fallback if it was drawn
  PIXI.Assets.load(url)
    .then((tex) => {
      sprite.texture = tex;
      if (fallbackShape) {
        fallbackShape.destroy();
        fallbackShape = null;
      }
    })
    .catch(() => {
      // keep fallback if image fails to load
    });

  // Interactivity
  view.eventMode = faceUp ? "static" : "none";
  view.cursor = faceUp ? "pointer" : "default";

  const taps: Array<() => void> = [];
  const onTap = (fn: () => void) => {
    taps.push(fn);
    view.on("pointertap", fn);
  };

  const setScale = (s: number) => view.scale.set(s);
  const setInteractive = (on: boolean) => {
    view.eventMode = on ? "static" : "none";
    view.cursor = on ? "pointer" : "default";
  };

  const destroy = () => {
    for (const fn of taps) view.off("pointertap", fn);
    taps.length = 0;
    view.destroy({ children: true });
  };

  return { view, setScale, setInteractive, onTap, destroy };
}
