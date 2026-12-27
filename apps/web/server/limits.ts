const HOUR = 60 * 60 * 1000;
const dayInIndia = (now: number): string => new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/**
 * How many photos, sounds and questions one phone may ask for in an hour, and how many rupees the whole app may spend in a day.
 * Kept in memory, so it starts again with the server. The day limit of a public server is in the database: see spend.ts.
 * ponytail: the hourly limits stay in memory, so on a host with many copies a phone gets them once for each copy.
 */
type Most = { photosPerHour: number; rupeesPerDay: number; soundsPerHour?: number; questionsPerHour?: number };
export class Limits {
  readonly #most: Most;
  #day = '';
  #spent = 0;
  #asked = new Map<string, number[]>();

  constructor(most: Most) {
    this.#most = most;
  }

  /** Null when it may be paid for. Its highest price counts until `finish` gives the real one. */
  start(phone: string, highest: number, now = Date.now(), what: 'photo' | 'sound' | 'question' = 'photo'): 'busy' | 'daily limit' | null {
    if (dayInIndia(now) !== this.#day) {
      this.#day = dayInIndia(now);
      this.#spent = 0;
      // Old names go, but the last hour still counts.
      for (const [name, times] of this.#asked) if (!times.some((at) => now - at < HOUR)) this.#asked.delete(name);
    }
    const most = { photo: this.#most.photosPerHour, sound: this.#most.soundsPerHour ?? 0, question: this.#most.questionsPerHour ?? 0 }[what];
    const recent = (this.#asked.get(`${what} ${phone}`) ?? []).filter((at) => now - at < HOUR);
    if (recent.length >= most) return 'busy';
    if (this.#spent + highest > this.#most.rupeesPerDay) return 'daily limit';
    this.#asked.set(`${what} ${phone}`, [...recent, now]);
    this.#spent += highest;
    return null;
  }

  /** `started`: when `start` was called. Money of yesterday is not taken off today. */
  finish(highest: number, rupees: number, started?: number): void {
    if (started !== undefined && dayInIndia(started) !== this.#day) return;
    this.#spent = Math.max(0, this.#spent - highest + rupees);
  }
}
