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
  if (!match) {
    return getCurrentMonthIST();
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const shifted = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getPreviousMonthIST(date: Date = new Date()): string {
  return shiftMonth(getCurrentMonthIST(date), -1);
}

export function getNextMonthIST(date: Date = new Date()): string {
  return shiftMonth(getCurrentMonthIST(date), 1);
}

export function getCycleMonthsIST(date: Date = new Date()): {
  previousMonth: string;
  currentMonth: string;
  nextMonth: string;
  todayDate: string;
  cycleMonths: string[];
} {
  const todayDate = getTodayDateIST(date);
  const currentMonth = todayDate.slice(0, 7);
  const previousMonth = shiftMonth(currentMonth, -1);
  const nextMonth = shiftMonth(currentMonth, 1);
  return {
    previousMonth,
    currentMonth,
    nextMonth,
    todayDate,
    cycleMonths: [previousMonth, currentMonth, nextMonth],
  };
}

export function isValidMonthString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function isValidDateString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === trimmed;
}

export function isValidTimeString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value.trim());
}
