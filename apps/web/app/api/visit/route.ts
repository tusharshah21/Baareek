import { checkPick } from '../../../server/back.ts';
import { readJson } from '../../../server/request.ts';
import { answerVisit } from '../../../server/visit.ts';

export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  const reply = typeof (body as { pick?: unknown } | null)?.pick === 'string' ? checkPick(body) : answerVisit(body);
  return Response.json(reply ?? { next: 'start again' }, { status: reply ? 200 : 400, headers: { 'Cache-Control': 'no-store' } });
}
