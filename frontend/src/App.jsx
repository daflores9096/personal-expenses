import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';
import Login from './components/Login.jsx';
import Sidebar from './components/Sidebar.jsx';
import BottomNav from './components/BottomNav.jsx';
import InicioView from './components/InicioView.jsx';
import GastosView from './components/GastosView.jsx';
import IngresosView from './components/IngresosView.jsx';
import GastosFijosView from './components/GastosFijosView.jsx';
import CategoriasView from './components/CategoriasView.jsx';
import UsuariosView from './components/UsuariosView.jsx';
import RespaldosView from './components/RespaldosView.jsx';
import AhorrosView from './components/AhorrosView.jsx';
import AhorrosOrigenesView from './components/AhorrosOrigenesView.jsx';
import TraspasosView from './components/TraspasosView.jsx';
import MovimientosView from './components/MovimientosView.jsx';
import HistorialGastosView from './components/HistorialGastosView.jsx';
import ReportesView from './components/ReportesView.jsx';

const TITULOS = {
  inicio: 'Inicio',
  gastos: 'Gastos',
  'historial-gastos': 'Historial Gastos',
  ingresos: 'Ingresos',
  ahorros: 'Ahorros',
  traspasos: 'Traspasos',
  movimientos: 'Movimientos',
  reportes: 'Reportes',
  'ahorros-origenes': 'Orígenes de ahorro',
  'gastos-fijos': 'Gastos Fijos',
  categorias: 'Categorías',
  usuarios: 'Usuarios',
  respaldos: 'Respaldos',
};

export default function App() {
  const { usuario, esAdmin, cargando: cargandoAuth, logout } = useAuth();
  const [seccion, setSeccion] = useState('inicio');
  const [sidebarAbierto, setSidebarAbierto] = useState(false);
  const [filtroGastosNav, setFiltroGastosNav] = useState(null);

  const [categorias, setCategorias] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [errorGlobal, setErrorGlobal] = useState(null);

  const cargarCategorias = useCallback(async () => {
    setCategorias(await api.listarCategorias());
  }, []);

  const cargarGastos = useCallback(async () => {
    setGastos(await api.listarGastos());
  }, []);

  const seleccionarSeccion = useCallback((id) => {
    setSeccion(id);
    if (id === 'gastos') {
      setFiltroGastosNav({ clear: true, ts: Date.now() });
    }
  }, []);

  const verGastosPorCategoria = useCallback((categoriaId) => {
    setFiltroGastosNav({ categoriaId: String(categoriaId), ts: Date.now() });
    setSeccion('gastos');
  }, []);

  useEffect(() => {
    if (usuario) setSeccion('inicio');
  }, [usuario?.id]);

  useEffect(() => {
    if (!usuario) return;
    (async () => {
      try {
        setCargandoDatos(true);
        await Promise.all([cargarCategorias(), cargarGastos()]);
        setErrorGlobal(null);
      } catch (e) {
        setErrorGlobal(e.message);
      } finally {
        setCargandoDatos(false);
      }
    })();
  }, [usuario, cargarCategorias, cargarGastos]);

  if (cargandoAuth) {
    return <div className="login-screen"><p className="muted">Cargando…</p></div>;
  }

  if (!usuario) {
    return <Login />;
  }

  // Evita que un appuser vea secciones de admin (defensa adicional al menú).
  const SECCIONES_ADMIN = ['gastos-fijos', 'categorias', 'usuarios', 'respaldos', 'ahorros-origenes'];
  const seccionEfectiva =
    !esAdmin && SECCIONES_ADMIN.includes(seccion) ? 'inicio' : seccion;

  const renderContenido = () => {
    if (
      cargandoDatos &&
      (seccionEfectiva === 'gastos' ||
        seccionEfectiva === 'historial-gastos' ||
        seccionEfectiva === 'categorias')
    ) {
      return <p className="muted">Cargando…</p>;
    }
    switch (seccionEfectiva) {
      case 'inicio':
        return <InicioView onVerGastosCategoria={verGastosPorCategoria} />;
      case 'categorias':
        return (
          <CategoriasView
            categorias={categorias}
            recargar={cargarCategorias}
            recargarGastos={cargarGastos}
          />
        );
      case 'ingresos':
        return <IngresosView />;
      case 'ahorros':
        return <AhorrosView />;
      case 'traspasos':
        return <TraspasosView />;
      case 'movimientos':
        return <MovimientosView />;
      case 'reportes':
        return <ReportesView />;
      case 'ahorros-origenes':
        return <AhorrosOrigenesView />;
      case 'gastos-fijos':
        return <GastosFijosView categorias={categorias} />;
      case 'usuarios':
        return <UsuariosView />;
      case 'respaldos':
        return <RespaldosView />;
      case 'historial-gastos':
        return <HistorialGastosView gastos={gastos} categorias={categorias} />;
      case 'gastos':
      default:
        return (
          <GastosView
            gastos={gastos}
            categorias={categorias}
            recargar={cargarGastos}
            filtroGastosNav={filtroGastosNav}
          />
        );
    }
  };

  return (
    <div className="layout">
      <Sidebar
        activo={seccionEfectiva}
        onSelect={seleccionarSeccion}
        abierto={sidebarAbierto}
        onCerrar={() => setSidebarAbierto(false)}
      />

      <div className="content">
        <header className="topbar">
          <h1>{TITULOS[seccionEfectiva] || 'Control de Gastos'}</h1>
          <button className="topbar-logout" onClick={logout}>
            ⎋ Cerrar sesión
          </button>
        </header>

        <main className="container">
          {errorGlobal && <div className="alert error">{errorGlobal}</div>}
          {renderContenido()}
        </main>
      </div>

      <BottomNav
        activo={seccionEfectiva}
        onSelect={seleccionarSeccion}
        onAbrirMenu={() => setSidebarAbierto(true)}
      />
    </div>
  );
}
