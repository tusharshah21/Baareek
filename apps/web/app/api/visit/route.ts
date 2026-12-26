import { readJson } from '../../../server/request.ts';
import { answerVisit } from '../../../server/visit.ts';

export async function POST(request: Request): Promise<Response> {
  const reply = answerVisit(await readJson(request));
  return Response.json(reply ?? { next: 'start again' }, { status: reply ? 200 : 400, headers: { 'Cache-Control': 'no-store' } });
}
