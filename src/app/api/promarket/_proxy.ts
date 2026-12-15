// Reenvía las peticiones del portal ProMarket al servidor interno (ProMarket no se expone a internet).
import { NextRequest, NextResponse } from "next/server";

const BASE = (process.env.PROMARKET_API_URL || "http://192.168.0.38:8090").replace(/\/$/, "");

export function ipCliente(req: NextRequest): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    req.ip ||
    ""
  );
}

export async function reenviar(req: NextRequest, ruta: string, init: RequestInit = {}) {
  try {
    const r = await fetch(`${BASE}${ruta}`, {
      ...init,
      headers: { ...(init.headers || {}), "X-Forwarded-For": ipCliente(req), Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    return new NextResponse(await r.text(), {
      status: r.status,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "El servicio de ProMarket no está disponible en este momento. Intente más tarde." },
      { status: 502 }
    );
  }
}
