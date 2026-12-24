/**
 * Local-date calendar gate for SueChef's seasonal "Winter Pine & Gold" theme
 * (active Dec 1 – Dec 31 inclusive, 100% offline).
 */

let holidayDateOverride: Date | null = null;

export function isHolidaySeason(dateOverride?: Date): boolean {
  const ref = dateOverride instanceof Date
    ? dateOverride
    : (holidayDateOverride instanceof Date ? holidayDateOverride : new Date());
  return ref.getMonth() === 11 && ref.getDate() >= 1 && ref.getDate() <= 31;
}

export function setHolidayDateOverride(dateStrOrNull: string | null): boolean {
  holidayDateOverride = dateStrOrNull ? new Date(dateStrOrNull) : null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('suechef:holiday-change'));
  }
  return isHolidaySeason();
}

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).isHolidaySeason = isHolidaySeason;
  (window as unknown as Record<string, unknown>).setHolidayDateOverride = setHolidayDateOverride;
}
