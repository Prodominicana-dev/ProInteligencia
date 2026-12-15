import { NextRequest, NextResponse } from "next/server";
import { ipCliente } from "../_proxy";

export const dynamic = "force-dynamic";

const BASE = (process.env.PROMARKET_API_URL || "http://192.168.0.38:8090").replace(/\/$/, "");

// PDF que Inteligencia de Mercados envió al solicitante: pide el folio y el mismo correo de la solicitud.
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const p = new URLSearchParams({
    folio: (q.get("folio") || "").slice(0, 20),
    correo: (q.get("correo") || "").slice(0, 160),
    n: (q.get("n") || "").slice(0, 2),
  });
  try {
    const r = await fetch(`${BASE}/api/publico/ficha?${p}`, {
      headers: { "X-Forwarded-For": ipCliente(req) },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    return new NextResponse(await r.arrayBuffer(), {
      status: r.status,
      headers: {
        "Content-Type": r.headers.get("content-type") || "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        ...(r.ok ? { "Content-Disposition": r.headers.get("content-disposition") || "attachment" } : {}),
      },
    });
  } catch {
    return NextResponse.json({ error: "No se pudo descargar la ficha. Intente más tarde." }, { status: 502 });
  }
}
