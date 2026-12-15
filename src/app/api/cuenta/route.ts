import { NextRequest, NextResponse } from "next/server";
import { miCuenta } from "@/src/lib/auth0-servidor";

export const dynamic = "force-dynamic";

// Campos del perfil que la persona puede cambiar; cualquier otro se ignora.
const CAMPOS = [
  "address", "documentation", "phone_number", "given_name", "family_name", "name", "gender", "country",
  "userType", "userInfoType", "knowUs", "otherKnowUsInfo", "employeeType",
];

const publico = (u: any) => ({
  email: u.email,
  name: u.name,
  given_name: u.given_name,
  family_name: u.family_name,
  created_at: u.created_at,
  user_metadata: u.user_metadata,
});

export async function GET() {
  const r = await miCuenta("");
  return r instanceof NextResponse ? r : NextResponse.json(publico(r.datos), { headers: r.cabeceras });
}

export async function PATCH(req: NextRequest) {
  const texto = await req.text();
  if (texto.length > 16 * 1024) return NextResponse.json({ error: "Demasiados datos." }, { status: 413 });
  let recibido: any;
  try {
    recibido = JSON.parse(texto)?.user_metadata;
  } catch {
    recibido = null;
  }
  if (!recibido || typeof recibido !== "object" || Array.isArray(recibido))
    return NextResponse.json({ error: "Datos no válidos." }, { status: 400 });
  const user_metadata = Object.fromEntries(CAMPOS.filter((c) => c in recibido).map((c) => [c, recibido[c]]));
  const r = await miCuenta("", { method: "PATCH", body: JSON.stringify({ user_metadata }) });
  return r instanceof NextResponse ? r : NextResponse.json(publico(r.datos), { headers: r.cabeceras });
}
