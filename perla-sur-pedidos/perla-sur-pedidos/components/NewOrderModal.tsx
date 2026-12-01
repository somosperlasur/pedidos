"use client";

import { useMemo, useState, useTransition } from "react";
import { SOURCES, type ExistingClient, type Source } from "@/lib/types";
import Modal from "./Modal";

export default function NewOrderModal({
  clientes,
  onClose,
  onCreate,
}: {
  clientes: ExistingClient[];
  onClose: () => void;
  onCreate: (input: {
    source: Source;
    nombre: string;
    celular?: string;
    usuario_instagram?: string;
    ciudad?: string;
    direccion?: string;
  }) => Promise<void>;
}) {
  const [modo, setModo] = useState<"nuevo" | "existente">("nuevo");
  const [busqueda, setBusqueda] = useState("");
  const [seleccionado, setSeleccionado] = useState<ExistingClient | null>(null);

  const [source, setSource] = useState<Source>("whatsapp");
  const [nombre, setNombre] = useState("");
  const [celular, setCelular] = useState("");
  const [usuario, setUsuario] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const needsUsuario = source === "instagram";

  const resultados = useMemo(() => {
    const q = busqueda.trim().toLowerCase().replace(/^@/, "");
    if (!q) return [];
    const qDigitos = q.replace(/\D/g, "");
    return clientes
      .filter((c) => {
        if (c.nombre.toLowerCase().includes(q)) return true;
        if (
          c.usuario_instagram &&
          c.usuario_instagram.toLowerCase().replace(/^@/, "").includes(q)
        )
          return true;
        if (
          qDigitos.length >= 3 &&
          c.celular &&
          c.celular.replace(/\D/g, "").includes(qDigitos)
        )
          return true;
        return false;
      })
      .slice(0, 6);
  }, [busqueda, clientes]);

  function elegirCliente(c: ExistingClient) {
    setSeleccionado(c);
    setNombre(c.nombre);
    setCelular(c.celular ?? "");
    setUsuario(c.usuario_instagram ?? "");
    setBusqueda("");
  }

  function quitarCliente() {
    setSeleccionado(null);
    setNombre("");
    setCelular("");
    setUsuario("");
  }

  function cambiarModo(nuevo: "nuevo" | "existente") {
    setModo(nuevo);
    setError(null);
    if (nuevo === "nuevo" && seleccionado) quitarCliente();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (modo === "existente" && !seleccionado) {
      setError("Busca y selecciona un cliente existente.");
      return;
    }
    if (!nombre.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    if (needsUsuario && !usuario.trim()) {
      setError("El usuario de Instagram es obligatorio.");
      return;
    }
    if (!needsUsuario && !celular.trim()) {
      setError("El celular es obligatorio.");
      return;
    }

    // Si viene de un cliente existente, conservamos también el otro dato de
    // contacto (por ejemplo su celular aunque ahora escriba por Instagram).
    const conservarOtro = !!seleccionado;

    startTransition(async () => {
      try {
        await onCreate({
          source,
          nombre,
          celular: needsUsuario
            ? conservarOtro
              ? celular.trim() || undefined
              : undefined
            : celular,
          usuario_instagram: needsUsuario
            ? usuario
            : conservarOtro
            ? usuario.trim() || undefined
            : undefined,
          ciudad: seleccionado?.ciudad ?? undefined,
          direccion: seleccionado?.direccion ?? undefined,
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Algo salió mal.");
      }
    });
  }

  return (
    <Modal title="Procesando" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: "nuevo", label: "Cliente nuevo" },
              { id: "existente", label: "Cliente existente" },
            ] as const
          ).map((m) => (
            <button
              type="button"
              key={m.id}
              onClick={() => cambiarModo(m.id)}
              className={`rounded-md border py-2 text-sm transition-colors ${
                modo === m.id
                  ? "border-turmeric text-turmeric bg-turmeric/10"
                  : "border-border text-muted bg-surfaceRaised"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {modo === "existente" && !seleccionado && (
          <div>
            <span className="text-sm text-muted mb-2 block">
              Buscar cliente
            </span>
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full rounded-md border border-border bg-surfaceRaised px-3 py-2 text-cream focus:border-turmeric"
              placeholder="Nombre, celular o usuario de Instagram"
              autoFocus
            />
            {busqueda.trim() && resultados.length === 0 && (
              <p className="mt-2 text-xs text-muted">
                No encontramos ese cliente. Cambia a &ldquo;Cliente
                nuevo&rdquo; para registrarlo.
              </p>
            )}
            {resultados.length > 0 && (
              <ul className="mt-2 overflow-hidden rounded-md border border-border bg-surface">
                {resultados.map((c) => (
                  <li key={c.key}>
                    <button
                      type="button"
                      onClick={() => elegirCliente(c)}
                      className="w-full border-b border-border px-3 py-2 text-left last:border-b-0 hover:bg-surfaceRaised"
                    >
                      <span className="block text-sm text-cream">
                        {c.nombre}
                      </span>
                      <span className="block text-xs text-muted">
                        {[c.celular, c.usuario_instagram, c.ciudad]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {modo === "existente" && seleccionado && (
          <div className="flex items-center justify-between rounded-md border border-border bg-surfaceRaised px-3 py-2">
            <div>
              <p className="text-xs text-muted">Cliente existente</p>
              <p className="text-sm font-medium text-cream">
                {seleccionado.nombre}
              </p>
            </div>
            <button
              type="button"
              onClick={quitarCliente}
              className="text-xs text-orange hover:underline"
            >
              Cambiar
            </button>
          </div>
        )}

        {(modo === "nuevo" || seleccionado) && (
          <>
            <div>
              <span className="text-sm text-muted mb-2 block">
                ¿Por dónde escribió?
              </span>
              <div className="grid grid-cols-2 gap-2">
                {SOURCES.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => setSource(s.id)}
                    className={`rounded-md border py-2 text-sm transition-colors ${
                      source === s.id
                        ? "border-turmeric text-turmeric bg-turmeric/10"
                        : "border-border text-muted bg-surfaceRaised"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="text-sm text-muted mb-2 block">Nombre</span>
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-md border border-border bg-surfaceRaised px-3 py-2 text-cream focus:border-turmeric"
                placeholder="Nombre del cliente"
                autoFocus={modo === "nuevo"}
              />
            </label>

            {needsUsuario ? (
              <label className="block">
                <span className="text-sm text-muted mb-2 block">
                  Usuario de Instagram
                </span>
                <input
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                  className="w-full rounded-md border border-border bg-surfaceRaised px-3 py-2 text-cream focus:border-turmeric"
                  placeholder="@usuario"
                />
              </label>
            ) : (
              <label className="block">
                <span className="text-sm text-muted mb-2 block">Celular</span>
                <input
                  value={celular}
                  onChange={(e) => setCelular(e.target.value)}
                  className="w-full rounded-md border border-border bg-surfaceRaised px-3 py-2 text-cream focus:border-turmeric"
                  placeholder="300 000 0000"
                />
              </label>
            )}
          </>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border px-4 py-2 text-sm text-muted hover:text-cream"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-turmeric px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? "Guardando…" : "Registrar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
