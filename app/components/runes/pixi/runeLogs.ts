// components/runes/pixi/runeLogs.ts (or wherever you placed it)
import { RUNE_DISPLAY, RuneId } from "../../../lib/runes";

export type FaceUpLog = {
  id: RuneId;
  name: string;
  house: string;
  date: string;
};

export function rowsToFaceUpLogs(
  rows: Array<{
    runeID: RuneId;
    FaceUp: boolean;
    house: string;
    date: string;
    distanceFromCenter: number;
  }>
): FaceUpLog[] {
  return rows
    .filter((r) => r.FaceUp)
    .sort((a, b) => a.distanceFromCenter - b.distanceFromCenter)
    .map((r) => ({
      id: r.runeID,
      name: RUNE_DISPLAY[r.runeID],
      house: r.house,
      date: r.date,
    }));
}
