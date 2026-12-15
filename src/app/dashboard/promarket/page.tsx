"use client";
// ProMarket · portal público de mercados de exportación (Dirección de Inteligencia de Mercados).
// El contenido vive en /public/promarket (lo genera promarket/codigo_extra/exportar_a_prointeligencia.py);
// las solicitudes pasan por /api/promarket hacia el servidor interno de ProMarket.
import React, { useEffect, useRef, useState } from "react";
import { PM_VERSION } from "./version";

const SCRIPTS = ["d3.min.js", "pm_mundo.js", "pm_geo.js", "promarket_publico.js", "portal.js"];

// Una sola carga por script: al montar dos veces (modo desarrollo o al volver a la página) la segunda espera a que
// termine la primera; antes daba por cargado un script que aún se estaba descargando y salía «No se pudo cargar».
const cargas = new Map<string, Promise<void>>();

function cargarScript(nombre: string): Promise<void> {
  let p = cargas.get(nombre);
  if (!p) {
    p = insertarScript(nombre);
    p.catch(() => cargas.delete(nombre));
    cargas.set(nombre, p);
  }
  return p;
}

function insertarScript(nombre: string): Promise<void> {
  const src = `/promarket/${nombre}?v=${PM_VERSION}`;
  return new Promise((ok, mal) => {
    document.querySelector(`script[data-pm="${nombre}"]`)?.remove();
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.dataset.pm = nombre;
    s.onload = () => ok();
    s.onerror = () => mal(new Error(nombre));
    document.body.appendChild(s);
  });
}

export default function Page() {
  const raiz = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");

  useEffect(() => {
    let vivo = true;
    let desmontar: (() => void) | undefined;
    const w = window as any;
    w.PMP_API = "/api/promarket";
    w.PMP_TITULO = " · ProMarket · ProInteligencia";
    (async () => {
      try {
        const html = await fetch(`/promarket/vistas.html?v=${PM_VERSION}`).then((r) => {
          if (!r.ok) throw new Error("vistas");
          return r.text();
        });
        for (const s of SCRIPTS) await cargarScript(s);
        if (!vivo || !raiz.current) return;
        raiz.current.innerHTML = html;
        desmontar = w.PMPortal.iniciar();
        setEstado("listo");
      } catch {
        if (vivo) setEstado("error");
      }
    })();
    return () => {
      vivo = false;
      if (desmontar) desmontar();
    };
  }, []);

  return (
    <>
      <link rel="stylesheet" href={`/promarket/promarket.css?v=${PM_VERSION}`} />
      <div className="pm-root">
        {estado === "cargando" && (
          <div className="flex items-center justify-center py-24 text-navy font-montserrat">Cargando ProMarket…</div>
        )}
        {estado === "error" && (
          <div className="flex items-center justify-center py-24 text-red-700 font-montserrat">
            No se pudo cargar ProMarket. Recarga la página.
          </div>
        )}
        <div ref={raiz} />
      </div>
    </>
  );
}
