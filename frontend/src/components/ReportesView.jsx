import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { formatFecha, formatMoney, toISO } from '../utils.js';
import DetalleModal from './DetalleModal.jsx';
import Paginacion from './Paginacion.jsx';

const MESES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/** Lista de los últimos N meses calendario (incluye el mes actual), del más antiguo al más reciente. */
function ultimosMeses(n) {
  const now = new Date();
  const lista = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const desde = toISO(new Date(y, m, 1));
    const hasta = toISO(new Date(y, m + 1, 0));
    lista.push({
      key: `${y}-${String(m + 1).padStart(2, '0')}`,
      etiqueta: `${MESES_ES[m]} ${y}`,
      desde,
      hasta,
    });
  }
  return lista;
}

function sumarPorTipo(gastos, desde, hasta) {
  let fijo = 0;
  let variable = 0;
  for (const g of gastos) {
    if (g.fecha < desde || g.fecha > hasta) continue;
    const monto = Number(g.monto) || 0;
    if (g.tipo === 'fijo') fijo += monto;
    else variable += monto;
  }
  return { fijo, variable, total: fijo + variable };
}

function gastosDelMesTipo(gastos, desde, hasta, tipo) {
  return gastos
    .filter((g) => g.fecha >= desde && g.fecha <= hasta && g.tipo === tipo)
    .sort((a, b) => {
      const cmp = b.fecha.localeCompare(a.fecha);
      return cmp !== 0 ? cmp : b.id - a.id;
    });
}

