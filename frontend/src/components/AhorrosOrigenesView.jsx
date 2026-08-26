import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Modal from './Modal.jsx';
import Acciones from './Acciones.jsx';
import DetalleModal from './DetalleModal.jsx';

const VACIO = { nombre: '', tipo: 'digital', activo: true };

export default function AhorrosOrigenesView() {
  const [origenes, setOrigenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(VACIO);
  const [error, setError] = useState(null);
  const [errorForm, setErrorForm] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [viendo, setViendo] = useState(null);

  const cargar = async () => {
    setCargando(true);
    try {
      setOrigenes(await api.listarAhorrosOrigenesAdmin());
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const abrirNuevo = () => {
    setEditando(null);
    setForm(VACIO);
    setErrorForm(null);
    setModalAbierto(true);
  };

  const abrirEditar = (origen) => {
    setEditando(origen);
    setForm({
      nombre: origen.nombre,
      tipo: origen.tipo,
      activo: !!Number(origen.activo),
    });
    setErrorForm(null);
    setModalAbierto(true);
  };

  const cerrar = () => {
    setModalAbierto(false);
    setEditando(null);
    setForm(VACIO);
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    setErrorForm(null);
    setOcupado(true);
    try {
      const payload = {
        nombre: form.nombre.trim(),
        tipo: form.tipo,
        activo: form.activo ? 1 : 0,
      };
      if (editando) {
        await api.actualizarAhorroOrigen(editando.id, payload);
      } else {
        await api.crearAhorroOrigen(payload);
      }
      cerrar();
      await cargar();
    } catch (err) {
      setErrorForm(err.message);
    } finally {
      setOcupado(false);
    }
  };

  const eliminar = async (origen) => {
    const msg = origen.activo
      ? `¿Desactivar o eliminar el origen "${origen.nombre}"?`
      : `¿Eliminar definitivamente el origen "${origen.nombre}"?`;
    if (!confirm(msg)) return;
    setError(null);
    try {
      await api.eliminarAhorroOrigen(origen.id);
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  };

  const set = (campo) => (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [campo]: valor }));
  };

  if (cargando) {
    return <p className="muted">Cargando…</p>;
  }

  return (
    <section>
      <div className="toolbar">
        <div className="toolbar-left">
          <button className="btn primary" onClick={abrirNuevo}>
            + Agregar origen
          </button>
        </div>
      </div>

      <p className="muted ahorros-origenes-ayuda">
        Administra las cuentas y billeteras donde guardas dólares (Payoneer, AirTM, efectivo, etc.).
        Los orígenes inactivos no aparecen al registrar movimientos.
      </p>

      {error && <div className="alert error">{error}</div>}

      <Modal
        open={modalAbierto}
        title={editando ? 'Editar origen' : 'Nuevo origen de ahorro'}
        onClose={cerrar}
      >
        <form className="card form" onSubmit={guardar}>
          {errorForm && <div className="alert error">{errorForm}</div>}
          <div className="grid">
            <label className="full">
              Nombre
              <input
                type="text"
                value={form.nombre}
                onChange={set('nombre')}
                placeholder="Ej. Payoneer, AirTM, Efectivo USD…"
                autoFocus
                required
              />
            </label>
            <label>
              Tipo
              <select value={form.tipo} onChange={set('tipo')} required>
                <option value="digital">Digital</option>
                <option value="fisico">Físico</option>
              </select>
            </label>
            {editando && (
              <label className="checkbox-label">
                <input type="checkbox" checked={form.activo} onChange={set('activo')} />
                Activo (visible al registrar movimientos)
              </label>
            )}
          </div>
          <div className="form-actions">
            <button type="submit" className="btn primary" disabled={ocupado}>
              {ocupado ? 'Guardando…' : editando ? 'Actualizar' : 'Guardar'}
            </button>
            <button type="button" className="btn" onClick={cerrar} disabled={ocupado}>
              Cancelar
            </button>
          </div>
        </form>
      </Modal>

      <DetalleModal
        open={!!viendo}
        title="Detalle del origen"
        onClose={() => setViendo(null)}
        campos={
          viendo
            ? [
                { label: 'Nombre', value: viendo.nombre },
                {
                  label: 'Tipo',
                  value: viendo.tipo === 'digital' ? 'Digital' : 'Físico',
                },
                {
                  label: 'Estado',
                  value: Number(viendo.activo) ? 'Activo' : 'Inactivo',
                },
              ]
            : []
        }
      />

      <div className="tabla-wrap">
        <table className="tabla">
          <thead>
            <tr>
              <th>Origen</th>
              <th>Tipo</th>
              <th>Estado</th>
              <th className="right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {origenes.length === 0 ? (
              <tr>
                <td colSpan={4} className="muted">
                  No hay orígenes registrados.
                </td>
              </tr>
            ) : (
              origenes.map((o) => (
                <tr key={o.id} className={!Number(o.activo) ? 'fila-inactiva' : undefined}>
                  <td>{o.nombre}</td>
                  <td>{o.tipo === 'digital' ? 'Digital' : 'Físico'}</td>
                  <td>
                    <span className={`badge ${Number(o.activo) ? 'ingreso' : 'egreso'}`}>
                      {Number(o.activo) ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="acciones right">
                    <Acciones
                      alinearDerecha
                      onVer={() => setViendo(o)}
                      onEditar={() => abrirEditar(o)}
                      onEliminar={() => eliminar(o)}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
