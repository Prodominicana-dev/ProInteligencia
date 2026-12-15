import { NextRequest } from "next/server";
import { reenviar } from "../_proxy";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const p = new URLSearchParams({ folio: (q.get("folio") || "").slice(0, 20), correo: (q.get("correo") || "").slice(0, 160) });
  return reenviar(req, `/api/publico/seguimiento?${p}`);
}
