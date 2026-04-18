const MONTH_SHORT = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

function toDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function getISOWeekNumber(date: Date): number {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((d.getTime() - yearStart.getTime()) / 86400000);
  return Math.ceil((diffDays + 1) / 7);
}

export function getISOWeekYear(date: Date): number {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  return d.getUTCFullYear();
}

export function getISOWeeksInYear(year: number): number {
  const dec28 = new Date(Date.UTC(year, 11, 28));
  return getISOWeekNumber(dec28);
}

export function getWeekKey(year: number, week: number): string {
  return `${year}-W${String(week).padStart(2, "0")}`;
}

export function parseWeekKey(key: string): { year: number; week: number } {
  const match = key.match(/^(\d{4})-W(\d{2})$/);
  if (!match) throw new Error(`Invalid week key: ${key}`);
  return { year: Number(match[1]), week: Number(match[2]) };
}

export function getWeekDateRange(
  year: number,
  week: number
): { start: Date; end: Date } {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));
  const start = new Date(week1Monday);
  start.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return { start, end };
}

export function formatWeekRange(start: Date, end: Date): string {
  const sd = start.getUTCDate();
  const sm = start.getUTCMonth();
  const sy = start.getUTCFullYear();
  const ed = end.getUTCDate();
  const em = end.getUTCMonth();
  const ey = end.getUTCFullYear();
  if (sm === em && sy === ey) {
    return `${sd}–${ed} ${MONTH_SHORT[sm]}`;
  }
  if (sy === ey) {
    return `${sd} ${MONTH_SHORT[sm]} – ${ed} ${MONTH_SHORT[em]}`;
  }
  return `${sd} ${MONTH_SHORT[sm]} ${sy} – ${ed} ${MONTH_SHORT[em]} ${ey}`;
}

export function getDateKeysInWeek(year: number, week: number): string[] {
  const { start } = getWeekDateRange(year, week);
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    keys.push(toDateKey(d));
  }
  return keys;
}

export function getWeekKeyFromDateKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return getWeekKey(getISOWeekYear(d), getISOWeekNumber(d));
}

export interface YearWeek {
  weekKey: string;
  weekNumber: number;
  start: Date;
  end: Date;
  rangeLabel: string;
  startDateKey: string;
  endDateKey: string;
}

export function buildYearWeeks(year: number): YearWeek[] {
  const count = getISOWeeksInYear(year);
  const weeks: YearWeek[] = [];
  for (let w = 1; w <= count; w++) {
    const { start, end } = getWeekDateRange(year, w);
    weeks.push({
      weekKey: getWeekKey(year, w),
      weekNumber: w,
      start,
      end,
      rangeLabel: formatWeekRange(start, end),
      startDateKey: toDateKey(start),
      endDateKey: toDateKey(end),
    });
  }
  return weeks;
}

export function getMondayDateKey(year: number, week: number): string {
  const { start } = getWeekDateRange(year, week);
  return toDateKey(start);
}
