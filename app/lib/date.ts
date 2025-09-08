import { WHEEL } from "./geometry";


export function addMonths(dt: Date, months: number) {
const d = new Date(dt.getTime());
const whole = Math.trunc(months);
const frac = months - whole;
// Add whole months
d.setMonth(d.getMonth() + whole);
if (frac !== 0) {
// Approximate fractional month as 30.437 days (avg Gregorian month)
const days = frac * 30.437;
d.setDate(d.getDate() + Math.round(days));
}
return d;
}


//maps distance on the cloth to the date it represents
// ratio: 0..1 (0=center, 1=edge)
// frameMonths: e.g. 3 months from center to header ring (0.75 ratio)
// base: starting date (default now)
export function dateFromRatio(ratio: number, frameMonths: 3 | 6 | 12, base = new Date()) {
// Linear scale: months per unit radius so that 0.75 -> frameMonths
const monthsPerR = frameMonths / WHEEL.headerRatio; // e.g. 3 / 0.75 = 4
const months = ratio * monthsPerR;
return addMonths(base, months);
}

// Formats date like "March 3rd, 2025"
export function formatDateHuman(d: Date, locale = "en-CA") {
const day = d.getDate();
const suffix = (n: number) => {
const j = n % 10, k = n % 100;
if (j === 1 && k !== 11) return "st";
if (j === 2 && k !== 12) return "nd";
if (j === 3 && k !== 13) return "rd";
return "th";
};
const month = d.toLocaleString(locale, { month: "long" });
const year = d.getFullYear();
return `${month} ${day}${suffix(day)}, ${year}`;
}