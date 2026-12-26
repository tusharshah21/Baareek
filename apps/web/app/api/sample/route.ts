import { readJson, timing } from '../../../server/request.ts';
import { openSample } from '../../../server/sample.ts';

export async function POST(request: Request): Promise<Response> {
  const { sample, sarvam } = await openSample(await readJson(request));
  if (!sample) return Response.json({ problem: 'no answer' }, { status: 400 });
  return Response.json(sample, { headers: { 'Cache-Control': 'no-store', 'Server-Timing': timing(sarvam, false) } });
}
