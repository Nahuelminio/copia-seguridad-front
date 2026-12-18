import React, { useEffect, useState } from "react";
import axios from "../utils/axiosInstance";
import { toast } from "react-toastify";

const fmt = (n) => "$" + Math.round(Number(n || 0)).toLocaleString("es-AR");
const VACIA = { nombre: "", cantidad: "2", precio_total: "", ganancia: "", vence: "", modelos: [], sucursales: [], cupo_total: "", cupo_dia: "" };

// Promos que el admin prende y apaga. El vendedor cobra el precio de la promo
// y rinde ese precio menos su ganancia.
export default function PromosVendedor() {
  const [promos, setPromos] = useState(null);
  const [modelos, setModelos] = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [costos, setCostos] = useState({});
  const [form, setForm] = useState(VACIA);
  const [editId, setEditId] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargar = () =>
    axios.get("/promos-vendedor").then((r) => setPromos(r.data))
      .catch(() => toast.error("No se pudieron cargar las promos"));

  useEffect(() => {
    cargar();
    // Los modelos de Central, con su costo de vendedor para comparar
    axios.get("/vendedores/precios").then((r) => setModelos(r.data)).catch(() => {});
    axios.get("/sucursales").then((r) => setSucursales(r.data || [])).catch(() => {});
    axios.get("/promos-vendedor/costos").then((r) => setCostos(r.data || {})).catch(() => {});
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleModelo = (id) =>
    set("modelos", form.modelos.includes(id) ? form.modelos.filter((m) => m !== id) : [...form.modelos, id]);
  const toggleSucursal = (id) =>
    set("sucursales", form.sucursales.includes(id) ? form.sucursales.filter((x) => x !== id) : [...form.sucursales, id]);

  const nueva = () => { setForm(VACIA); setEditId(null); setAbierto(true); };
  const editar = (p) => {
    setForm({
      nombre: p.nombre, cantidad: String(p.cantidad), precio_total: String(Math.round(p.precio_total)),
      ganancia: String(Math.round(p.ganancia)), vence: p.vence ? String(p.vence).slice(0, 10) : "",
      modelos: p.modelos.map((m) => m.id), sucursales: (p.sucursales || []).map((x) => x.id),
      cupo_total: p.cupo_total ?? "", cupo_dia: p.cupo_dia ?? "",
    });
    setEditId(p.id); setAbierto(true);
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    const body = { ...form, cantidad: Number(form.cantidad), precio_total: Number(form.precio_total),
      ganancia: Number(form.ganancia || 0), vence: form.vence || null,
      cupo_total: form.cupo_total === "" ? null : Number(form.cupo_total),
      cupo_dia: form.cupo_dia === "" ? null : Number(form.cupo_dia) };
    try {
      if (editId) await axios.put(`/promos-vendedor/${editId}`, body);
      else await axios.post("/promos-vendedor", body);
      toast.success(editId ? "Promo guardada" : "Promo creada y activa");
      setAbierto(false); cargar();
    } catch (err) {
      toast.error(err?.response?.data?.error || "No se pudo guardar");
    } finally { setGuardando(false); }
  };

  const activar = async (p) => {
    try {
      await axios.patch(`/promos-vendedor/${p.id}/activa`, { activa: !p.activa });
      cargar();
    } catch { toast.error("No se pudo cambiar"); }
  };

  // Lo que rinde contra lo que rendiría con los precios fijos de vendedor
  const cant = Number(form.cantidad) || 0;
  const rinde = Number(form.precio_total || 0) - Number(form.ganancia || 0);
  const elegidos = modelos.filter((m) => form.modelos.includes(m.producto_id));
  const costoMax = Math.max(0, ...elegidos.map((m) => Number(m.costo || 0)));
  // Tu costo: el modelo más caro de los elegidos, por la cantidad de pods
  const costoReal = Math.max(0, ...form.modelos.map((id) => Number(costos[id] || 0)));
  const margen = rinde - costoReal * cant;

  const card = { background: "#111827", border: "1px solid #1e293b", borderRadius: 12, padding: 16 };
  const inp = { background: "#0f1623", border: "1px solid #334155", color: "#fff", borderRadius: 8 };

  if (!promos) return <p style={{ color: "#64748b" }}>Cargando...</p>;

  return (
    <div style={card}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <p className="mb-0" style={{ color: "#94a3b8", fontSize: "0.85rem" }}>
          El vendedor cobra el precio de la promo y te rinde ese precio menos su ganancia.
        </p>
        {!abierto && <button className="btn btn-sm btn-success" onClick={nueva}>+ Nueva promo</button>}
      </div>

      {abierto && (
        <form onSubmit={guardar} className="mb-3 p-3" style={{ background: "#0b1220", borderRadius: 10, border: "1px solid #1e293b" }}>
          <div className="row g-2">
            <div className="col-12 col-md-6">
              <label className="small text-white-50">Nombre</label>
              <input className="form-control form-control-sm" style={inp} value={form.nombre}
                placeholder="2 Dojo por $32.000" onChange={(e) => set("nombre", e.target.value)} />
            </div>
            <div className="col-4 col-md-2">
              <label className="small text-white-50">Pods</label>
              <input type="number" min="1" max="20" className="form-control form-control-sm" style={inp}
                value={form.cantidad} onChange={(e) => set("cantidad", e.target.value)} />
            </div>
            <div className="col-4 col-md-2">
              <label className="small text-white-50">Precio al cliente</label>
              <input type="number" min="0" className="form-control form-control-sm" style={inp}
                value={form.precio_total} onChange={(e) => set("precio_total", e.target.value)} />
            </div>
            <div className="col-4 col-md-2">
              <label className="small text-white-50">Gana el vendedor</label>
              <input type="number" min="0" className="form-control form-control-sm" style={inp}
                value={form.ganancia} onChange={(e) => set("ganancia", e.target.value)} />
            </div>
            <div className="col-6 col-md-2">
              <label className="small text-white-50">Cupo total</label>
              <input type="number" min="1" className="form-control form-control-sm" style={inp} placeholder="sin límite"
                value={form.cupo_total} onChange={(e) => set("cupo_total", e.target.value)} />
            </div>
            <div className="col-6 col-md-2">
              <label className="small text-white-50">Cupo por día</label>
              <input type="number" min="1" className="form-control form-control-sm" style={inp} placeholder="sin límite"
                value={form.cupo_dia} onChange={(e) => set("cupo_dia", e.target.value)} />
            </div>
            <div className="col-12 col-md-4">
              <label className="small text-white-50">Vence (opcional)</label>
              <input type="date" className="form-control form-control-sm" style={inp}
                value={form.vence} onChange={(e) => set("vence", e.target.value)} />
            </div>
          </div>

          <label className="small text-white-50 mt-2 d-block">Modelos que entran (puede mezclarlos)</label>
          <div className="d-flex flex-wrap gap-1">
            {modelos.map((m) => {
              const on = form.modelos.includes(m.producto_id);
              return (
                <button type="button" key={m.producto_id} onClick={() => toggleModelo(m.producto_id)}
                  className="btn btn-sm"
                  style={{ background: on ? "#166534" : "#1e293b", color: on ? "#fff" : "#94a3b8",
                    border: `1px solid ${on ? "#22c55e" : "#334155"}`, fontSize: "0.78rem" }}>
                  {m.nombre}
                </button>
              );
            })}
          </div>

          <label className="small text-white-50 mt-2 d-block">
            Sucursales {form.sucursales.length === 0 && <span style={{ color: "#22c55e" }}>(sin elegir = solo vendedores)</span>}
          </label>
          <div className="d-flex flex-wrap gap-1">
            {sucursales.map((x) => {
              const on = form.sucursales.includes(x.id);
              return (
                <button type="button" key={x.id} onClick={() => toggleSucursal(x.id)} className="btn btn-sm"
                  style={{ background: on ? "#1e3a8a" : "#1e293b", color: on ? "#fff" : "#94a3b8",
                    border: `1px solid ${on ? "#3b82f6" : "#334155"}`, fontSize: "0.78rem" }}>
                  {x.nombre}
                </button>
              );
            })}
          </div>

          {cant > 0 && Number(form.precio_total) > 0 && (
            <div className="mt-3 small" style={{ color: "#cbd5e1" }}>
              Cobra <b>{fmt(form.precio_total)}</b> · gana <b style={{ color: "#22c55e" }}>{fmt(form.ganancia)}</b> ·
              te rinde <b>{fmt(rinde)}</b> ({fmt(rinde / cant)} por pod)
              {costoMax > 0 && rinde / cant < costoMax && (
                <span style={{ color: "#f59e0b" }}> · ojo: menos que su precio de vendedor ({fmt(costoMax)})</span>
              )}
              {costoReal > 0 && (
                <div className="mt-1">
                  Te cuesta ~{fmt(costoReal * cant)} ·{" "}
                  <b style={{ color: margen <= 0 ? "#ef4444" : margen < rinde * 0.1 ? "#f59e0b" : "#22c55e" }}>
                    {margen <= 0 ? `perdés ${fmt(-margen)}` : `ganás ${fmt(margen)}`}
                  </b> por promo
                  {margen > 0 && margen < rinde * 0.1 && <span style={{ color: "#f59e0b" }}> · margen muy chico</span>}
                </div>
              )}
            </div>
          )}

          <div className="d-flex gap-2 mt-3">
            <button className="btn btn-sm btn-success" disabled={guardando}>{editId ? "Guardar" : "Crear y activar"}</button>
            <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setAbierto(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {promos.length === 0 ? (
        <p className="text-white-50 small mb-0">Todavía no hay promos.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="table table-dark mb-0" style={{ fontSize: "0.86rem", minWidth: 720 }}>
            <thead>
              <tr><th>Promo</th><th>Modelos</th><th>Sucursales</th><th>Cobra</th><th>Gana</th><th>Rinde</th><th>Vendidas</th><th>Estado</th><th></th></tr>
            </thead>
            <tbody>
              {promos.map((p) => {
                const vencida = p.vence && String(p.vence).slice(0, 10) < new Date().toISOString().slice(0, 10);
                return (
                  <tr key={p.id} style={{ opacity: p.activa && !vencida ? 1 : 0.55 }}>
                    <td>{p.nombre}<div className="text-white-50" style={{ fontSize: "0.75rem" }}>
                      {p.cantidad} pods{p.vence ? ` · vence ${String(p.vence).slice(0, 10).split("-").reverse().join("/")}` : ""}</div></td>
                    <td style={{ fontSize: "0.78rem", color: "#94a3b8" }}>{p.modelos.map((m) => m.nombre.split(" - ")[0]).join(", ")}</td>
                    <td style={{ fontSize: "0.78rem", color: "#94a3b8" }}>{p.sucursales?.length ? p.sucursales.map((x) => x.nombre).join(", ") : "Solo vendedores"}</td>
                    <td>{fmt(p.precio_total)}</td>
                    <td style={{ color: "#22c55e" }}>{fmt(p.ganancia)}</td>
                    <td>{fmt(p.rinde)}</td>
                    <td>{p.vendidas}{p.restantes != null && <div className="text-white-50" style={{ fontSize: "0.72rem" }}>quedan {p.restantes}</div>}</td>
                    <td>
                      <button className="btn btn-sm" onClick={() => activar(p)}
                        style={{ background: p.activa ? "#166534" : "#334155", color: "#fff", fontSize: "0.75rem" }}>
                        {vencida ? "Vencida" : p.activa ? "Activa" : "Apagada"}
                      </button>
                    </td>
                    <td><button className="btn btn-sm btn-outline-light" style={{ fontSize: "0.75rem" }} onClick={() => editar(p)}>Editar</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
