import { UserFacingError } from "./claude";

const HOUR = 60 * 60 * 1000;

/**
 * Keeps a public app from running up a bill. Counts live in memory, so each
 * server instance has its own and a restart clears them. The spend limit on the
 * API key itself is the hard stop.
 */
export class UsageLimits {
  private visitors = new Map<string, number[]>();
  private day = "";
  private today = 0;

  constructor(private perVisitorHour: number, private perDay: number) {}

  /** Counts one request, or throws if the visitor or the app is over its limit. */
  count(visitor: string, now = Date.now()): void {
    const day = new Date(now).toISOString().slice(0, 10);
    if (day !== this.day) {
      this.day = day;
      this.today = 0;
      this.visitors.clear();
    }
    const recent = (this.visitors.get(visitor) ?? []).filter((time) => now - time < HOUR);
    if (recent.length >= this.perVisitorHour) {
      throw new UserFacingError("You've reached the hourly limit. The saved sample orders still work.", 429);
    }
    if (this.today >= this.perDay) {
      throw new UserFacingError("The app has reached today's limit. The saved sample orders still work.", 429);
    }
    recent.push(now);
    this.visitors.set(visitor, recent);
    this.today += 1;
  }
}

const setting = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

export const limits = new UsageLimits(setting("VISITOR_HOURLY_LIMIT", 20), setting("DAILY_LIMIT", 300));

export const visitorOf = (request: Request) =>
  request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
