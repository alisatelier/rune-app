"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { Colorway, RuneId } from "../lib/runes";
import { COLORWAY_DISPLAY } from "../lib/runes";

const RuneCanvas = dynamic(() => import("../components/runes/RuneCanvas"), {
  ssr: false,
});

const COLORWAYS: Colorway[] = [
  "WhiteGold",
  "BlackGold",
  "WhiteSilver",
  "BlackSilver",
  "WhiteCopper",
  "BlackCopper",
  "Sunset",
  "Moonrise",
];

export default function Page() {
  const [months, setMonths] = useState<3 | 6 | 12>(3);
  const [colorway, setColorway] = useState<Colorway>("BlackGold");
  const [faceUpLogs, setFaceUpLogs] = useState<
    Array<{ id: RuneId; name: string; house: string; date: string }>
  >([]);

  // IMPORTANT: seed must NOT come from Date.now() during SSR.
  // Initialize to 0, then set it after mount.
  const [seed, setSeed] = useState<number>(0);
  useEffect(() => {
    setSeed((Date.now() & 0xffffffff) >>> 0);
  }, []);

  const [castId, setCastId] = useState(0);
  const [casting, setCasting] = useState(false);

  const handleCast = () => {
    setCasting(true);
    setFaceUpLogs([]); // clear on new cast
    setSeed((Date.now() & 0xffffffff) >>> 0);
    setCastId((v) => v + 1);
    setTimeout(() => setCasting(false), 400);
  };

  return (
    <main className="min-h-[100svh]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <header className="mb-6 sm:mb-8">
          <h1
            className="text-2xl sm:text-3xl font-semibold"
            style={{ color: "var(--brand-navy)" }}
          >
            Rune Cast
          </h1>
          <p className="mt-1 text-[var(--ink-70)]">
            Choose timeframe & rune set colour, then cast your runes.
          </p>
        </header>

        <section className="card p-4 sm:p-6">
          {/* Controls (match tarot look) */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-neutral-600">Timeframe</span>
              <select
                className="px-3 py-2 rounded-md border"
                value={months}
                onChange={(e) =>
                  setMonths(Number(e.target.value) as 3 | 6 | 12)
                }
              >
                <option value={3}>3 Months</option>
                <option value={6}>6 Months</option>
                <option value={12}>12 Months</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-neutral-600">Cloth Colour</span>
              <select
                className="px-3 py-2 rounded-md border"
                value={colorway}
                onChange={(e) => setColorway(e.target.value as Colorway)}
              >
                {COLORWAYS.map((c) => (
                  <option key={c} value={c}>
                    {COLORWAY_DISPLAY[c]}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleCast}
              className="px-4 py-2 rounded-md bg-brandnavy text-white hover:bg-brandpink hover:text-black transition"
              disabled={casting}
            >
              {casting
                ? "Casting..."
                : castId > 0
                ? "Cast Again"
                : "Cast Runes"}
            </button>
          </div>

          {/* Canvas container — same classes as tarot */}
          <RuneCanvas
            colorway={colorway}
            months={months}
            castId={castId}
            seed={seed}
            onFaceUpLogs={setFaceUpLogs} // <— receive logs here
          />

          <p className="mt-3 text-sm text-neutral-600">
            Tip: Click a rune to view details → click again to zoom out.
          </p>
        </section>
         <section className="mt-4">
        {faceUpLogs.length > 0 ? (
          <ul className="space-y-1">
            {faceUpLogs.map(item => (
              <li key={item.id} className="text-sm">
                <span className="font-bold">{item.name}</span> <br /> In the {item.house}, on {item.date}
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-sm text-neutral-600">Your Reading Will Appear Here.</div>
        )}
      </section>
      </div>
    </main>
  );
}
