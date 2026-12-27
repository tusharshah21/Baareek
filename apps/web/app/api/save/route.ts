import { readJson } from '../../../server/request.ts';
import { isThisComputer, labelFile } from '../../../server/save.ts';

/** Gives the checked label back as a file. Nothing is kept here. */
export async function POST(request: Request): Promise<Response> {
  if (!isThisComputer(request)) return Response.json({ problem: 'no answer' }, { status: 403 });
  const file = labelFile(await readJson(request));
  return Response.json(file ?? { problem: 'start again' }, { status: file ? 200 : 400, headers: { 'Cache-Control': 'no-store' } });
}
