// Cliente HTTP ligero para la API de gastos.
// Todas las rutas son relativas a /api (nginx o el proxy de Vite las redirigen al backend).

const BASE = '/api';
const TOKEN_KEY = 'gastos_token';
const LAST_ACTIVITY_KEY = 'gastos_last_activity';

/** 1 hora de inactividad antes de cerrar sesión. */
export const SESSION_TIMEOUT_MS = 60 * 60 * 1000;

export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token) => {
    sessionStorage.setItem(TOKEN_KEY, token);
    tokenStore.touchActivity();
  },
  clear: () => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(LAST_ACTIVITY_KEY);
    // Limpia tokens antiguos en localStorage (migración).
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  },
  touchActivity: () => sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now())),
  getLastActivity: () => Number(sessionStorage.getItem(LAST_ACTIVITY_KEY)) || 0,
  isInactiveExpired: () => {
    const last = Number(sessionStorage.getItem(LAST_ACTIVITY_KEY));
    if (!last) return false;
    return Date.now() - last > SESSION_TIMEOUT_MS;
  },
};

// Callback que se dispara cuando la API responde 401 (sesión inválida/expirada).
let onUnauthorized = null;
export function setOnUnauthorized(cb) {
  onUnauthorized = cb;
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = tokenStore.get();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, { ...options, headers });

  if (res.status === 401 && onUnauthorized) {
    onUnauthorized();
  }

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const mensaje = data?.error || `Error ${res.status}`;
    const error = new Error(mensaje);
    error.campos = data?.campos;
    error.status = res.status;
    throw error;
  }

  if (token) {
    tokenStore.touchActivity();
  }

  return data;
}

export const api = {
  // Autenticación
  login: (username, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  me: () => request('/auth/me'),

  // Usuarios (solo admin)
  listarUsuarios: () => request('/usuarios'),
  crearUsuario: (usuario) =>
    request('/usuarios', { method: 'POST', body: JSON.stringify(usuario) }),
  actualizarUsuario: (id, usuario) =>
    request(`/usuarios/${id}`, { method: 'PUT', body: JSON.stringify(usuario) }),
  eliminarUsuario: (id) => request(`/usuarios/${id}`, { method: 'DELETE' }),

  // Categorías
  listarCategorias: () => request('/categorias'),
  crearCategoria: (nombre) =>
    request('/categorias', { method: 'POST', body: JSON.stringify({ nombre }) }),
  actualizarCategoria: (id, nombre) =>
    request(`/categorias/${id}`, { method: 'PUT', body: JSON.stringify({ nombre }) }),
  eliminarCategoria: (id) => request(`/categorias/${id}`, { method: 'DELETE' }),

  // Gastos
  listarGastos: () => request('/gastos'),
  crearGasto: (gasto) =>
    request('/gastos', { method: 'POST', body: JSON.stringify(gasto) }),
  actualizarGasto: (id, gasto) =>
    request(`/gastos/${id}`, { method: 'PUT', body: JSON.stringify(gasto) }),
  eliminarGasto: (id) => request(`/gastos/${id}`, { method: 'DELETE' }),

  // Gastos fijos
  listarGastosFijos: (desde, hasta) => {
    const params = new URLSearchParams();
    if (desde) params.set('desde', desde);
    if (hasta) params.set('hasta', hasta);
    const qs = params.toString();
    return request(`/gastos-fijos${qs ? `?${qs}` : ''}`);
  },
  crearGastoFijo: (gastoFijo) =>
    request('/gastos-fijos', { method: 'POST', body: JSON.stringify(gastoFijo) }),
  actualizarGastoFijo: (id, gastoFijo) =>
    request(`/gastos-fijos/${id}`, { method: 'PUT', body: JSON.stringify(gastoFijo) }),
  eliminarGastoFijo: (id) => request(`/gastos-fijos/${id}`, { method: 'DELETE' }),
  pagarGastoFijo: (id, pago) =>
    request(`/gastos-fijos/${id}/pagar`, { method: 'POST', body: JSON.stringify(pago) }),

  // Ingresos
  listarIngresos: () => request('/ingresos'),
  crearIngreso: (ingreso) =>
    request('/ingresos', { method: 'POST', body: JSON.stringify(ingreso) }),
  actualizarIngreso: (id, ingreso) =>
    request(`/ingresos/${id}`, { method: 'PUT', body: JSON.stringify(ingreso) }),
  eliminarIngreso: (id) => request(`/ingresos/${id}`, { method: 'DELETE' }),

  // Ahorros USD
  listarAhorrosOrigenes: () => request('/ahorros-origenes'),
  listarAhorrosOrigenesAdmin: () => request('/ahorros-origenes?todos=1'),
  crearAhorroOrigen: (origen) =>
    request('/ahorros-origenes', { method: 'POST', body: JSON.stringify(origen) }),
  actualizarAhorroOrigen: (id, origen) =>
    request(`/ahorros-origenes/${id}`, { method: 'PUT', body: JSON.stringify(origen) }),
  eliminarAhorroOrigen: (id) => request(`/ahorros-origenes/${id}`, { method: 'DELETE' }),
  listarAhorrosMovimientos: () => request('/ahorros-movimientos'),
  crearAhorroMovimiento: (mov) =>
    request('/ahorros-movimientos', { method: 'POST', body: JSON.stringify(mov) }),
  actualizarAhorroMovimiento: (id, mov) =>
    request(`/ahorros-movimientos/${id}`, { method: 'PUT', body: JSON.stringify(mov) }),
  eliminarAhorroMovimiento: (id) =>
    request(`/ahorros-movimientos/${id}`, { method: 'DELETE' }),

  // Movimientos (usuario: propios; admin: historial completo)
  listarMovimientos: () => request('/movimientos'),

  // Traspasos
  listarTraspasos: () => request('/traspasos'),
  crearTraspaso: (traspaso) =>
    request('/traspasos', { method: 'POST', body: JSON.stringify(traspaso) }),
  actualizarTraspaso: (id, traspaso) =>
    request(`/traspasos/${id}`, { method: 'PUT', body: JSON.stringify(traspaso) }),
  eliminarTraspaso: (id) => request(`/traspasos/${id}`, { method: 'DELETE' }),

  // Respaldos (solo admin)
  descargarRespaldo: async () => {
    const token = tokenStore.get();
    const res = await fetch(`${BASE}/respaldos/descargar`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (res.status === 401 && onUnauthorized) {
      onUnauthorized();
    }

    if (!res.ok) {
      let mensaje = `Error ${res.status}`;
      try {
        const data = await res.json();
        mensaje = data?.error || mensaje;
      } catch {
        // respuesta no JSON
      }
      throw new Error(mensaje);
    }

    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const nombre = match?.[1] || `respaldo-gastos-${new Date().toISOString().slice(0, 10)}.sql`;

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nombre;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  restaurarRespaldo: async (archivo, confirmacion) => {
    const formData = new FormData();
    formData.append('archivo', archivo);
    formData.append('confirmacion', confirmacion);

    const token = tokenStore.get();
    const res = await fetch(`${BASE}/respaldos/restaurar`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    if (res.status === 401 && onUnauthorized) {
      onUnauthorized();
    }

    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { error: text };
      }
    }

    if (!res.ok) {
      const error = new Error(data?.error || `Error ${res.status}`);
      error.detalle = data?.detalle;
      throw error;
    }

    return data;
  },
};
