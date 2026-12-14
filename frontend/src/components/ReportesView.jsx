import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { formatMoney, toISO } from '../utils.js';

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

export default function ReportesView() {
  const [gastos, setGastos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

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

  if (cargando) {
    return <p className="muted">Cargando…</p>;
  }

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
            {filasComparativa.map((fila) => (
              <tr key={fila.key}>
                <td>{fila.etiqueta}</td>
                <td className="right">{formatMoney(fila.fijo)}</td>
                <td className="right">{formatMoney(fila.variable)}</td>
                <td className="right">
                  <strong>{formatMoney(fila.total)}</strong>
                </td>
              </tr>
            ))}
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
    </section>
  );
}
