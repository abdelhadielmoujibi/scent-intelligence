import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_API_URL ?? "http://127.0.0.1:8000";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = req.headers.get("authorization");
  if (!auth) return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
  try {
    const { id } = await context.params;
    const res = await fetch(`${BACKEND_URL}/api/predictions/sessions/${id}/predict/`, {
      method: "POST",
      headers: { Authorization: auth },
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable", code: "BACKEND_OFFLINE" }, { status: 503 });
  }
}
