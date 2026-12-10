import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_API_URL ?? "http://127.0.0.1:8000";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = req.headers.get("authorization");
    const sessionToken = req.headers.get("x-session-token");
    const res = await fetch(`${BACKEND_URL}/api/offers/sessions/${id}/evaluate/`, {
      method: "POST",
      headers: {
        ...(auth ? { Authorization: auth } : {}),
        ...(sessionToken ? { "X-Session-Token": sessionToken } : {}),
      },
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable", code: "BACKEND_OFFLINE" }, { status: 503 });
  }
}
