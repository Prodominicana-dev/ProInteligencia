import { NextRequest, NextResponse } from "next/server";
import { reenviar } from "../_proxy";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const cuerpo = await req.text();
  if (cuerpo.length > 32 * 1024) return NextResponse.json({ error: "Solicitud demasiado grande." }, { status: 413 });
  return reenviar(req, "/api/publico/solicitudes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: cuerpo,
  });
}
