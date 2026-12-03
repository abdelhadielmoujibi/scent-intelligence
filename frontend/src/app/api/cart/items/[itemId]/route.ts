import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_API_URL ?? "http://127.0.0.1:8000";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  const auth = req.headers.get("authorization");
  if (!auth) return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
  try {
    const { itemId } = await context.params;
    const body = await req.json();
    const res = await fetch(`${BACKEND_URL}/api/cart/items/${itemId}/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: auth },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable", code: "BACKEND_OFFLINE" }, { status: 503 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  const auth = req.headers.get("authorization");
  if (!auth) return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
  try {
    const { itemId } = await context.params;
    const res = await fetch(`${BACKEND_URL}/api/cart/items/${itemId}/`, {
      method: "DELETE",
      headers: { Authorization: auth },
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable", code: "BACKEND_OFFLINE" }, { status: 503 });
  }
}
