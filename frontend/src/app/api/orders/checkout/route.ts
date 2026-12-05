import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_API_URL ?? "http://127.0.0.1:8000";

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization");
  const idempotencyKey = req.headers.get("Idempotency-Key");
  if (!auth) return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
  if (!idempotencyKey) return NextResponse.json({ detail: "Idempotency-Key is required" }, { status: 400 });
  try {
    const body = await req.json();
    const res = await fetch(`${BACKEND_URL}/api/orders/checkout/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: auth,
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable", code: "BACKEND_OFFLINE" }, { status: 503 });
  }
}
