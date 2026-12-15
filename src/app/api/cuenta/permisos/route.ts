import { NextResponse } from "next/server";
import { miCuenta } from "@/src/lib/auth0-servidor";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await miCuenta("/permissions");
  if (r instanceof NextResponse) return r;
  return NextResponse.json(
    (r.datos as any[]).map((p) => ({ permission_name: p.permission_name })),
    { headers: r.cabeceras }
  );
}
