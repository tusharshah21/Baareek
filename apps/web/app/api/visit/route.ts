import { answerVisit } from '../../../server/visit.ts';

const MOST_CHARACTERS = 1_000_000;

export async function POST(request: Request): Promise<Response> {
  const text = Number(request.headers.get('content-length')) <= MOST_CHARACTERS ? await request.text() : '';
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  const reply = answerVisit(body);
  return Response.json(reply ?? { next: 'start again' }, { status: reply ? 200 : 400, headers: { 'Cache-Control': 'no-store' } });
}
