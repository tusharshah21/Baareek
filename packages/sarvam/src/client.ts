const ORIGIN = 'https://api.sarvam.ai';
export const GST = 1.18;
/** The project owner's hard stop for one run, in rupees with GST. */
const HIGHEST_LIMIT = 20;
const ATTEMPTS = 4;
const LONGEST_WAIT = 60_000;
const TIMEOUT = 90_000;

export type SarvamFailure = 'no credits' | 'over budget' | 'busy' | 'refused' | 'no answer' | 'bad reply' | 'job failed';

export class SarvamError extends Error {
  readonly code: SarvamFailure;
  readonly status: number | null;

  constructor(code: SarvamFailure, status: number | null, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/** One step, such as reading a label. Rupees include GST. */
export type Call = { what: string; seconds: number; rupees: number };
type Options = { key: string; limit: number; fetch?: typeof fetch; wait?: (ms: number) => Promise<void> };

/** Only the machine-readable code. The message in a reply can repeat what we sent. */
function errorCode(body: string): string {
  const code = /"code"\s*:\s*"([\w-]{1,60})"/.exec(body)?.[1];
  return code ? `, ${code}` : '';
}

/** Every call to Sarvam goes through here. Server only: it holds the key. */
export class Sarvam {
  readonly #key: string;
  readonly #limit: number;
  readonly #fetch: typeof fetch;
  #reserved = 0;
  #isStopped = false;
  readonly wait: (ms: number) => Promise<void>;
  readonly calls: Call[] = [];

  constructor({ key, limit, fetch: send = fetch, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }: Options) {
    if ('document' in globalThis) throw new Error('Call Sarvam from the server only.');
    if (key.trim() === '') throw new Error('SARVAM_API_KEY is missing.');
    if (!(limit > 0 && limit <= HIGHEST_LIMIT)) throw new Error(`The limit must be above 0 and at most ${HIGHEST_LIMIT} rupees.`);
    this.#key = key;
    this.#limit = limit;
    this.#fetch = send;
    this.wait = wait;
  }

  /** Rupees with GST, worked out from published prices, not from a bill. */
  get spent(): number {
    return this.calls.reduce((sum, { rupees }) => sum + rupees, 0);
  }

  /** Also counts each step that is still running, at its highest price. */
  get mostSpent(): number {
    return this.spent + this.#reserved;
  }

  /** No new step from now on. A step that is running already is in `mostSpent`. */
  stop(): void {
    this.#isStopped = true;
  }

  /**
   * Records the time and cost of one step. It does not start if its highest price could pass the limit.
   * Prices are before GST. A step that fails counts at its highest price, because it may have been charged.
   */
  async step<T>(what: string, highestPrice: number, run: () => Promise<{ value: T; price: number }>): Promise<T> {
    const most = highestPrice * GST;
    if (this.#isStopped) throw new SarvamError('over budget', null, `Stopped before "${what}": the request is over.`);
    if (this.spent + this.#reserved + most > this.#limit) {
      throw new SarvamError('over budget', null, `Stopped before "${what}": it could pass the limit of ${this.#limit} rupees.`);
    }
    this.#reserved += most;
    const start = performance.now();
    let rupees = most;
    try {
      const { value, price } = await run();
      rupees = price * GST;
      return value;
    } finally {
      this.#reserved -= most;
      this.calls.push({ what, seconds: (performance.now() - start) / 1000, rupees });
    }
  }

  /**
   * One request. Only 429 and 503 are repeated: https://docs.sarvam.ai/api/getting-started/errors-troubleshooting
   * A lost connection is not, because the first try may have been charged.
   */
  async request(path: string, init: { method?: 'POST'; headers?: Record<string, string>; body?: string | FormData } = {}): Promise<unknown> {
    for (let attempt = 1; ; attempt += 1) {
      const { status, ok, body, retryAfter } = await this.#send(path, init);
      if (ok) {
        try {
          return JSON.parse(body) as unknown;
        } catch {
          throw new SarvamError('bad reply', status, `The reply from ${path} is not JSON.`);
        }
      }
      const detail = `${path} (${status}${errorCode(body)})`;
      if (status === 402) throw new SarvamError('no credits', status, `The Sarvam credits have run out: ${detail}.`);
      if (status !== 429 && status !== 503) throw new SarvamError('refused', status, `Sarvam refused ${detail}.`);
      if (attempt === ATTEMPTS) throw new SarvamError('busy', status, `Sarvam is still busy after ${ATTEMPTS} tries: ${detail}.`);
      const asked = Number(retryAfter) * 1000;
      await this.wait(asked > 0 ? Math.min(asked, LONGEST_WAIT) : 1000 * 2 ** (attempt - 1));
    }
  }

  async #send(path: string, { headers, ...init }: Parameters<Sarvam['request']>[1] & object) {
    try {
      const response = await this.#fetch(ORIGIN + path, {
        ...init,
        headers: { ...headers, 'api-subscription-key': this.#key },
        // Following a redirect would send the key to another address.
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT),
      });
      return { status: response.status, ok: response.ok, body: await response.text(), retryAfter: response.headers.get('retry-after') };
    } catch {
      throw new SarvamError('no answer', null, `No answer from ${path}.`);
    }
  }
}
