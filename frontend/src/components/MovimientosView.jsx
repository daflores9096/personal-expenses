import * as XLSX from 'xlsx';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { usePeriodo } from '../periodo.jsx';
import { enRango, formatFecha, formatMoney } from '../utils.js';
import PeriodoIndicador from './PeriodoIndicador.jsx';
import Paginacion from './Paginacion.jsx';

export default function MovimientosView() {
  const { desde, hasta } = usePeriodo();
  const [movimientos, setMovimientos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [busqueda, setBusqueda] = useState('');
  const [ordenCampo, setOrdenCampo] = useState('fecha');
  const [ordenDir, setOrdenDir] = useState('desc');
  const [filasPorPagina, setFilasPorPagina] = useState(10);
  const [pagina, setPagina] = useState(1);

  const cargar = async () => {
    setCargando(true);
    try {
      setMovimientos(await api.listarMovimientos());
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

  const movimientosPeriodo = useMemo(
    () => movimientos.filter((m) => enRango(m.fecha, desde, hasta)),
    [movimientos, desde, hasta]
  );

  const movimientosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return movimientosPeriodo;
    return movimientosPeriodo.filter((m) =>
      [m.detalle, m.monto, m.fecha]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(termino)
    );
  }, [movimientosPeriodo, busqueda]);

  const movimientosOrdenados = useMemo(() => {
    const lista = [...movimientosFiltrados];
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
  }, [movimientosFiltrados, ordenCampo, ordenDir]);

  const totalPaginas = Math.max(1, Math.ceil(movimientosOrdenados.length / filasPorPagina));
  const paginaActual = Math.min(pagina, totalPaginas);

  const movimientosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * filasPorPagina;
    return movimientosOrdenados.slice(inicio, inicio + filasPorPagina);
  }, [movimientosOrdenados, paginaActual, filasPorPagina]);

  const totalPeriodo = useMemo(
    () => movimientosPeriodo.reduce((acc, m) => acc + Number(m.monto), 0),
    [movimientosPeriodo]
  );

  const exportarExcel = () => {
    if (movimientosOrdenados.length === 0) return;

    const filas = movimientosOrdenados.map((m, i) => ({
      'N°': i + 1,
      Fecha: m.fecha,
      Tipo: m.tipo === 'gasto' ? 'Gasto' : 'Traspaso',
      'Detalle / Título': m.detalle,
      Monto: Number(m.monto),
    }));

    const ws = XLSX.utils.json_to_sheet(filas);
    ws['!cols'] = [
      { wch: 5 },
      { wch: 12 },
      { wch: 10 },
      { wch: 40 },
      { wch: 12 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Movimientos');

    const nombreArchivo = `movimientos_${desde}_${hasta}.xlsx`;
    XLSX.writeFile(wb, nombreArchivo);
  };

  if (cargando) {
    return <p className="muted">Cargando…</p>;
  }

  return (
    <section>
      <div className="toolbar">
        <div className="toolbar-left">
          <p className="muted toolbar-hint">
            Gastos y traspasos registrados por ti.
          </p>
        </div>
        <div className="toolbar-left">
          <button
            type="button"
            className="btn"
            onClick={exportarExcel}
            disabled={movimientosOrdenados.length === 0}
          >
            ⬇ Exportar Excel
          </button>
        </div>
      </div>

      <PeriodoIndicador />

      {error && <div className="alert error">{error}</div>}

      <div className="tabla-wrap">
        <div className="lista-filtros-bar">
          <p className="lista-filtros-titulo">Buscar y filtrar</p>
          <div className="lista-filtros-controles">
            <label className="filtro-campo filtro-campo-buscador">
              <span className="filtro-campo-label">Buscar por detalle o título</span>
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

        {movimientosFiltrados.length === 0 ? (
          <p className="lista-vacia muted">
            {movimientos.length === 0
              ? 'No tienes movimientos registrados todavía.'
              : 'No hay movimientos que coincidan con los filtros.'}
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
                  <button type="button" className="th-sort" onClick={() => alternarOrden('detalle')}>
                    Detalle / Título <span className="th-sort-icon">{iconoOrden('detalle')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="th-sort" onClick={() => alternarOrden('monto')}>
                    Monto <span className="th-sort-icon">{iconoOrden('monto')}</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {movimientosPaginados.map((m) => (
                <tr key={`${m.tipo}-${m.id}`}>
                  <td>{formatFecha(m.fecha)}</td>
                  <td>
                    <span className={`badge ${m.tipo === 'gasto' ? 'egreso' : 'traspaso'}`}>
                      {m.tipo === 'gasto' ? 'Gasto' : 'Traspaso'}
                    </span>
                  </td>
                  <td>{m.detalle}</td>
                  <td className="right">{formatMoney(m.monto)}</td>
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
        />
      </div>
    </section>
  );
}
