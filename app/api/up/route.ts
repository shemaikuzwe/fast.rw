// Receives upload test data and discards it without buffering.
export async function POST(request: Request) {
  await request.body?.pipeTo(new WritableStream());
  return new Response(null, { status: 204 });
}
