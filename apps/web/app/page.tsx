import { HAS_SAVED } from './state.ts';
import { Visit } from './visit.tsx';

/** Read when the page is asked for, so the notice always matches the server. */
export const dynamic = 'force-dynamic';

export default function Page() {
  return <Visit isPractice={process.env.SARVAM_LIVE !== 'yes'} hasSaved={HAS_SAVED} />;
}
