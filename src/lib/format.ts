/** "2027-03-11" to "Thu, Mar 11" */
export const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
}

/** "13:30" to "1:30 PM" */
export function formatTime(time: string): string {
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

export function formatWindow(start: string | null, end: string | null): string {
  if (start && end) return `${formatTime(start)} to ${formatTime(end)}`;
  if (start) return `After ${formatTime(start)}`;
  if (end) return `Before ${formatTime(end)}`;
  return "7:00 AM to 5:00 PM";
}

export const formatPounds = (pounds: number) => `${pounds.toLocaleString("en-US")} lb`;