export default function ReportesView() {
  const [gastos, setGastos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [viendo, setViendo] = useState(null);
  const [paginaDetalle, setPaginaDetalle] = useState(1);
  const detalleRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        setCargando(true);
        setGastos(await api.listarGastos());
        setError(null);
      } catch (e) {
        setError(e.message);
      } finally {
        setCargando(false);
      }
    })();
  }, []);

  const mesActual = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    return {
      etiqueta: `${MESES_ES[m]} ${y}`,
      desde: toISO(new Date(y, m, 1)),
      hasta: toISO(new Date(y, m + 1, 0)),
    };
  }, []);

  const totalesMesActual = useMemo(
    () => sumarPorTipo(gastos, mesActual.desde, mesActual.hasta),
    [gastos, mesActual]
  );

  const mesesComparativa = useMemo(() => ultimosMeses(6), []);

  const filasComparativa = useMemo(
    () =>
      mesesComparativa.map((mes) => {
        const { fijo, variable, total } = sumarPorTipo(gastos, mes.desde, mes.hasta);
        return { ...mes, fijo, variable, total };
      }),
    [gastos, mesesComparativa]
  );

  const promedio6Meses = useMemo(() => {
    const n = filasComparativa.length || 1;
    const fijo = filasComparativa.reduce((acc, f) => acc + f.fijo, 0) / n;
    const variable = filasComparativa.reduce((acc, f) => acc + f.variable, 0) / n;
    return { fijo, variable };
  }, [filasComparativa]);

  const gastosDetalle = useMemo(() => {
    if (!detalle) return [];
    return gastosDelMesTipo(gastos, detalle.desde, detalle.hasta, detalle.tipo);
  }, [gastos, detalle]);

  const totalDetalle = useMemo(
    () => gastosDetalle.reduce((acc, g) => acc + Number(g.monto), 0),
    [gastosDetalle]
  );

  const filasPorPaginaDetalle = 10;
  const totalPaginasDetalle = Math.max(
    1,
    Math.ceil(gastosDetalle.length / filasPorPaginaDetalle)
  );
  const paginaDetalleActual = Math.min(paginaDetalle, totalPaginasDetalle);

  const gastosDetallePaginados = useMemo(() => {
    const inicio = (paginaDetalleActual - 1) * filasPorPaginaDetalle;
    return gastosDetalle.slice(inicio, inicio + filasPorPaginaDetalle);
  }, [gastosDetalle, paginaDetalleActual]);

  useEffect(() => {
    setPaginaDetalle(1);
  }, [detalle?.key, detalle?.tipo]);

  useEffect(() => {
    if (detalle && detalleRef.current) {
      detalleRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [detalle]);

  const abrirDetalle = (fila, tipo) => {
    setDetalle({
      key: fila.key,
      etiqueta: fila.etiqueta,
      desde: fila.desde,
      hasta: fila.hasta,
      tipo,
    });
  };

  const cerrarDetalle = () => setDetalle(null);

  if (cargando) {
    return <p className="muted">Cargando…</p>;
  }

  const etiquetaTipo = detalle?.tipo === 'fijo' ? 'Gastos fijos' : 'Gastos variables';

  return (
    <section className="reportes">
      {error && <div className="alert error">{error}</div>}

      <h2 className="reportes-seccion-titulo">Mes en curso — {mesActual.etiqueta}</h2>
      <div className="dash-grid">
        <div className="card dash-card dash-destacada">
          <h3 className="dash-card-titulo">📌 Gastos fijos</h3>
          <div className="dash-numero amber">{formatMoney(totalesMesActual.fijo)}</div>
          <p className="muted">Total de gastos fijos registrados en el mes actual.</p>
        </div>
        <div className="card dash-card">
          <h3 className="dash-card-titulo">🧾 Gastos variables</h3>
          <div className="dash-numero">{formatMoney(totalesMesActual.variable)}</div>
          <p className="muted">Total de gastos variables registrados en el mes actual.</p>
        </div>
        <div className="card dash-card dash-saldo">
          <h3 className="dash-card-titulo">📊 Total del mes</h3>
          <div className="dash-numero green">{formatMoney(totalesMesActual.total)}</div>
          <p className="muted">
            Fijos: {formatMoney(totalesMesActual.fijo)} · Variables:{' '}
            {formatMoney(totalesMesActual.variable)}
          </p>
        </div>
      </div>

      <h2 className="reportes-seccion-titulo">Promedio últimos 6 meses</h2>
      <div className="dash-grid">
        <div className="card dash-card dash-destacada">
          <h3 className="dash-card-titulo">📌 Promedio gastos fijos</h3>
          <div className="dash-numero amber">{formatMoney(promedio6Meses.fijo)}</div>
          <p className="muted">Promedio mensual de gastos fijos en los últimos 6 meses.</p>
        </div>
        <div className="card dash-card">
          <h3 className="dash-card-titulo">🧾 Promedio gastos variables</h3>
          <div className="dash-numero">{formatMoney(promedio6Meses.variable)}</div>
          <p className="muted">Promedio mensual de gastos variables en los últimos 6 meses.</p>
        </div>
      </div>

      <h2 className="reportes-seccion-titulo">Comparativa últimos 6 meses</h2>
      <p className="muted reportes-hint">
        Haz clic en un monto de Gastos fijos o Gastos variables para ver el detalle de ese mes.
      </p>
      <div className="tabla-wrap">
        <table className="tabla">
          <thead>
            <tr>
              <th>Mes</th>
              <th className="right">Gastos fijos</th>
              <th className="right">Gastos variables</th>
              <th className="right">Total</th>
            </tr>
          </thead>
          <tbody>
            {filasComparativa.map((fila) => {
              const activoFijo =
                detalle?.key === fila.key && detalle?.tipo === 'fijo';
              const activoVariable =
                detalle?.key === fila.key && detalle?.tipo === 'variable';
              return (
                <tr key={fila.key}>
                  <td>{fila.etiqueta}</td>
                  <td className="right">
                    <button
                      type="button"
                      className={`reportes-monto-link${activoFijo ? ' active' : ''}`}
                      onClick={() => abrirDetalle(fila, 'fijo')}
                      title={`Ver gastos fijos de ${fila.etiqueta}`}
                    >
                      {formatMoney(fila.fijo)}
                    </button>
                  </td>
                  <td className="right">
                    <button
                      type="button"
                      className={`reportes-monto-link${activoVariable ? ' active' : ''}`}
                      onClick={() => abrirDetalle(fila, 'variable')}
                      title={`Ver gastos variables de ${fila.etiqueta}`}
                    >
                      {formatMoney(fila.variable)}
                    </button>
                  </td>
                  <td className="right">
                    <strong>{formatMoney(fila.total)}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td>
                <strong>Promedio</strong>
              </td>
              <td className="right">
                <strong>{formatMoney(promedio6Meses.fijo)}</strong>
              </td>
              <td className="right">
                <strong>{formatMoney(promedio6Meses.variable)}</strong>
              </td>
              <td className="right">
                <strong>
                  {formatMoney(promedio6Meses.fijo + promedio6Meses.variable)}
                </strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {detalle && (
        <div className="reportes-detalle" ref={detalleRef}>
          <div className="toolbar">
            <div className="toolbar-left">
              <h2 className="reportes-seccion-titulo" style={{ margin: 0 }}>
                {etiquetaTipo} — {detalle.etiqueta}
              </h2>
            </div>
            <div className="toolbar-left">
              <div className="total">
                Total: <strong>{formatMoney(totalDetalle)}</strong>
              </div>
              <button type="button" className="btn" onClick={cerrarDetalle}>
                Cerrar detalle
              </button>
            </div>
          </div>

          <div className="tabla-wrap">
            {gastosDetalle.length === 0 ? (
              <p className="lista-vacia muted">
                No hay {detalle.tipo === 'fijo' ? 'gastos fijos' : 'gastos variables'} en este
                mes.
              </p>
            ) : (
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Título</th>
                    <th>Categoría</th>
                    <th>Registrado por</th>
                    <th className="right">Monto</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {gastosDetallePaginados.map((g) => (
                    <tr key={g.id}>
                      <td>{formatFecha(g.fecha)}</td>
                      <td>{g.titulo}</td>
                      <td>{g.categoria_nombre || <span className="muted">—</span>}</td>
                      <td>{g.usuario_nombre || <span className="muted">—</span>}</td>
                      <td className="right">{formatMoney(g.monto)}</td>
                      <td className="acciones">
                        <button
                          type="button"
                          className="btn-link"
                          onClick={() => setViendo(g)}
                        >
                          Ver
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <Paginacion
              pagina={paginaDetalleActual}
              totalItems={gastosDetalle.length}
              filasPorPagina={filasPorPaginaDetalle}
              onPaginaChange={setPaginaDetalle}
            />
          </div>
        </div>
      )}

      <DetalleModal
        open={!!viendo}
        title="Detalle del gasto"
        onClose={() => setViendo(null)}
        campos={
          viendo
            ? [
                { label: 'Fecha', value: formatFecha(viendo.fecha) },
                { label: 'Título', value: viendo.titulo },
                { label: 'Detalle', value: viendo.detalle },
                { label: 'Categoría', value: viendo.categoria_nombre },
                {
                  label: 'Tipo',
                  value: (
                    <span className={`badge ${viendo.tipo}`}>{viendo.tipo}</span>
                  ),
                },
                { label: 'Monto', value: formatMoney(viendo.monto) },
                { label: 'Registrado por', value: viendo.usuario_nombre },
              ]
            : []
        }
      />
    </section>
  );
}
