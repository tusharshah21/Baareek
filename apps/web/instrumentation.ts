/** Stops the server before it can spend anything without a limit that lasts. Practice mode on this computer needs no settings. */
export function checkSettings(): void {
  const { SARVAM_LIVE, VERCEL, SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  const isLive = SARVAM_LIVE === 'yes';
  const needed = [
    // Each copy of the server would make its own key, and refuse the readings of the others.
    ...(isLive || VERCEL ? ['READING_SIGNING_KEY'] : []),
    ...(isLive ? ['SARVAM_API_KEY'] : []),
    // Vercel runs many short-lived copies, and a limit in memory starts again with each. Half of the settings is a mistake.
    ...(isLive && (VERCEL || SUPABASE_URL || SUPABASE_SECRET_KEY) ? ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'] : []),
  ];
  const missing = needed.filter((name) => !process.env[name]);
  if (missing.length > 0) throw new Error(`These settings are missing: ${missing.join(', ')}.`);
}

/** Runs once before the server takes a request. An error here stops it: https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation */
export function register(): void {
  checkSettings();
}
