export const MM_PER_INCH = 25.4;
export const MM_PER_FOOT = 304.8;

export type UnitSystem = "metric" | "imperial";

export function mmToFeetInches(mm: number): string {
  const totalInches = mm / MM_PER_INCH;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches - feet * 12);
  if (inches === 12) return `${feet + 1}'0"`;
  return `${feet}'${inches}"`;
}

export function mmToMeters(mm: number): string {
  return `${(mm / 1000).toFixed(2)} m`;
}

export function formatMm(mm: number, unit: UnitSystem = "metric"): string {
  return unit === "metric" ? mmToMeters(mm) : mmToFeetInches(mm);
}

export function formatArea(mm2: number, unit: UnitSystem = "metric"): string {
  if (unit === "imperial") {
    const sqft = mm2 / (MM_PER_FOOT * MM_PER_FOOT);
    return `${sqft.toFixed(0)} sqft`;
  }
  return `${(mm2 / 1_000_000).toFixed(1)} m\u00b2`;
}
