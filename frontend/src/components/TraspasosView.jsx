import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { usePeriodo } from '../periodo.jsx';
import { enRango, formatFecha, formatMoney, hoyISO } from '../utils.js';
import Modal from './Modal.jsx';
import Acciones from './Acciones.jsx';
import DetalleModal from './DetalleModal.jsx';
import PeriodoIndicador from './PeriodoIndicador.jsx';
import Paginacion from './Paginacion.jsx';

const VACIO = {
  fecha: hoyISO(),
  detalle: '',
  monto: '',
};

export default function TraspasosView() {
  const { desde, hasta } = usePeriodo();
  const [traspasos, setTraspasos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(VACIO);
  const [errorForm, setErrorForm] = useState(null);
  const [errores, setErrores] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const [viendo, setViendo] = useState(null);

  const [busqueda, setBusqueda] = useState('');
  const [ordenCampo, setOrdenCampo] = useState('fecha');
  const [ordenDir, setOrdenDir] = useState('desc');
  const [filasPorPagina, setFilasPorPagina] = useState(10);
  const [pagina, setPagina] = useState(1);

  const cargar = async () => {
    setCargando(true);
    try {
      setTraspasos(await api.listarTraspasos());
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

  useEffect(() => {
    setPagina(1);
  }, [busqueda, filasPorPagina, desde, hasta, ordenCampo, ordenDir]);

  const alternarOrden = (campo) => {
    if (ordenCampo === campo) {
      setOrdenDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setOrdenCampo(campo);
      setOrdenDir(campo === 'detalle' ? 'asc' : 'desc');
    }
  };

  const iconoOrden = (campo) => {
    if (ordenCampo !== campo) return '↕';
    return ordenDir === 'asc' ? '↑' : '↓';
  };

  const traspasosPeriodo = useMemo(
    () => traspasos.filter((t) => enRango(t.fecha, desde, hasta)),
    [traspasos, desde, hasta]
  );

  const traspasosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return traspasosPeriodo;
    return traspasosPeriodo.filter((t) =>
      [t.detalle, t.monto, t.fecha, t.usuario_nombre]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(termino)
    );
  }, [traspasosPeriodo, busqueda]);

  const traspasosOrdenados = useMemo(() => {
    const lista = [...traspasosFiltrados];
    lista.sort((a, b) => {
      let cmp = 0;
      if (ordenCampo === 'detalle') {
        cmp = a.detalle.localeCompare(b.detalle, 'es', { sensitivity: 'base' });
      } else if (ordenCampo === 'monto') {
        cmp = Number(a.monto) - Number(b.monto);
      } else {
        cmp = a.fecha.localeCompare(b.fecha);
      }
      if (cmp === 0) cmp = b.id - a.id;
      return ordenDir === 'asc' ? cmp : -cmp;
    });
    return lista;
  }, [traspasosFiltrados, ordenCampo, ordenDir]);

  const totalPaginas = Math.max(1, Math.ceil(traspasosOrdenados.length / filasPorPagina));
  const paginaActual = Math.min(pagina, totalPaginas);

  const traspasosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * filasPorPagina;
    return traspasosOrdenados.slice(inicio, inicio + filasPorPagina);
  }, [traspasosOrdenados, paginaActual, filasPorPagina]);

  const totalPeriodo = useMemo(
    () => traspasosPeriodo.reduce((acc, t) => acc + Number(t.monto), 0),
    [traspasosPeriodo]
  );

  const abrirNuevo = () => {
    setForm({ ...VACIO, fecha: hoyISO() });
    setEditId(null);
    setErrores({});
    setErrorForm(null);
    setModalAbierto(true);
  };

  const abrirEditar = (t) => {
    setForm({
      fecha: t.fecha,
      detalle: t.detalle,
      monto: t.monto,
    });
    setEditId(t.id);
    setErrores({});
    setErrorForm(null);
    setModalAbierto(true);
  };

  const cerrar = () => {
    setModalAbierto(false);
    setEditId(null);
    setForm(VACIO);
    setErrores({});
  };

  const guardar = async (e) => {
    e.preventDefault();
    setErrorForm(null);
    setErrores({});
    setOcupado(true);
    try {
      const payload = {
        fecha: form.fecha,
        detalle: form.detalle.trim(),
        monto: form.monto,
      };
      if (editId) {
        await api.actualizarTraspaso(editId, payload);
      } else {
        await api.crearTraspaso(payload);
      }
      cerrar();
      await cargar();
    } catch (err) {
      if (err.campos) setErrores(err.campos);
      else setErrorForm(err.message);
    } finally {
      setOcupado(false);
    }
  };

  const eliminar = async (t) => {
    if (!confirm(`¿Eliminar el traspaso "${t.detalle}"?`)) return;
    setError(null);
    try {
      await api.eliminarTraspaso(t.id);
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  };

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  if (cargando) {
    return <p className="muted">Cargando…</p>;
  }

  return (
    <section>
      <div className="toolbar">
        <div className="toolbar-left">
          <button className="btn primary" onClick={abrirNuevo}>
            + Registrar traspaso
          </button>
        </div>
        <div className="total">
          Total traspasado: <strong>{formatMoney(totalPeriodo)}</strong>
        </div>
      </div>

      <PeriodoIndicador />

      {error && <div className="alert error">{error}</div>}

      <Modal
        open={modalAbierto}
        title={editId ? 'Editar traspaso' : 'Nuevo traspaso'}
        onClose={cerrar}
      >
        <form className="card form" onSubmit={guardar}>
          {errorForm && <div className="alert error">{errorForm}</div>}
          <div className="grid">
            <label>
              Fecha
              <input type="date" value={form.fecha} onChange={set('fecha')} required />
              {errores.fecha && <span className="campo-error">{errores.fecha}</span>}
            </label>
            <label>
              Monto
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={form.monto}
                onChange={set('monto')}
                placeholder="0.00"
                required
              />
              {errores.monto && <span className="campo-error">{errores.monto}</span>}
            </label>
            <label className="full">
              Detalle
              <input
                type="text"
                value={form.detalle}
                onChange={set('detalle')}
                placeholder="Ej. Transferencia entre cuentas"
                required
              />
              {errores.detalle && <span className="campo-error">{errores.detalle}</span>}
            </label>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn primary" disabled={ocupado}>
              {ocupado ? 'Guardando…' : editId ? 'Actualizar' : 'Guardar'}
            </button>
            <button type="button" className="btn" onClick={cerrar} disabled={ocupado}>
              Cancelar
            </button>
          </div>
        </form>
      </Modal>

      <DetalleModal
        open={!!viendo}
        title="Detalle del traspaso"
        onClose={() => setViendo(null)}
        campos={
          viendo
            ? [
                { label: 'Fecha', value: formatFecha(viendo.fecha) },
                { label: 'Detalle', value: viendo.detalle },
                { label: 'Monto', value: formatMoney(viendo.monto) },
                { label: 'Registrado por', value: viendo.usuario_nombre },
              ]
            : []
        }
      />

      <div className="tabla-wrap">
        <div className="lista-filtros-bar">
          <p className="lista-filtros-titulo">Buscar y filtrar</p>
          <div className="lista-filtros-controles">
            <label className="filtro-campo filtro-campo-buscador">
              <span className="filtro-campo-label">Buscar por detalle</span>
              <input
                type="search"
                className="filtro"
                placeholder="Buscar…"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </label>
            <label className="filtro-campo">
              <span className="filtro-campo-label">Filas por página</span>
              <select
                className="filtro"
                value={filasPorPagina}
                onChange={(e) => setFilasPorPagina(Number(e.target.value))}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
          </div>
        </div>

        {traspasosFiltrados.length === 0 ? (
          <p className="lista-vacia muted">
            {traspasos.length === 0
              ? 'No hay traspasos registrados todavía.'
              : 'No hay traspasos que coincidan con los filtros.'}
          </p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>
                  <button type="button" className="th-sort" onClick={() => alternarOrden('fecha')}>
                    Fecha <span className="th-sort-icon">{iconoOrden('fecha')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="th-sort" onClick={() => alternarOrden('detalle')}>
                    Detalle <span className="th-sort-icon">{iconoOrden('detalle')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="th-sort" onClick={() => alternarOrden('monto')}>
                    Monto <span className="th-sort-icon">{iconoOrden('monto')}</span>
                  </button>
                </th>
                <th>Registrado por</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {traspasosPaginados.map((t) => (
                <tr key={t.id}>
                  <td>{formatFecha(t.fecha)}</td>
                  <td>{t.detalle}</td>
                  <td className="right">{formatMoney(t.monto)}</td>
                  <td>{t.usuario_nombre || <span className="muted">—</span>}</td>
                  <td className="acciones">
                    <Acciones
                      onVer={() => setViendo(t)}
                      onEditar={() => abrirEditar(t)}
                      onEliminar={() => eliminar(t)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <Paginacion
          pagina={paginaActual}
          totalItems={traspasosOrdenados.length}
          filasPorPagina={filasPorPagina}
          onPaginaChange={setPagina}
        />
      </div>
    </section>
  );
}
