"use client";
import React from "react";
import Link from "next/link";
import { Spinner } from "@material-tailwind/react";
import { EyeSlashIcon } from "@heroicons/react/24/outline";
import { useCountryProfilesVisible } from "@/src/services/countryProfile/service";

// Si el administrador ocultó la sección, tanto el listado como el detalle
// de cada perfil muestran un aviso en lugar del contenido.
export default function PerfilesPaisesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { visible, isLoading } = useCountryProfilesVisible();

  if (isLoading)
    return (
      <div className="w-full h-[90vh] flex justify-center items-center">
        <Spinner />
      </div>
    );

  if (!visible)
    return (
      <div className="w-full h-[90vh] flex flex-col justify-center items-center gap-4 px-6 text-center">
        <EyeSlashIcon className="w-12 h-12 text-navy" />
        <div className="text-2xl font-bold text-black sm:text-3xl">
          Perfiles de Países no está disponible
        </div>
        <div className="max-w-md text-neutral-600">
          Esta sección se encuentra temporalmente fuera de servicio. Vuelve a
          consultarla más adelante.
        </div>
        <Link
          href="/dashboard"
          className="px-8 py-3 mt-2 font-semibold text-white duration-300 rounded-full bg-navy hover:shadow-lg hover:text-white/80"
        >
          Volver al inicio
        </Link>
      </div>
    );

  return <>{children}</>;
}
