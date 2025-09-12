"use client";

import { useEffect, useRef, useState } from "react";
import * as PIXI from "pixi.js";
import Matter from "matter-js";
import {
  CANVAS_BG,
  Colorway,
  HOUSES,
  RUNE_DISPLAY,
  RUNE_IDS,
  RuneId,
  clothUrl,
  faceUrl,
  backUrl,
} from "../../lib/runes";
import { WHEEL, toPolar, houseFromAngle, clamp } from "../../lib/geometry";
import { dateFromRatio, formatDateHuman } from "../../lib/date";

import { makeRuneVisual, RuneVisual } from "./pixi/runeVisual";

// =====  KNOB =====
const RUNE_SIZE_RATIO = 0.035; // 5% of min(canvas width,height)

// --- Radius calibration (raw→ideal). Set these to your measured CSV values.
const CAL_MODE: "scale" | "piecewise" = "piecewise";
const CAL_R25 = 0.33; // put YOUR measured raw for the 0.25 ring
const CAL_R50 = 0.6; // put YOUR measured raw for the 0.50 ring
const CAL_R75 = 0.82; // put YOUR measured raw for the 0.75 ring
const CAL_R100 = 1.6; // measured raw at the actual usable edge (not a guess)

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function invlerp(a: number, b: number, v: number) {
  return b === a ? 0 : (v - a) / (b - a);
}

// Physics tuning
const FRICTION_AIR = 0.025;
const RESTITUTION = 0.35;
const SETTLE_SPEED = 0.12;
const SETTLE_FRAMES = 40;

