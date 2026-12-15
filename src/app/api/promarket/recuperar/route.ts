import { NextRequest, NextResponse } from "next/server";
import { reenviar } from "../_proxy";

export const dynamic = "force-dynamic";

// «¿Perdiste tu número?»: ProMarket manda los números de seguimiento al correo de la solicitud.
export async function POST(req: NextRequest) {
  const cuerpo = await req.text();
  if (cuerpo.length > 2048) return NextResponse.json({ error: "Solicitud demasiado grande." }, { status: 413 });
  return reenviar(req, "/api/publico/recuperar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: cuerpo,
  });
}
