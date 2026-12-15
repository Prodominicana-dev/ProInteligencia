import axios from "axios";

// Permisos de la persona que inició sesión. El token de Auth0 se queda en el servidor (src/lib/auth0-servidor.ts).
export async function getPermissions() {
  return await axios.get("/api/cuenta/permisos");
}

export async function getDomains(url: string) {
  return await axios.get(url);
}