// CSV helper
function toCSV(rows: Array<Record<string, any>>) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => `"${String(v).replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => esc(r[h])).join(",")),
  ].join("\n");
}

type InfoCard = { id: RuneId; house: string; dateStr: string };

type RuneBody = Matter.Body & {
  meta: {
    id: RuneId;
    faceUp: boolean;
    visual: RuneVisual;
    clicked?: boolean;
  };
};

// Map a raw distance ratio (pol.r / baseRadius) to a calibrated one.
// Anchors: (0→0), (CAL_R25→0.25), (CAL_R50→0.50), (CAL_R75→0.75).
// Beyond CAL_R75, smoothly map up to 1.0 at WHEEL.outerBoundRatio.
function calibrateRatio(raw: number) {
  if (CAL_MODE === "scale") {
    const k = WHEEL.headerRatio / CAL_R75;
    return clamp(raw * k, 0, 1);
  }

  const p0x = 0,
    p0y = 0;
  const p1x = CAL_R25,
    p1y = 0.25;
  const p2x = CAL_R50,
    p2y = 0.5;
  const p3x = CAL_R75,
    p3y = WHEEL.headerRatio; // usually 0.75
  const p4x = CAL_R100,
    p4y = 1.0;

  if (raw <= p1x) return lerp(p0y, p1y, clamp(invlerp(p0x, p1x, raw), 0, 1));
  if (raw <= p2x) return lerp(p1y, p2y, clamp(invlerp(p1x, p2x, raw), 0, 1));
  if (raw <= p3x) return lerp(p2y, p3y, clamp(invlerp(p2x, p3x, raw), 0, 1));
  return lerp(p3y, p4y, clamp(invlerp(p3x, p4x, Math.min(raw, p4x)), 0, 1));
}

export default function RuneCanvas({
  colorway,
  months,
  castId, // increments when user clicks "Cast Runes"
  seed,
  className,
}: {
  colorway: Colorway;
  months: 3 | 6 | 12;
  castId: number;
  seed: number;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  // Pixi + Matter refs
  const appRef = useRef<PIXI.Application | null>(null);
  const clothRef = useRef<PIXI.Sprite | null>(null);
  const engineRef = useRef<Matter.Engine | null>(null);
  const runnerRef = useRef<Matter.Runner | null>(null);
  const bodiesRef = useRef<RuneBody[]>([]);
  const afterUpdateHandlerRef = useRef<
    ((event: Matter.IEventTimestamped<Matter.Engine>) => any) | null
  >(null);

  const [csvHref, setCsvHref] = useState<string>("");
  const [info, setInfo] = useState<InfoCard | null>(null);
  const revokeCsvRef = useRef<(() => void) | null>(null);


  // xorshift32 (deterministic RNG)
  function makeRng(s: number) {
    let x = (s || 1) >>> 0;
    return () => {
      x ^= x << 13;
      x >>>= 0;
      x ^= x >> 17;
      x >>>= 0;
      x ^= x << 5;
      x >>>= 0;
      return (x >>> 0) / 0xffffffff;
    };
  }

  // ---------- Init Pixi (once, idempotent even in Strict Mode) ----------
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // If an app already exists, don't init again (StrictMode second pass)
    if (appRef.current) return;

    let disposed = false;

    const app = new PIXI.Application();
    app
      .init({
        background: CANVAS_BG[colorway],
        resizeTo: host,
        antialias: true,
      })
      .then(async () => {
        if (disposed) {
          try {
            app.destroy(true);
          } catch {}
          return;
        }

        // Remove any stale canvases (in case something slipped through)
        host.querySelectorAll("canvas").forEach((c) => c.remove());

        app.stage.sortableChildren = true;
        host.appendChild(app.canvas);
        appRef.current = app;

        // Cloth
        await PIXI.Assets.load(clothUrl(colorway));
        const cloth = new PIXI.Sprite(PIXI.Texture.from(clothUrl(colorway)));
        cloth.anchor.set(0.5);
        cloth.zIndex = 0;
        app.stage.addChild(cloth);
        clothRef.current = cloth;

        // Resize handler
        const onResize = () => {
          const { width: w, height: h } = app.renderer;
          const s = Math.min(w, h);
          cloth.position.set(w / 2, h / 2);
          cloth.width = s;
          cloth.height = s;

        };
        app.renderer.on("resize", onResize);
        onResize();

        // Matter engine
        const engine = Matter.Engine.create({ gravity: { x: 0, y: 0 } });
        const runner = Matter.Runner.create();
        Matter.Runner.run(runner, engine);
        engineRef.current = engine;
        runnerRef.current = runner;

        // Keep references to unhook later
        (app as any).__onResize = onResize;
      });

    // Proper cleanup that React will actually call between StrictMode passes
    return () => {
      disposed = true;

      // Unhook afterUpdate listener
      if (afterUpdateHandlerRef.current && engineRef.current) {
        Matter.Events.off(
          engineRef.current,
          "afterUpdate",
          afterUpdateHandlerRef.current as any
        );
        afterUpdateHandlerRef.current = null;
      }

      // Remove visuals
      const app = appRef.current;
      for (const b of bodiesRef.current) {
        b.meta.visual.view.removeAllListeners();
        app?.stage.removeChild(b.meta.visual.view);
        b.meta.visual.destroy();
      }
      bodiesRef.current = [];

      // Stop physics
      if (runnerRef.current) Matter.Runner.stop(runnerRef.current);
      if (engineRef.current) {
        Matter.Composite.clear(engineRef.current.world, false);
      }
      engineRef.current = null;
      runnerRef.current = null;

      // Unhook renderer listeners
      if (appRef.current) {
        const onResize = (appRef.current as any).__onResize;
        if (onResize) appRef.current.renderer.off("resize", onResize);
      }


      // Destroy Pixi app and remove any canvases from the host
      if (appRef.current) {
        try {
          appRef.current.destroy(true);
        } catch {}
        appRef.current = null;
      }
      if (hostRef.current) {
        hostRef.current.querySelectorAll("canvas").forEach((c) => c.remove());
      }

      clothRef.current = null;

      // Revoke CSV URL
      if (revokeCsvRef.current) {
        revokeCsvRef.current();
        revokeCsvRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run once

  // ---------- Update background & cloth when colorway changes ----------
  useEffect(() => {
    const app = appRef.current;
    const cloth = clothRef.current;
    if (!app || !cloth) return;

    // Update background instantly
    app.renderer.background.color = CANVAS_BG[colorway];

    // Swap cloth texture (preload first)
    (async () => {
      await PIXI.Assets.load(clothUrl(colorway));
      cloth.texture = PIXI.Texture.from(clothUrl(colorway));
    })();
  }, [colorway]);

  // ---------- Cast effect: spawns runes only when castId increments ----------
  useEffect(() => {
    if (castId === 0) return; // do not spawn on initial load

    const app = appRef.current;
    const engine = engineRef.current;
    const cloth = clothRef.current;

    if (!app || !engine || !cloth) return;

    // Clear previous runes (if any)
    if (afterUpdateHandlerRef.current) {
      Matter.Events.off(
        engine,
        "afterUpdate",
        afterUpdateHandlerRef.current as any
      );
      afterUpdateHandlerRef.current = null;
    }
    if (bodiesRef.current.length) {
      for (const b of bodiesRef.current) {
        b.meta.visual.view.removeAllListeners();
        app.stage.removeChild(b.meta.visual.view);
        b.meta.visual.destroy();
      }
      Matter.Composite.clear(engine.world, false);
      bodiesRef.current = [];
    }

    setInfo(null);
    if (revokeCsvRef.current) {
      revokeCsvRef.current();
      revokeCsvRef.current = null;
    }
    setCsvHref("");

    // Geometry helpers
    const center = {
      get x() {
        return app.renderer.width / 2;
      },
      get y() {
        return app.renderer.height / 2;
      },
    };
    const baseRadius = () =>
      Math.min(app.renderer.width, app.renderer.height) * 0.48;
    const outerRadius = () => baseRadius() * WHEEL.outerBoundRatio;


    // Size calc
    const minSide = Math.min(app.renderer.width, app.renderer.height);
    const hexR = minSide * RUNE_SIZE_RATIO;
    const spriteSize = hexR * 2; // target width/height in pixels

    // Deterministic RNG for this cast
    const rng = makeRng(seed);
    const randInR = (min: number, max: number) => rng() * (max - min) + min;
    const faceUpP = randInR(0.3, 0.7);
    const spawnMax = baseRadius() * 0.2;

    const bodies: RuneBody[] = [];

    for (const id of RUNE_IDS) {
      const theta = randInR(0, Math.PI * 2);
      const rr = randInR(0, spawnMax);
      const x = center.x + Math.cos(theta) * rr;
      const y = center.y + Math.sin(theta) * rr;
      const faceUp = rng() < faceUpP;

      const body = Matter.Bodies.polygon(x, y, 6, hexR) as RuneBody;
      Matter.Body.set(body, {
        frictionAir: FRICTION_AIR,
        restitution: RESTITUTION,
      });
      Matter.Body.setAngle(body, randInR(0, Math.PI * 2));

      //Rune meta info
      // Sprite visual (center-origin)
      // url depends on colorway, id, faceUp
      // zIndex: above cloth (0) but below any UI (100)
      // scale: set to fit inside hex (some runes have extra padding)
      const url = faceUp ? faceUrl(colorway, id) : backUrl(colorway);

      const visual = makeRuneVisual({
        size: spriteSize,
        url,
        faceUp,
        zIndex: 10,
        showFallback: false,
      });

      body.meta = { id, faceUp, visual };

      app.stage.addChild(visual.view);
      visual.view.position.set(x, y);
      visual.view.rotation = body.angle;

      // Force the stage to sort children by zIndex (PIXI v8 feature)
      app.stage.sortableChildren = true;

      Matter.Composite.add(engine.world, body);

      // Set initial position/rotation immediately (visible on frame 0)
      visual.view.position.set(x, y);
      visual.view.rotation = body.angle;

      bodies.push(body);

      // impulse...
      const kick = 0.006 + rng() * 0.004;
      Matter.Body.applyForce(body, body.position, {
        x: Math.cos(theta) * kick,
        y: Math.sin(theta) * kick,
      });

      // click handler (face-up only)
      if (faceUp) {
        visual.onTap(() => {
          // reset others
          for (const b of bodies) {
            if (b === body) continue;
            b.meta.clicked = false;
            b.meta.visual.setScale(1);
          }
          body.meta.clicked = !body.meta.clicked;
          body.meta.visual.setScale(body.meta.clicked ? 1.6 : 1);

          if (body.meta.clicked) {
            // Read date from the visual center, not the body position
            const { x: cx, y: cy } = getDisplayCenter(body.meta.visual.view);
            const pol = toPolar(cx, cy, center.x, center.y);
            const rawRatio = clamp(
              pol.r / baseRadius(),
              0,
              WHEEL.outerBoundRatio
            );
            const ratio = calibrateRatio(rawRatio);

            const { index } = houseFromAngle(pol.deg);

            const house = HOUSES[index];
            const date = dateFromRatio(ratio, months);
            setInfo({
              id: body.meta.id,
              house,
              dateStr: formatDateHuman(date),
            });
          } else {
            setInfo(null);
          }
        });
      }
    }

    bodiesRef.current = bodies;

    const syncSprites = () => {
      for (const b of bodiesRef.current) {
        b.meta.visual.view.position.set(b.position.x, b.position.y);
        b.meta.visual.view.rotation = b.angle;
      }
    };
    syncSprites();

    // Sprite sync + boundary
    const keepInside = () => {
      const R = outerRadius();
      for (const b of bodiesRef.current) {
        const dx = b.position.x - center.x;
        const dy = b.position.y - center.y;
        const dist = Math.hypot(dx, dy);
        if (dist > R) {
          const nx = dx / dist,
            ny = dy / dist;
          Matter.Body.setPosition(b, {
            x: center.x + nx * R,
            y: center.y + ny * R,
          });
          const dot = b.velocity.x * nx + b.velocity.y * ny;
          Matter.Body.setVelocity(b, {
            x: b.velocity.x - 1.6 * dot * nx,
            y: b.velocity.y - 1.6 * dot * ny,
          });
        }
      }
    };

    // Settle detection → finalize & build CSV
    let calmFrames = 0;
    let finalized = false;
    const afterUpdate = () => {
      keepInside();
      syncSprites();
      if (!finalized) {
        // Consider angular motion too
        const moving = bodiesRef.current.some(
          (b) => b.speed > SETTLE_SPEED || Math.abs(b.angularSpeed) > 0.02
        );

        calmFrames = moving ? 0 : calmFrames + 1;
        if (calmFrames > SETTLE_FRAMES) {
          finalized = true;
          finalizeCast();
        }
      }
    };
    Matter.Events.on(engine, "afterUpdate", afterUpdate);
    afterUpdateHandlerRef.current = afterUpdate;

    // Sprite bounds helper for visual centering of position.
    function getDisplayCenter(obj: PIXI.Container) {
      const b = obj.getBounds();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    }

    // one-pass separation for ~10% overlap allowance
    function resolveOverlap(
      bodies: RuneBody[],
      minCenterDist: number,
      center: { x: number; y: number },
      outerR: number
    ) {
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i],
            b = bodies[j];
          const dx = b.position.x - a.position.x;
          const dy = b.position.y - a.position.y;
          const d = Math.hypot(dx, dy) || 0.0001;
          if (d < minCenterDist) {
            const overlap = (minCenterDist - d) / 2;
            const nx = dx / d,
              ny = dy / d;
            Matter.Body.setPosition(a, {
              x: a.position.x - nx * overlap,
              y: a.position.y - ny * overlap,
            });
            Matter.Body.setPosition(b, {
              x: b.position.x + nx * overlap,
              y: b.position.y + ny * overlap,
            });

            // keep inside boundary
            for (const bb of [a, b]) {
              const cdx = bb.position.x - center.x,
                cdy = bb.position.y - center.y;
              const cd = Math.hypot(cdx, cdy);
              if (cd > outerR) {
                const cx = cdx / cd,
                  cy = cdy / cd;
                Matter.Body.setPosition(bb, {
                  x: center.x + cx * outerR,
                  y: center.y + cy * outerR,
                });
              }
            }
          }
        }
      }
    }

    function finalizeCast() {
      if (!app) return;
      const br = baseRadius();
      const minSide = Math.min(app.renderer.width, app.renderer.height);
      const hexR = minSide * RUNE_SIZE_RATIO;
      const allow = hexR * 2 * 0.9; // ~10% overlap allowed

      // run once before rows
      resolveOverlap(
        bodiesRef.current,
        allow,
        { x: center.x, y: center.y },
        outerRadius()
      );

      const rows: Array<Record<string, any>> = [];
      for (const b of bodiesRef.current) {
        // Compute date from the sprite's center
        const { x: cx, y: cy } = getDisplayCenter(b.meta.visual.view);
        const pol = toPolar(cx, cy, center.x, center.y);
        const rawRatio = clamp(pol.r / br, 0, WHEEL.outerBoundRatio);
        const ratio = calibrateRatio(rawRatio);

        const { index } = houseFromAngle(pol.deg);
        const house = HOUSES[index];
        const date = dateFromRatio(ratio, months);

        rows.push({
          seed,
          runeID: b.meta.id,
          FaceUp: b.meta.faceUp,
          house,
          date: formatDateHuman(date),
          x: Math.round(cx),
          y: Math.round(cy),
          distanceFromCenterRaw: Number(rawRatio.toFixed(4)), // optional: keep for calibration
          distanceFromCenter: Number(ratio.toFixed(4)), // calibrated (used for dates)
          angle: Number(pol.deg.toFixed(2)),
        });
      }

      if (rows.length) {
        const csv = toCSV(rows);
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        if (revokeCsvRef.current) revokeCsvRef.current();
        setCsvHref(url);
        revokeCsvRef.current = () => URL.revokeObjectURL(url);
      }
    }

    // Cleanup when castId/seed/colorway/months change
    return () => {
      const app = appRef.current;
      const engine = engineRef.current;
      if (afterUpdateHandlerRef.current && engine) {
        Matter.Events.off(
          engine,
          "afterUpdate",
          afterUpdateHandlerRef.current as any
        );
        afterUpdateHandlerRef.current = null;
      }
      for (const b of bodiesRef.current) {
        b.meta.visual.view.removeAllListeners();
        app?.stage.removeChild(b.meta.visual.view);
        b.meta.visual.destroy();
      }
      bodiesRef.current = [];
      if (engine) Matter.Composite.clear(engine.world, false);

    };
  }, [castId, colorway, months, seed]); // include all props that affect cast state (castId, colorway, months, seed)

  return (
    <div ref={hostRef} className={className}>
      {/* CSV download */}
      <div className="absolute top-2 right-2 flex items-center gap-2">
        {csvHref && (
          <a
            href={csvHref}
            download="rune-cast-log.csv"
            className="px-3 py-2 rounded-xl border bg-white/80 backdrop-blur"
          >
            Download CSV
          </a>
        )}
      </div>

      {/* Info bubble (on face-up rune click) */}
      {info && (
        <div className="absolute left-2 bottom-2 px-4 py-3 rounded-xl bg-white/90 shadow">
          <div className="font-medium">{RUNE_DISPLAY[info.id]}</div>
          <div className="text-sm text-neutral-700">
            {info.house}, on {info.dateStr}
          </div>
          <div className="text-xs text-neutral-500">
            (Click rune again to close)
          </div>
        </div>
      )}
    </div>
  );
}
