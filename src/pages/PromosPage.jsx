import React, { useEffect, useState } from "react";
import axios from "../utils/axiosInstance";
import { toast } from "react-toastify";
import PromosVendedor from "../components/PromosVendedor";

const fmt = (n) => "$" + Math.round(Number(n || 0)).toLocaleString("es-AR");
const num = (n) => (Number.isInteger(n) ? n : Number(n || 0).toFixed(1)).toLocaleString("es-AR");
const hoy = () => new Date().toLocaleDateString("en-CA");
const haceDias = (d) => { const f = new Date(); f.setDate(f.getDate() - d); return f.toLocaleDateString("en-CA"); };
const ddmm = (s) => String(s).slice(0, 10).split("-").reverse().slice(0, 2).join("/");

const PERIODOS = [
  { key: "7", label: "7 días", desde: () => haceDias(6) },
  { key: "30", label: "30 días", desde: () => haceDias(29) },
  { key: "todo", label: "Todo", desde: () => "" },
];

const card = { background: "#111827", border: "1px solid #1e293b", borderRadius: 12, padding: 16 };

function Ventas() {
  const [ventas, setVentas] = useState(null);
  const [anulando, setAnulando] = useState(null);
  const cargar = () => axios.get("/promos-vendedor/ventas").then((r) => setVentas(r.data))
    .catch(() => { toast.error("No se pudieron cargar las ventas"); setVentas([]); });
  useEffect(() => { cargar(); }, []);

  const anular = async (v) => {
    if (!window.confirm(`¿Anular esta promo de ${v.vendedor || v.sucursal}?\n${v.sabores.join(" + ")}\n\nSe borran los ${v.cantidad} pods y vuelve el stock.`)) return;
    setAnulando(v.id);
    try {
      await axios.post(`/promos-vendedor/ventas/${v.id}/anular`);
      toast.success("Promo anulada, el stock volvió");
      cargar();
    } catch (err) {
      toast.error(err?.response?.data?.error || "No se pudo anular");
    } finally { setAnulando(null); }
  };

  if (!ventas) return <p className="text-white-50 small">Cargando...</p>;
  if (!ventas.length) return <p className="text-white-50 small">Todavía no se vendieron promos.</p>;
  return (
    <div style={{ ...card, overflowX: "auto" }}>
      <table className="table table-dark mb-0" style={{ fontSize: "0.84rem", minWidth: 760 }}>
        <thead><tr><th>Fecha</th><th>Promo</th><th>Quién</th><th>Sabores</th><th>Cobró</th><th>Rinde</th><th>Vos</th><th></th></tr></thead>
        <tbody>
          {ventas.map((v) => (
            <tr key={v.id} style={{ opacity: v.anulada ? 0.45 : 1 }}>
              <td style={{ whiteSpace: "nowrap" }}>{new Date(v.fecha).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
              <td>{v.promo}</td>
              <td>{v.vendedor || v.sucursal}<div className="text-white-50" style={{ fontSize: "0.72rem" }}>{v.vendedor ? v.sucursal : ""}</div></td>
              <td style={{ fontSize: "0.78rem", color: "#94a3b8" }}>{v.sabores.join(" + ")}</td>
              <td>{fmt(v.precio_total)}</td>
              <td>{fmt(v.rinde)}</td>
              <td style={{ color: v.rinde - v.costo < 0 ? "#ef4444" : "#22c55e" }}>{v.costo ? fmt(v.rinde - v.costo) : "—"}</td>
              <td>
                {v.anulada ? <span className="badge bg-secondary">Anulada</span> : (
                  <button className="btn btn-sm btn-outline-danger" style={{ fontSize: "0.72rem" }}
                    disabled={anulando === v.id} onClick={() => anular(v)}>
                    {anulando === v.id ? "..." : "Anular"}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Resumen() {
  const [periodo, setPeriodo] = useState("30");
  const [datos, setDatos] = useState(null);
  const [abierta, setAbierta] = useState(null);

  useEffect(() => {
    const p = PERIODOS.find((x) => x.key === periodo);
    const desde = p.desde();
    setDatos(null);
    axios.get("/promos-vendedor/stats", { params: { ...(desde ? { desde, hasta: hoy() } : {}) } })
      .then((r) => setDatos(r.data))
      .catch(() => { toast.error("No se pudieron cargar las estadísticas"); setDatos([]); });
  }, [periodo]);

  const tot = (datos || []).reduce((a, p) => ({
    promos: a.promos + p.promos, cobrado: a.cobrado + p.cobrado,
    rinde: a.rinde + p.rinde, ganancia: a.ganancia + p.ganancia_total, margen: a.margen + p.margen,
  }), { promos: 0, cobrado: 0, rinde: 0, ganancia: 0, margen: 0 });
  const max = Math.max(1, ...(datos || []).map((p) => p.promos));

  return (
    <>
      <div className="d-flex gap-2 mb-3">
        {PERIODOS.map((p) => (
          <button key={p.key} className="btn btn-sm" onClick={() => setPeriodo(p.key)}
            style={{ background: periodo === p.key ? "#7c3aed" : "#1e293b", color: "#fff", border: "1px solid #334155" }}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="row g-2 mb-3">
        {[
          ["Promos vendidas", num(tot.promos), "#fff"],
          ["Cobrado al cliente", fmt(tot.cobrado), "#fff"],
          ["Te rindieron", fmt(tot.rinde), "#60a5fa"],
          ["Ganancia vendedores", fmt(tot.ganancia), "#fbbf24"],
          ["Tu ganancia", fmt(tot.margen), tot.margen < 0 ? "#ef4444" : "#22c55e"],
        ].map(([t, v, c]) => (
          <div key={t} className="col-6 col-md">
            <div style={card}>
              <div className="small text-white-50">{t}</div>
              <div style={{ fontSize: "1.35rem", fontWeight: 700, color: c }}>{v}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={card}>
        <h6 className="text-white mb-3">Ranking de promos</h6>
        {!datos ? <p className="text-white-50 small mb-0">Cargando...</p>
          : datos.length === 0 ? <p className="text-white-50 small mb-0">Todavía no hay promos.</p>
          : datos.map((p, i) => {
            const vencida = p.vence && String(p.vence).slice(0, 10) < hoy();
            const estado = vencida ? "Vencida" : p.activa ? "Activa" : "Apagada";
            const open = abierta === p.id;
            return (
              <div key={p.id} className="mb-2" style={{ borderBottom: "1px solid #1e293b", paddingBottom: 8 }}>
                <div role="button" onClick={() => setAbierta(open ? null : p.id)} className="d-flex align-items-center gap-2">
                  <span className="text-white-50" style={{ width: 22 }}>{i + 1}</span>
                  <div className="flex-grow-1">
                    <div className="d-flex justify-content-between">
                      <span className="text-white">{p.nombre}
                        <span className="ms-2 badge" style={{ background: estado === "Activa" ? "#166534" : "#334155", fontSize: "0.65rem" }}>{estado}</span>
                      </span>
                      <span className="text-white fw-bold">{num(p.promos)} promos</span>
                    </div>
                    <div style={{ background: "#1e293b", borderRadius: 4, height: 8, marginTop: 4 }}>
                      <div style={{ width: `${(p.promos / max) * 100}%`, background: "#7c3aed", height: 8, borderRadius: 4 }} />
                    </div>
                    <div className="small text-white-50 mt-1">
                      {p.cantidad} pods a {fmt(p.precio_total)} · {p.pods} pods vendidos · cobrado {fmt(p.cobrado)} · rindió {fmt(p.rinde)} ·
                      vendedores {fmt(p.ganancia_total)} · <span style={{ color: p.margen < 0 ? "#ef4444" : "#22c55e" }}>vos {fmt(p.margen)}</span>
                      {" · "}{p.sucursales_promo.length ? p.sucursales_promo.map((s) => s.nombre).join(", ") : "Solo vendedores"}
                    </div>
                  </div>
                  <span className="text-white-50">{open ? "▲" : "▼"}</span>
                </div>

                {open && p.comparacion && (
                  <div className="small mt-2 p-2" style={{ background: "#0b1220", borderRadius: 8, color: "#cbd5e1" }}>
                    {(() => {
                      const c = p.comparacion;
                      const dif = c.anterior ? Math.round(((c.pods - c.anterior) / c.anterior) * 100) : null;
                      return <>
                        En estos {c.dias} días se vendieron <b>{c.pods}</b> pods de estos modelos en esas sucursales
                        ({c.pods - c.sin_promo} con promo, {c.sin_promo} sueltos). Los {c.dias} días anteriores: <b>{c.anterior}</b>
                        {dif !== null && <b style={{ color: dif >= 0 ? "#22c55e" : "#ef4444" }}> ({dif >= 0 ? "+" : ""}{dif}%)</b>}.
                      </>;
                    })()}
                  </div>
                )}

                {open && (
                  <div className="row g-3 mt-1 small">
                    <div className="col-12 col-md-4">
                      <div className="text-white-50 mb-1">Por sucursal</div>
                      {p.por_sucursal.length ? p.por_sucursal.map((s) => (
                        <div key={s.sucursal} className="d-flex justify-content-between text-white">
                          <span>{s.sucursal}</span><span>{num(s.promos)} · {fmt(s.rinde)}</span>
                        </div>
                      )) : <span className="text-white-50">Sin ventas</span>}
                      <div className="text-white-50 mt-2 mb-1">Quién la vendió</div>
                      {p.por_quien.map((q) => (
                        <div key={q.quien} className="d-flex justify-content-between text-white">
                          <span>{q.quien}</span><span>{num(q.promos)} ({q.pods} pods)</span>
                        </div>
                      ))}
                    </div>
                    <div className="col-12 col-md-4">
                      <div className="text-white-50 mb-1">Sabores más elegidos</div>
                      {p.sabores.length ? p.sabores.map((s) => (
                        <div key={s.modelo + s.sabor} className="d-flex justify-content-between text-white">
                          <span>{s.sabor} <span className="text-white-50">({s.modelo})</span></span><span>{s.pods}</span>
                        </div>
                      )) : <span className="text-white-50">Sin ventas</span>}
                    </div>
                    <div className="col-12 col-md-4">
                      <div className="text-white-50 mb-1">Por día</div>
                      {p.por_dia.length ? p.por_dia.slice(-14).map((d) => (
                        <div key={d.dia} className="d-flex justify-content-between text-white">
                          <span>{ddmm(d.dia)}</span><span>{num(d.promos)}</span>
                        </div>
                      )) : <span className="text-white-50">Sin ventas</span>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </>
  );
}

export default function PromosPage() {
  const [tab, setTab] = useState("resumen");
  return (
    <div className="container py-4" style={{ maxWidth: 1100 }}>
      <h2 className="fw-bold text-white mb-3">Promos</h2>
      <div className="d-flex gap-2 mb-3">
        {[["resumen", "Resumen"], ["ventas", "Ventas de promos"], ["administrar", "Administrar promos"]].map(([k, l]) => (
          <button key={k} className="btn btn-sm" onClick={() => setTab(k)}
            style={{ background: tab === k ? "#7c3aed" : "#1e293b", color: "#fff", border: "1px solid #334155" }}>
            {l}
          </button>
        ))}
      </div>
      {tab === "resumen" && <Resumen />}
      {tab === "ventas" && <Ventas />}
      {tab === "administrar" && <PromosVendedor />}
    </div>
  );
}
