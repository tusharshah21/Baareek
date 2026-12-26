const HOUR = 60 * 60 * 1000;
const dayInIndia = (now: number): string => new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/**
 * How many photos one phone may send in an hour, and how many rupees the whole app may spend in a day.
 * ponytail: kept in memory, so it starts again with the server. Task 6.7 moves the day limit to the database.
 */
export class Limits {
  readonly #most: { photosPerHour: number; rupeesPerDay: number };
  #day = '';
  #spent = 0;
  #photos = new Map<string, number[]>();

  constructor(most: { photosPerHour: number; rupeesPerDay: number }) {
    this.#most = most;
  }

  /** Null when the photo may be read. Its highest price counts until `finish` gives the real one. */
  start(phone: string, highest: number, now = Date.now()): 'busy' | 'daily limit' | null {
    if (dayInIndia(now) !== this.#day) {
      this.#day = dayInIndia(now);
      this.#spent = 0;
      this.#photos.clear();
    }
    const recent = (this.#photos.get(phone) ?? []).filter((at) => now - at < HOUR);
    if (recent.length >= this.#most.photosPerHour) return 'busy';
    if (this.#spent + highest > this.#most.rupeesPerDay) return 'daily limit';
    this.#photos.set(phone, [...recent, now]);
    this.#spent += highest;
    return null;
  }

  finish(highest: number, rupees: number): void {
    this.#spent = Math.max(0, this.#spent - highest + rupees);
  }
}
