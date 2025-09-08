

export type Colorway =
| "WhiteGold" | "BlackGold" | "WhiteSilver" | "BlackSilver"
| "WhiteCopper" | "BlackCopper" | "Sunset" | "Moonrise";

// Display names for the UI (user-friendly with spaces)
export const COLORWAY_DISPLAY: Record<Colorway, string> = {
  "WhiteGold": "White Gold",
  "BlackGold": "Black Gold", 
  "WhiteSilver": "White Silver",
  "BlackSilver": "Black Silver",
  "WhiteCopper": "White Copper",
  "BlackCopper": "Black Copper",
  "Sunset": "Sunset",
  "Moonrise": "Moonrise",
};

export const RUNE_IDS = [
"1.Fehu","2.Uruz","3.Thurisaz","4.Ansuz","5.Raidho","6.Kenaz","7.Gebo","8.Wunjo",
"9.Hagalaz","10.Nauthiz","11.Isa","12.Jera","13.Ihwaz","14.Perthro","15.Algiz","16.Sowilo",
"17.Tiwaz","18.Berkano","19.Ehwaz","20.Mannaz","21.Laguz","22.Ingwaz","23.Dagaz","24.Othala",
"25.Wyrd"
] as const;

export type RuneId = typeof RUNE_IDS[number];

export const RUNE_DISPLAY: Record<RuneId,string> = {
"1.Fehu": "Fehu", "2.Uruz": "Uruz", "3.Thurisaz": "Thurisaz", "4.Ansuz": "Ansuz", "5.Raidho": "Raidho",
"6.Kenaz": "Kenaz", "7.Gebo": "Gebo", "8.Wunjo": "Wunjo", "9.Hagalaz": "Hagalaz", "10.Nauthiz": "Nauthiz",
"11.Isa": "Isa", "12.Jera": "Jera", "13.Ihwaz": "Ihwaz", "14.Perthro": "Perthro", "15.Algiz": "Algiz",
"16.Sowilo": "Sowilo", "17.Tiwaz": "Tiwaz", "18.Berkano": "Berkano", "19.Ehwaz": "Ehwaz", "20.Mannaz": "Mannaz",
"21.Laguz": "Laguz", "22.Ingwaz": "Ingwaz", "23.Dagaz": "Dagaz", "24.Othala": "Othala", "25.Wyrd": "Wyrd"
};

export const HOUSES = [
"First House","Second House","Third House","Fourth House","Fifth House",
"Sixth House","Seventh House","Eighth House","Ninth House","Tenth House",
"Eleventh House","Twelfth House"
] as const;

export const CANVAS_BG: Record<Colorway, number> = {
"BlackGold": 0x000000,
"BlackSilver": 0x000000,
"BlackCopper": 0x000000,
"WhiteGold": 0xffffff,
"WhiteSilver": 0xffffff,
"WhiteCopper": 0xffffff,
"Sunset": 0xffffff,
"Moonrise": 0xffffff,
};

export const clothUrl = (cw: Colorway) =>
  `/RuneCloths/${cw}.png`;   // Remove encodeURIComponent

export const backUrl = (cw: Colorway) =>
  `/Runes/BACKS/${cw}.png`;  // Remove encodeURIComponent

export const faceUrl = (cw: Colorway, id: RuneId) =>
  `/Runes/${cw}/${id}.png`; // Remove encodeURIComponent, keep .PNG
