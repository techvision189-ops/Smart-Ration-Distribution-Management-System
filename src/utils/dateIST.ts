const IST_TIMEZONE = 'Asia/Kolkata';

export function getTodayDateIST(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getCurrentMonthIST(date: Date = new Date()): string {
  return getTodayDateIST(date).slice(0, 7);
}

export function shiftMonth(monthYear: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthYear);
  if (!match) return getCurrentMonthIST();
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const shifted = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getCycleMonthsIST(date: Date = new Date()): string[] {
  const cur = getCurrentMonthIST(date);
  return [shiftMonth(cur, 1), cur, shiftMonth(cur, -1)];
}
