// Fin de la sesión por inactividad (P-0027, F-AP-03). Cuentan como actividad el teclado, el
// clic o toque y el desplazamiento; los temporizadores y las pestañas abiertas, no. Mientras
// haya interacción sin pedidos al servidor, se le avisa como máximo una vez por intervalo. Al
// vencer el plazo, la pantalla se vacía y se va al ingreso, en todas las pestañas.

interface EstadoDeSesion {
  restanteMs: number;
  notificacionMs: number;
}

const canal = 'BroadcastChannel' in window ? new BroadcastChannel('sesion') : null;
let intervaloDeNotificacion = 5 * 60_000;
let ultimaRenovacion = Date.now(); // El pedido de esta página ya renovó la sesión.
let huboInteraccion = false;
let vencimiento: number | undefined;
let cerrada = false;

/** No queda a la vista ningún dato de la sesión, ni por un instante. */
function vaciarLaPantalla(destino: string): void {
  if (cerrada) return;
  cerrada = true;
  document.body.replaceChildren();
  document.title = 'Sesión cerrada';
  location.replace(destino);
}

function cerrarPorInactividad(): void {
  canal?.postMessage('vencida');
  vaciarLaPantalla('/ingresar?motivo=inactividad');
}

async function consultar(ruta: string): Promise<EstadoDeSesion | null> {
  const respuesta = await fetch(ruta, { method: 'POST', headers: { Accept: 'application/json' } });
  if (respuesta.status === 401) return null;
  if (!respuesta.ok) throw new Error(String(respuesta.status));
  return (await respuesta.json()) as EstadoDeSesion;
}

function programar(estado: EstadoDeSesion): void {
  intervaloDeNotificacion = estado.notificacionMs;
  clearTimeout(vencimiento);
  vencimiento = window.setTimeout(revisar, estado.restanteMs + 500);
}

/** Llegó la hora en que la sesión vencería: se pregunta al servidor, sin renovarla. */
async function revisar(): Promise<void> {
  try {
    const estado = await consultar('/sesion/estado');
    if (estado) programar(estado);
    else cerrarPorInactividad();
  } catch {
    vencimiento = window.setTimeout(revisar, 30_000);
  }
}

async function notificarActividad(): Promise<void> {
  huboInteraccion = false;
  ultimaRenovacion = Date.now();
  try {
    const estado = await consultar('/sesion/actividad');
    if (estado) programar(estado);
    else cerrarPorInactividad();
  } catch {
    // Sin conexión: la próxima interacción vuelve a intentarlo.
  }
}

function alInteractuar(): void {
  if (cerrada) return;
  if (Date.now() - ultimaRenovacion >= intervaloDeNotificacion) void notificarActividad();
  else huboInteraccion = true;
}

for (const evento of ['keydown', 'pointerdown', 'touchstart', 'scroll', 'wheel']) {
  window.addEventListener(evento, alInteractuar, { passive: true, capture: true });
}
// La interacción que no alcanzó el intervalo se avisa cuando el intervalo se cumple.
window.setInterval(() => {
  if (!cerrada && huboInteraccion && Date.now() - ultimaRenovacion >= intervaloDeNotificacion) void notificarActividad();
}, 15_000);

if (canal) {
  canal.onmessage = (mensaje) => {
    if (mensaje.data === 'vencida') vaciarLaPantalla('/ingresar?motivo=inactividad');
    if (mensaje.data === 'salida') vaciarLaPantalla('/ingresar');
  };
  // Al salir desde una pestaña, las demás también dejan de mostrar la sesión.
  document.addEventListener('submit', (evento) => {
    if (evento.target instanceof HTMLFormElement && new URL(evento.target.action).pathname === '/salir') {
      canal.postMessage('salida');
    }
  });
}

void revisar();
