// components/rune/RuneSelectorBar.tsx
"use client";
import type { Colorway } from "../../lib/runes";

export default function RuneSelectorBar({
  months, setMonths,
  colorway, setColorway,
  onCast, casting,
}: {
  months: 3 | 6 | 12;
  setMonths: (m: 3 | 6 | 12) => void;
  colorway: Colorway;
  setColorway: (c: Colorway) => void;
  onCast: () => void;
  casting: boolean;
}) {
  const FRAMES: Array<{label:string; months:3|6|12}> = [
    { label: "3 Months", months: 3 },
    { label: "6 Months", months: 6 },
    { label: "12 Months", months: 12 },
  ];
  const COLORWAYS: Colorway[] = [
    "WhiteGold","BlackGold","WhiteSilver","BlackSilver",
    "WhiteCopper","BlackCopper","Sunset","Moonrise",
  ];

  return (
    <div className="flex flex-wrap items-center gap-3 mb-4">
      {/* Timeframe */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-neutral-600">Timeframe</span>
        <select
          className="px-3 py-2 rounded-md border"
          value={months}
          onChange={(e) => setMonths(Number(e.target.value) as 3|6|12)}
        >
          {FRAMES.map(f => <option key={f.months} value={f.months}>{f.label}</option>)}
        </select>
      </div>

      {/* Cloth colour */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-neutral-600">Cloth Colour</span>
        <select
          className="px-3 py-2 rounded-md border"
          value={colorway}
          onChange={(e) => setColorway(e.target.value as Colorway)}
        >
          {COLORWAYS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <button
        onClick={onCast}
        className="px-4 py-2 rounded-md bg-brandnavy text-white hover:bg-brandpink hover:text-black transition"
        disabled={casting}
      >
        {casting ? "Casting..." : "Cast Runes"}
      </button>
    </div>
  );
}
