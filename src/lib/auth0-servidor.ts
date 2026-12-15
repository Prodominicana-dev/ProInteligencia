// Acceso a la Management API de Auth0. SOLO servidor: aquí se usa API_CLIENT_SECRET, que nunca debe llegar al navegador.
// No importar desde componentes con "use client" ni agregar estas variables a `env` en next.config.js (eso las publica).
import { NextResponse } from "next/server";
import { getSession } from "@auth0/nextjs-auth0";

if (typeof window !== "undefined") throw new Error("auth0-servidor es solo para el servidor.");

let guardado: { token: string; vence: number } | null = null;
let pidiendo: Promise<string> | null = null;

async function pedirToken(): Promise<string> {
  const r = await fetch(`${process.env.AUTH0_ISSUER_BASE_URL}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.API_CLIENT_ID || "",
      client_secret: process.env.API_CLIENT_SECRET || "",
      audience: process.env.API_IDENTIFIER || "",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`Auth0 no entregó el token (${r.status})`);
  const d = await r.json();
  guardado = { token: d.access_token, vence: Date.now() + (Number(d.expires_in) || 3600) * 1000 };
  return d.access_token;
}

async function tokenServidor(): Promise<string> {
  // Se renueva un minuto antes de vencer; las peticiones simultáneas esperan la misma.
  if (guardado && guardado.vence - 60_000 > Date.now()) return guardado.token;
  if (!pidiendo) pidiendo = pedirToken().finally(() => { pidiendo = null; });
  return pidiendo;
}

/** Llama a /api/v2/users/{sub}{ruta} SIEMPRE con el usuario de la sesión: nadie puede pedir la cuenta de otro. */
export async function miCuenta(ruta: "" | "/permissions", init: RequestInit = {}) {
  const cabeceras = { "Cache-Control": "no-store" };
  const sub = (await getSession().catch(() => null))?.user?.sub;
  if (!sub) return NextResponse.json({ error: "Inicia sesión." }, { status: 401, headers: cabeceras });
  try {
    const url = `${process.env.AUTH0_ISSUER_BASE_URL}/api/v2/users/${encodeURIComponent(sub)}${ruta}`;
    const llamar = async () =>
      fetch(url, {
        ...init,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await tokenServidor()}` },
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
    let r = await llamar();
    if (r.status === 401) {
      guardado = null; // token revocado (p. ej. al cambiar la clave): se pide otro una vez
      r = await llamar();
    }
    if (!r.ok) throw new Error(`Auth0 respondió ${r.status}`);
    return { datos: await r.json(), cabeceras };
  } catch (e) {
    console.error("Cuenta de Auth0:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo consultar tu cuenta." }, { status: 502, headers: cabeceras });
  }
}
