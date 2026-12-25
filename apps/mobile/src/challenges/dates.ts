// Challenge dates are plain calendar days ("2027-01-04") in the person's own time zone.
const DAY = 86_400_000;
const utc = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

// 1 on the first day, 0 the day before it starts.
export function dayNumber(startDate: string, date = new Date()): number {
  return Math.round((utc(date) - Date.parse(`${startDate}T00:00:00Z`)) / DAY) + 1;
}

export function toDateText(date: Date): string {
  return new Date(utc(date)).toISOString().slice(0, 10);
}

export function longDate(startDate: string): string {
  const [year, month, day] = startDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}
