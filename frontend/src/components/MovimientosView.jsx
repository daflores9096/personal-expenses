import * as XLSX from 'xlsx';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { usePeriodo } from '../periodo.jsx';
import { enRango, formatFecha, formatMoney } from '../utils.js';
import PeriodoIndicador from './PeriodoIndicador.jsx';
import Paginacion from './Paginacion.jsx';

export default function MovimientosView() {
  const { usuario, esAdmin } = useAuth();
  const { desde, hasta } = usePeriodo();
  const [movimientos, setMovimientos] = useState([]);
  const [ingresos, setIngresos] = useState([]);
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
      const [m, i] = await Promise.all([api.listarMovimientos(), api.listarIngresos()]);
      setMovimientos(m);
      setIngresos(i);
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
      setOrdenDir(campo === 'detalle' || campo === 'usuario' ? 'asc' : 'desc');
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
      [m.detalle, m.monto, m.fecha, m.usuario_nombre, m.tipo === 'gasto' ? 'gasto' : 'traspaso']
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
      } else if (ordenCampo === 'usuario') {
        cmp = (a.usuario_nombre || '').localeCompare(b.usuario_nombre || '', 'es', {
          sensitivity: 'base',
        });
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

  const totalMovimientos = useMemo(
    () => movimientosPeriodo.reduce((acc, m) => acc + Number(m.monto), 0),
    [movimientosPeriodo]
  );

  // Usuario: solo sus ingresos del período. Admin: todos los ingresos del período.
  const totalIngresos = useMemo(
    () =>
      ingresos
        .filter((i) => {
          if (!enRango(i.fecha, desde, hasta)) return false;
          if (esAdmin) return true;
          return Number(i.usuario_id) === Number(usuario?.id);
        })
        .reduce((acc, i) => acc + Number(i.monto), 0),
    [ingresos, usuario?.id, desde, hasta, esAdmin]
  );

  const restante = totalIngresos - totalMovimientos;

  const exportarExcel = () => {
    if (movimientosOrdenados.length === 0) return;

    const filas = movimientosOrdenados.map((m, i) => {
      const fila = {
        'N°': i + 1,
        Fecha: m.fecha,
        'Detalle / Título': m.detalle,
        Tipo: m.tipo === 'gasto' ? 'Gasto' : 'Traspaso',
        Monto: Number(m.monto),
      };
      if (esAdmin) {
        fila['Registrado por'] = m.usuario_nombre || '';
      }
      return fila;
    });

    const filaTotal = {
      'N°': '',
      Fecha: '',
      'Detalle / Título': 'TOTAL',
      Tipo: '',
      Monto: Number(totalMovimientos.toFixed(2)),
    };
    const filaRestante = {
      'N°': '',
      Fecha: '',
      'Detalle / Título': 'Restante',
      Tipo: '',
      Monto: Number(restante.toFixed(2)),
    };
    if (esAdmin) {
      filaTotal['Registrado por'] = '';
      filaRestante['Registrado por'] = '';
    }
    filas.push(filaTotal, filaRestante);

    const ws = XLSX.utils.json_to_sheet(filas);
    ws['!cols'] = esAdmin
      ? [{ wch: 5 }, { wch: 12 }, { wch: 40 }, { wch: 10 }, { wch: 12 }, { wch: 16 }]
      : [{ wch: 5 }, { wch: 12 }, { wch: 40 }, { wch: 10 }, { wch: 12 }];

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
            {esAdmin
              ? 'Historial de gastos y traspasos de todos los usuarios.'
              : 'Gastos y traspasos registrados por ti.'}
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

      <div className="dash-grid">
        <div className="card dash-card dash-destacada">
          <h3 className="dash-card-titulo">📋 Total de movimientos</h3>
          <div className="dash-numero amber">{formatMoney(totalMovimientos)}</div>
          <p className="muted">Suma de gastos y traspasos en el período seleccionado.</p>
        </div>

        <div className="card dash-card dash-saldo">
          <h3 className="dash-card-titulo">💰 Restante</h3>
          <div className={`dash-numero ${restante >= 0 ? 'green' : 'red'}`}>
            {formatMoney(restante)}
          </div>
          <p className="muted">
            Ingresos del período: {formatMoney(totalIngresos)} · Movimientos:{' '}
            {formatMoney(totalMovimientos)}
          </p>
        </div>
      </div>

      <div className="tabla-wrap">
        <div className="lista-filtros-bar">
          <p className="lista-filtros-titulo">Buscar y filtrar</p>
          <div className="lista-filtros-controles">
            <label className="filtro-campo filtro-campo-buscador">
              <span className="filtro-campo-label">
                {esAdmin ? 'Buscar por detalle, título o usuario' : 'Buscar por detalle o título'}
              </span>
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
              ? esAdmin
                ? 'No hay movimientos registrados todavía.'
                : 'No tienes movimientos registrados todavía.'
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
                <th>
                  <button type="button" className="th-sort" onClick={() => alternarOrden('detalle')}>
                    Detalle / Título <span className="th-sort-icon">{iconoOrden('detalle')}</span>
                  </button>
                </th>
                <th>Tipo</th>
                {esAdmin && (
                  <th>
                    <button
                      type="button"
                      className="th-sort"
                      onClick={() => alternarOrden('usuario')}
                    >
                      Registrado por <span className="th-sort-icon">{iconoOrden('usuario')}</span>
                    </button>
                  </th>
                )}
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
                  <td>{m.detalle}</td>
                  <td>
                    <span className={`badge ${m.tipo === 'gasto' ? 'egreso' : 'traspaso'}`}>
                      {m.tipo === 'gasto' ? 'Gasto' : 'Traspaso'}
                    </span>
                  </td>
                  {esAdmin && (
                    <td>{m.usuario_nombre || <span className="muted">—</span>}</td>
                  )}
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
