import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_API_URL ?? "http://127.0.0.1:8000";

export async function GET(req: NextRequest) {
  try {
    const search = req.nextUrl.searchParams.toString();
    const url = `${BACKEND_URL}/api/products/${search ? `?${search}` : ""}`;
    const auth = req.headers.get("authorization");
    const res = await fetch(url, {
      cache: "no-store",
      headers: auth ? { Authorization: auth } : undefined,
    });
    const data = await res.json().catch(() => []);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable", code: "BACKEND_OFFLINE" }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = req.headers.get("authorization");
    const body = await req.json();
    const res = await fetch(`${BACKEND_URL}/api/products/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: auth } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ detail: "Backend unreachable", code: "BACKEND_OFFLINE" }, { status: 503 });
  }
}
