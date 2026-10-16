import { useEffect, useMemo, useState } from 'react';
import { formatFecha, formatMoney } from '../utils.js';
import Acciones from './Acciones.jsx';
import DetalleModal from './DetalleModal.jsx';
import Paginacion from './Paginacion.jsx';

const COLUMNAS_ORDENABLES = {
  fecha: (a, b) => a.fecha.localeCompare(b.fecha),
  titulo: (a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base' }),
  categoria: (a, b) =>
    (a.categoria_nombre || '').localeCompare(b.categoria_nombre || '', 'es', {
      sensitivity: 'base',
    }),
  tipo: (a, b) => (a.tipo || '').localeCompare(b.tipo || ''),
  monto: (a, b) => Number(a.monto) - Number(b.monto),
  usuario: (a, b) =>
    (a.usuario_nombre || '').localeCompare(b.usuario_nombre || '', 'es', {
      sensitivity: 'base',
    }),
};

export default function HistorialGastosView({ gastos, categorias }) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroUsuario, setFiltroUsuario] = useState('');
  const [ordenCampo, setOrdenCampo] = useState('fecha');
  const [ordenDir, setOrdenDir] = useState('desc');
  const [filasPorPagina, setFilasPorPagina] = useState(10);
  const [pagina, setPagina] = useState(1);
  const [viendo, setViendo] = useState(null);

  useEffect(() => {
    setPagina(1);
  }, [
    busqueda,
    filtroCategoria,
    filtroTipo,
    filtroUsuario,
    filasPorPagina,
    ordenCampo,
    ordenDir,
  ]);

  const usuariosOpciones = useMemo(() => {
    const mapa = new Map();
    for (const g of gastos) {
      if (g.usuario_id != null && g.usuario_nombre) {
        mapa.set(String(g.usuario_id), g.usuario_nombre);
      }
    }
    return [...mapa.entries()]
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  }, [gastos]);

  const alternarOrden = (campo) => {
    if (ordenCampo === campo) {
      setOrdenDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setOrdenCampo(campo);
      setOrdenDir(campo === 'fecha' || campo === 'monto' ? 'desc' : 'asc');
    }
  };

  const iconoOrden = (campo) => {
    if (ordenCampo !== campo) return '↕';
    return ordenDir === 'asc' ? '↑' : '↓';
  };

  const gastosFiltrados = useMemo(() => {
    let lista = gastos;

    if (filtroCategoria) {
      lista = lista.filter((g) => String(g.categoria_id) === filtroCategoria);
    }
    if (filtroTipo) {
      lista = lista.filter((g) => g.tipo === filtroTipo);
    }
    if (filtroUsuario) {
      lista = lista.filter((g) => String(g.usuario_id) === filtroUsuario);
    }

    const termino = busqueda.trim().toLowerCase();
    if (termino) {
      lista = lista.filter((g) =>
        [g.titulo, g.detalle, g.categoria_nombre, g.usuario_nombre]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(termino)
      );
    }

    return lista;
  }, [gastos, filtroCategoria, filtroTipo, filtroUsuario, busqueda]);

  const gastosOrdenados = useMemo(() => {
    const lista = [...gastosFiltrados];
    const comparar = COLUMNAS_ORDENABLES[ordenCampo] || COLUMNAS_ORDENABLES.fecha;
    lista.sort((a, b) => {
      let cmp = comparar(a, b);
      if (cmp === 0) cmp = b.id - a.id;
      return ordenDir === 'asc' ? cmp : -cmp;
    });
    return lista;
  }, [gastosFiltrados, ordenCampo, ordenDir]);

  const totalPaginas = Math.max(1, Math.ceil(gastosOrdenados.length / filasPorPagina));
  const paginaActual = Math.min(pagina, totalPaginas);

  const gastosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * filasPorPagina;
    return gastosOrdenados.slice(inicio, inicio + filasPorPagina);
  }, [gastosOrdenados, paginaActual, filasPorPagina]);

  const total = useMemo(
    () => gastosFiltrados.reduce((acc, g) => acc + Number(g.monto), 0),
    [gastosFiltrados]
  );

  const hayFiltros =
    busqueda.trim() || filtroCategoria || filtroTipo || filtroUsuario;

  return (
    <section>
      <div className="toolbar">
        <div className="toolbar-left">
          <p className="muted" style={{ margin: 0 }}>
            Consulta de todos los gastos registrados
          </p>
        </div>
        <div className="total">
          Total: <strong>{formatMoney(total)}</strong>
        </div>
      </div>

      <div className="tabla-wrap">
        <div className="lista-filtros-bar">
          <p className="lista-filtros-titulo">Buscar y filtrar</p>
          <div className="lista-filtros-controles">
            <label className="filtro-campo filtro-campo-buscador">
              <span className="filtro-campo-label">Buscar</span>
              <input
                type="search"
                className="filtro"
                placeholder="Título, detalle, categoría…"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </label>
            <label className="filtro-campo">
              <span className="filtro-campo-label">Categoría</span>
              <select
                className="filtro"
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
              >
                <option value="">Todas</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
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
                <option value="variable">variable</option>
                <option value="fijo">fijo</option>
              </select>
            </label>
            <label className="filtro-campo">
              <span className="filtro-campo-label">Usuario</span>
              <select
                className="filtro"
                value={filtroUsuario}
                onChange={(e) => setFiltroUsuario(e.target.value)}
              >
                <option value="">Todos</option>
                {usuariosOpciones.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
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

        {gastosFiltrados.length === 0 ? (
          <p className="lista-vacia muted">
            {gastos.length === 0
              ? 'No hay gastos registrados todavía.'
              : hayFiltros
                ? 'No hay gastos que coincidan con los filtros.'
                : 'No hay gastos registrados.'}
          </p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>
                  <button
                    type="button"
                    className="th-sort"
                    onClick={() => alternarOrden('fecha')}
                  >
                    Fecha <span className="th-sort-icon">{iconoOrden('fecha')}</span>
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="th-sort"
                    onClick={() => alternarOrden('titulo')}
                  >
                    Título <span className="th-sort-icon">{iconoOrden('titulo')}</span>
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="th-sort"
                    onClick={() => alternarOrden('categoria')}
                  >
                    Categoría{' '}
                    <span className="th-sort-icon">{iconoOrden('categoria')}</span>
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="th-sort"
                    onClick={() => alternarOrden('tipo')}
                  >
                    Tipo <span className="th-sort-icon">{iconoOrden('tipo')}</span>
                  </button>
                </th>
                <th className="right">
                  <button
                    type="button"
                    className="th-sort"
                    onClick={() => alternarOrden('monto')}
                  >
                    Monto <span className="th-sort-icon">{iconoOrden('monto')}</span>
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="th-sort"
                    onClick={() => alternarOrden('usuario')}
                  >
                    Usuario <span className="th-sort-icon">{iconoOrden('usuario')}</span>
                  </button>
                </th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {gastosPaginados.map((g) => (
                <tr key={g.id}>
                  <td>{formatFecha(g.fecha)}</td>
                  <td>{g.titulo}</td>
                  <td>{g.categoria_nombre}</td>
                  <td>
                    <span className={`badge ${g.tipo}`}>{g.tipo}</span>
                  </td>
                  <td className="right">{formatMoney(g.monto)}</td>
                  <td>{g.usuario_nombre || <span className="muted">—</span>}</td>
                  <td className="acciones">
                    <Acciones onVer={() => setViendo(g)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <Paginacion
          pagina={paginaActual}
          totalItems={gastosOrdenados.length}
          filasPorPagina={filasPorPagina}
          onPaginaChange={setPagina}
        />
      </div>

      <DetalleModal
        open={!!viendo}
        title="Detalle del gasto"
        onClose={() => setViendo(null)}
        campos={
          viendo
            ? [
                { label: 'Fecha', value: formatFecha(viendo.fecha) },
                { label: 'Título', value: viendo.titulo },
                { label: 'Categoría', value: viendo.categoria_nombre },
                {
                  label: 'Tipo',
                  value: <span className={`badge ${viendo.tipo}`}>{viendo.tipo}</span>,
                },
                { label: 'Monto', value: formatMoney(viendo.monto) },
                { label: 'Usuario', value: viendo.usuario_nombre },
                { label: 'Detalle', value: viendo.detalle },
              ]
            : []
        }
      />
    </section>
  );
}
