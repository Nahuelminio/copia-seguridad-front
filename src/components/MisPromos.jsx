import React, { useEffect, useState } from "react";
import axios from "../utils/axiosInstance";
import { toast } from "react-toastify";

const fmt = (n) => "$" + Math.round(Number(n || 0)).toLocaleString("es-AR");

// Las promos que activó el admin. El vendedor elige un sabor por pod,
// revisa y confirma; se cargan todas las ventas juntas o ninguna.
export default function MisPromos({ onVendida }) {
  const [promos, setPromos] = useState([]);
  const [promo, setPromo] = useState(null);   // la que está armando
  const [elegidos, setElegidos] = useState([]); // [{id, nombre, modelo}]
  const [revisando, setRevisando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const cargar = () => axios.get("/promos-vendedor/activas").then((r) => setPromos(r.data)).catch(() => {});
  useEffect(() => { cargar(); }, []);

  if (!promos.length) return null;

  // Stock que queda de un sabor descontando lo ya elegido
  const usados = (id) => elegidos.filter((e) => e.id === id).length;
  const lleno = promo && elegidos.length >= promo.cantidad;

  const elegir = (s, m) => {
    if (lleno || usados(s.id) >= s.stock) return;
    setElegidos([...elegidos, { id: s.id, nombre: s.nombre, modelo: m.nombre.split(" - ")[0] }]);
  };
  const cerrar = () => { setPromo(null); setElegidos([]); setRevisando(false); };

  const confirmar = async () => {
    setEnviando(true);
    try {
      await axios.post(`/promos-vendedor/${promo.id}/vender`, { gustos: elegidos.map((e) => e.id) });
      toast.success(`Promo cargada: cobrás ${fmt(promo.precio_total)}, ganás ${fmt(promo.ganancia)}`);
      cerrar(); cargar(); onVendida?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || "No se pudo cargar la promo");
      setRevisando(false); cargar();
    } finally { setEnviando(false); }
  };

  const card = { background: "#111827", border: "1px solid #7c3aed", borderRadius: 12, padding: 16 };

  return (
    <div style={card} className="mb-4">
      <div style={{ color: "#c4b5fd", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.6px" }} className="mb-2">
        Promos activas
      </div>

      {!promo && (
        <div className="d-grid gap-2">
          {promos.map((p) => (
            <button key={p.id} className="btn text-start" onClick={() => setPromo(p)}
              style={{ background: "#1e1b4b", border: "1px solid #4c1d95", color: "#fff", borderRadius: 10 }}>
              <div className="fw-bold">{p.nombre}</div>
              <div style={{ fontSize: "0.8rem", color: "#c4b5fd" }}>
                Cobrás {fmt(p.precio_total)} · ganás <span style={{ color: "#4ade80" }}>{fmt(p.ganancia)}</span>
                {p.restantes != null && <span style={{ color: "#fbbf24" }}> · quedan {p.restantes}</span>}
              </div>
            </button>
          ))}
        </div>
      )}

      {promo && !revisando && (
        <>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fw-bold" style={{ color: "#fff" }}>{promo.nombre}</span>
            <button className="btn btn-sm btn-outline-light" onClick={cerrar}>Cancelar</button>
          </div>
          <div className="small mb-2" style={{ color: "#cbd5e1" }}>
            Elegí {promo.cantidad} sabores ({elegidos.length}/{promo.cantidad})
          </div>

          {elegidos.length > 0 && (
            <div className="d-flex flex-wrap gap-1 mb-2">
              {elegidos.map((e, i) => (
                <button key={i} className="btn btn-sm" title="Sacar"
                  onClick={() => setElegidos(elegidos.filter((_, j) => j !== i))}
                  style={{ background: "#4c1d95", color: "#fff", fontSize: "0.78rem" }}>
                  {e.modelo} · {e.nombre} ✕
                </button>
              ))}
            </div>
          )}

          {promo.modelos.map((m) => (
            <div key={m.id} className="mb-2">
              <div style={{ color: "#94a3b8", fontSize: "0.8rem" }}>{m.nombre}</div>
              {m.sabores.length === 0 ? (
                <div className="text-white-50 small">Sin stock</div>
              ) : (
                <div className="d-flex flex-wrap gap-1">
                  {m.sabores.map((s) => {
                    const quedan = s.stock - usados(s.id);
                    const off = lleno || quedan <= 0;
                    return (
                      <button key={s.id} className="btn btn-sm" disabled={off} onClick={() => elegir(s, m)}
                        style={{ background: "#1e293b", color: off ? "#475569" : "#e2e8f0",
                          border: "1px solid #334155", fontSize: "0.78rem" }}>
                        {s.nombre} <span style={{ color: "#64748b" }}>({quedan})</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          <button className="btn btn-success w-100 mt-2" disabled={!lleno} onClick={() => setRevisando(true)}>
            Revisar promo
          </button>
        </>
      )}

      {promo && revisando && (
        <>
          <div className="fw-bold mb-2" style={{ color: "#fff" }}>¿Está bien?</div>
          {elegidos.map((e, i) => (
            <div key={i} style={{ color: "#e2e8f0", fontSize: "0.9rem", borderTop: "1px solid #1e293b" }} className="py-1">
              {e.modelo} — {e.nombre}
            </div>
          ))}
          <div className="mt-2" style={{ color: "#cbd5e1", fontSize: "0.9rem" }}>
            Cobrás <b>{fmt(promo.precio_total)}</b> · ganás <b style={{ color: "#4ade80" }}>{fmt(promo.ganancia)}</b> ·
            rendís <b>{fmt(promo.rinde)}</b>
          </div>
          <div className="d-flex gap-2 mt-3">
            <button className="btn btn-outline-light flex-fill" disabled={enviando} onClick={() => setRevisando(false)}>Volver</button>
            <button className="btn btn-success flex-fill" disabled={enviando} onClick={confirmar}>
              {enviando ? "Cargando…" : "Confirmar"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
