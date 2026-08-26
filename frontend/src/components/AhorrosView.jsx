import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { usePeriodo } from '../periodo.jsx';
import { enRango, formatFecha, formatUsd, hoyISO, saldoAhorrosHasta } from '../utils.js';
import Modal from './Modal.jsx';
import Acciones from './Acciones.jsx';
import DetalleModal from './DetalleModal.jsx';
import PeriodoIndicador from './PeriodoIndicador.jsx';
import Paginacion from './Paginacion.jsx';

const formVacio = (tipo = 'ingreso') => ({
  fecha: hoyISO(),
  tipo,
  titulo: '',
  detalle: '',
  monto: '',
  origen_id: '',
});

export default function AhorrosView() {
  const { desde, hasta } = usePeriodo();
  const [origenes, setOrigenes] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(formVacio());
  const [errorForm, setErrorForm] = useState(null);
  const [errores, setErrores] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const [viendo, setViendo] = useState(null);
  const [filtroOrigen, setFiltroOrigen] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [ordenCampo, setOrdenCampo] = useState('fecha');
  const [ordenDir, setOrdenDir] = useState('desc');
  const [filasPorPagina, setFilasPorPagina] = useState(10);
  const [pagina, setPagina] = useState(1);

  const cargar = async () => {
    setCargando(true);
    try {
      const [o, m] = await Promise.all([
        api.listarAhorrosOrigenes(),
        api.listarAhorrosMovimientos(),
      ]);
      setOrigenes(o);
      setMovimientos(m);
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
  }, [filasPorPagina, desde, hasta, ordenCampo, ordenDir, filtroOrigen, filtroTipo]);

  const alternarOrden = (campo) => {
    if (ordenCampo === campo) {
      setOrdenDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setOrdenCampo(campo);
      setOrdenDir(campo === 'titulo' ? 'asc' : 'desc');
    }
  };

  const iconoOrden = (campo) => {
    if (ordenCampo !== campo) return '↕';
    return ordenDir === 'asc' ? '↑' : '↓';
  };

  const saldosPorOrigen = useMemo(() => {
    const mapa = new Map(
      origenes.map((o) => [o.id, { ...o, saldo: 0 }])
    );
    for (const m of movimientos) {
      const item = mapa.get(m.origen_id);
      if (!item) continue;
      item.saldo += m.tipo === 'ingreso' ? Number(m.monto) : -Number(m.monto);
    }
    return [...mapa.values()].sort((a, b) => b.saldo - a.saldo);
  }, [movimientos, origenes]);

  const saldoTotal = useMemo(
    () => saldosPorOrigen.reduce((acc, o) => acc + o.saldo, 0),
    [saldosPorOrigen]
  );

  const origenFiltroId = filtroOrigen ? Number(filtroOrigen) : null;

  const saldoMesAnterior = useMemo(
    () =>
      saldoAhorrosHasta(movimientos, {
        antesDe: desde || null,
        origenId: origenFiltroId,
      }),
    [movimientos, desde, origenFiltroId]
  );

  const saldoAlCierrePeriodo = useMemo(
    () =>
      saldoAhorrosHasta(movimientos, {
        hasta: hasta || null,
        origenId: origenFiltroId,
      }),
    [movimientos, hasta, origenFiltroId]
  );

  const movimientosPeriodo = useMemo(() => {
    let lista = movimientos.filter((m) => enRango(m.fecha, desde, hasta));
    if (filtroOrigen) lista = lista.filter((m) => String(m.origen_id) === filtroOrigen);
    if (filtroTipo) lista = lista.filter((m) => m.tipo === filtroTipo);
    return lista;
  }, [movimientos, desde, hasta, filtroOrigen, filtroTipo]);

  const totalesPeriodo = useMemo(() => {
    let ingresos = 0;
    let egresos = 0;
    for (const m of movimientosPeriodo) {
      if (m.tipo === 'ingreso') ingresos += Number(m.monto);
      else egresos += Number(m.monto);
    }
    return { ingresos, egresos, neto: ingresos - egresos };
  }, [movimientosPeriodo]);

  const movimientosOrdenados = useMemo(() => {
    const lista = [...movimientosPeriodo];
    lista.sort((a, b) => {
      let cmp = 0;
      if (ordenCampo === 'titulo') {
        cmp = a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base' });
      } else {
        cmp = a.fecha.localeCompare(b.fecha);
      }
      if (cmp === 0) cmp = b.id - a.id;
      return ordenDir === 'asc' ? cmp : -cmp;
    });
    return lista;
  }, [movimientosPeriodo, ordenCampo, ordenDir]);

  const totalPaginas = Math.max(1, Math.ceil(movimientosOrdenados.length / filasPorPagina));
  const paginaActual = Math.min(pagina, totalPaginas);

  const movimientosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * filasPorPagina;
    return movimientosOrdenados.slice(inicio, inicio + filasPorPagina);
  }, [movimientosOrdenados, paginaActual, filasPorPagina]);

  const origenesDigitales = useMemo(
    () => origenes.filter((o) => o.tipo === 'digital'),
    [origenes]
  );
  const origenesFisicos = useMemo(
    () => origenes.filter((o) => o.tipo === 'fisico'),
    [origenes]
  );

  const abrirNuevo = (tipo) => {
    setForm(formVacio(tipo));
    setEditId(null);
    setErrores({});
    setErrorForm(null);
    setModalAbierto(true);
  };

  const abrirEditar = (mov) => {
    setForm({
      fecha: mov.fecha,
      tipo: mov.tipo,
      titulo: mov.titulo,
      detalle: mov.detalle || '',
      monto: mov.monto,
      origen_id: String(mov.origen_id),
    });
    setEditId(mov.id);
    setErrores({});
    setErrorForm(null);
    setModalAbierto(true);
  };

  const cerrar = () => {
    setModalAbierto(false);
    setEditId(null);
    setForm(formVacio());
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
        tipo: form.tipo,
        titulo: form.titulo.trim(),
        detalle: form.detalle.trim(),
        monto: form.monto,
        origen_id: Number(form.origen_id),
      };
      if (editId) {
        await api.actualizarAhorroMovimiento(editId, payload);
      } else {
        await api.crearAhorroMovimiento(payload);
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

  const eliminar = async (mov) => {
    if (!confirm(`¿Eliminar este ${mov.tipo} "${mov.titulo}"?`)) return;
    setError(null);
    try {
      await api.eliminarAhorroMovimiento(mov.id);
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  };

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  const tituloModal = editId
    ? `Editar ${form.tipo}`
    : form.tipo === 'ingreso'
      ? 'Nuevo ingreso USD'
      : 'Nuevo egreso USD';

  if (cargando) {
    return <p className="muted">Cargando…</p>;
  }

  return (
    <section>
      <div className="toolbar">
        <div className="toolbar-left">
          <button className="btn success" onClick={() => abrirNuevo('ingreso')}>
            + Ingreso USD
          </button>
          <button className="btn danger-outline" onClick={() => abrirNuevo('egreso')}>
            + Egreso USD
          </button>
        </div>
        <div className="total">
          Saldo total: <strong className="usd">{formatUsd(saldoTotal)}</strong>
        </div>
      </div>

      <PeriodoIndicador />

      {error && <div className="alert error">{error}</div>}

      <div className="ahorros-saldos">
        {saldosPorOrigen.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`ahorros-saldo-card ${filtroOrigen === String(o.id) ? 'active' : ''}`}
            onClick={() =>
              setFiltroOrigen((prev) => (prev === String(o.id) ? '' : String(o.id)))
            }
            title={`Filtrar por ${o.nombre}`}
          >
            <span className="ahorros-saldo-nombre">{o.nombre}</span>
            <span className="ahorros-saldo-tipo">{o.tipo === 'digital' ? 'Digital' : 'Físico'}</span>
            <strong className={`ahorros-saldo-monto ${o.saldo < 0 ? 'red' : ''}`}>
              {formatUsd(o.saldo)}
            </strong>
          </button>
        ))}
      </div>

      <div className="ahorros-resumen card">
        <div className="ahorros-resumen-fila ahorros-resumen-apertura">
          <span>Saldo ahorros del mes anterior</span>
          <strong className={saldoMesAnterior < 0 ? 'red' : ''}>{formatUsd(saldoMesAnterior)}</strong>
        </div>
        <div className="ahorros-resumen-fila">
          <span>+ Ingresos del período</span>
          <strong className="green">{formatUsd(totalesPeriodo.ingresos)}</strong>
        </div>
        <div className="ahorros-resumen-fila">
          <span>− Egresos del período</span>
          <strong className="red">{formatUsd(totalesPeriodo.egresos)}</strong>
        </div>
        <div className="ahorros-resumen-fila ahorros-resumen-cierre">
          <span>Saldo al cierre del período</span>
          <strong className={saldoAlCierrePeriodo < 0 ? 'red' : ''}>
            {formatUsd(saldoAlCierrePeriodo)}
          </strong>
        </div>
        <p className="ahorros-resumen-nota muted">
          El saldo del mes anterior se calcula automáticamente con todos los movimientos previos al
          período seleccionado.
        </p>
      </div>

      <Modal open={modalAbierto} title={tituloModal} onClose={cerrar}>
        <form className="card form" onSubmit={guardar}>
          {errorForm && <div className="alert error">{errorForm}</div>}
          <div className="grid">
            <label>
              Fecha
              <input type="date" value={form.fecha} onChange={set('fecha')} required />
              {errores.fecha && <span className="campo-error">{errores.fecha}</span>}
            </label>
            <label>
              Tipo
              <select value={form.tipo} onChange={set('tipo')} required>
                <option value="ingreso">Ingreso</option>
                <option value="egreso">Egreso</option>
              </select>
              {errores.tipo && <span className="campo-error">{errores.tipo}</span>}
            </label>
            <label className="full">
              Descripción
              <input
                type="text"
                value={form.titulo}
                onChange={set('titulo')}
                placeholder="Ej. Pago freelance, Retiro en cajero…"
                required
              />
              {errores.titulo && <span className="campo-error">{errores.titulo}</span>}
            </label>
            <label>
              Monto (USD)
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
            <label>
              Origen
              <select value={form.origen_id} onChange={set('origen_id')} required>
                <option value="">Seleccionar…</option>
                {origenesDigitales.length > 0 && (
                  <optgroup label="Digital">
                    {origenesDigitales.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nombre}
                      </option>
                    ))}
                  </optgroup>
                )}
                {origenesFisicos.length > 0 && (
                  <optgroup label="Físico">
                    {origenesFisicos.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nombre}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              {errores.origen_id && <span className="campo-error">{errores.origen_id}</span>}
            </label>
            <label className="full">
              Detalle
              <textarea
                value={form.detalle}
                onChange={set('detalle')}
                placeholder="Notas adicionales (opcional)"
                rows={2}
              />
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
        title="Detalle del movimiento"
        onClose={() => setViendo(null)}
        campos={
          viendo
            ? [
                { label: 'Fecha', value: formatFecha(viendo.fecha) },
                {
                  label: 'Tipo',
                  value: (
                    <span className={`badge ${viendo.tipo}`}>
                      {viendo.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}
                    </span>
                  ),
                },
                { label: 'Descripción', value: viendo.titulo },
                { label: 'Origen', value: `${viendo.origen_nombre} (${viendo.origen_tipo === 'digital' ? 'Digital' : 'Físico'})` },
                { label: 'Monto', value: formatUsd(viendo.monto) },
                { label: 'Detalle', value: viendo.detalle },
                { label: 'Registrado por', value: viendo.usuario_nombre },
              ]
            : []
        }
      />

      <div className="tabla-wrap">
        <div className="lista-filtros-bar">
          <p className="lista-filtros-titulo">Movimientos</p>
          <div className="lista-filtros-controles">
            <label className="filtro-campo">
              <span className="filtro-campo-label">Origen</span>
              <select
                className="filtro"
                value={filtroOrigen}
                onChange={(e) => setFiltroOrigen(e.target.value)}
              >
                <option value="">Todos</option>
                {origenes.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="filtro-campo">
              <span className="filtro-campo-label">Tipo</span>
              <select
                className="filtro"
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
              >
                <option value="">Todos</option>
                <option value="ingreso">Ingresos</option>
                <option value="egreso">Egresos</option>
              </select>
            </label>
          </div>
        </div>

        {movimientosPeriodo.length === 0 ? (
          <p className="lista-vacia muted">
            {movimientos.length === 0
              ? 'No hay movimientos registrados todavía.'
              : 'No hay movimientos en el período o filtros seleccionados.'}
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
                <th>Tipo</th>
                <th>
                  <button type="button" className="th-sort" onClick={() => alternarOrden('titulo')}>
                    Descripción <span className="th-sort-icon">{iconoOrden('titulo')}</span>
                  </button>
                </th>
                <th>Origen</th>
                <th className="right">Monto</th>
                <th>Creado por</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {movimientosPaginados.map((m) => (
                <tr key={m.id}>
                  <td>{formatFecha(m.fecha)}</td>
                  <td>
                    <span className={`badge ${m.tipo}`}>
                      {m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}
                    </span>
                  </td>
                  <td>{m.titulo}</td>
                  <td>{m.origen_nombre}</td>
                  <td className={`right ${m.tipo === 'egreso' ? 'red' : 'green'}`}>
                    {m.tipo === 'egreso' ? '−' : '+'}
                    {formatUsd(m.monto)}
                  </td>
                  <td>{m.usuario_nombre || <span className="muted">—</span>}</td>
                  <td className="acciones">
                    <Acciones
                      onVer={() => setViendo(m)}
                      onEditar={() => abrirEditar(m)}
                      onEliminar={() => eliminar(m)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <Paginacion
          pagina={paginaActual}
          totalItems={movimientosOrdenados.length}
          filasPorPagina={filasPorPagina}
          onPaginaChange={setPagina}
          onFilasPorPaginaChange={setFilasPorPagina}
        />
      </div>
    </section>
  );
}
