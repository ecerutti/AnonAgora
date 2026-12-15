// Rutas de la cuenta del ciudadano: llegada desde el emisor y frase secreta (F-AP-01),
// tutorial y términos, ingreso (F-AP-02), "Mi identidad" (P-0028), salida y expiración de la
// sesión (F-AP-03, P-0027). Las sesiones viven solo en la memoria del servidor (DI-0002).
import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { html } from '../comun/vistas/Documento';
import { canjearTicket, aceptarTerminos, marcarTutorialCompletado, registroPendiente } from './dominio/ciudadanos';
import { confirmarAlEmisor } from './dominio/confirmacion';
import { esHashDeFrase } from './dominio/frase';
import { ingresar, registrar } from './dominio/ingreso';
import type { Sesion, SesionDeCiudadano } from './dominio/sesiones';
import type { DependenciasAplicacion } from './servidor';
import {
  PaginaCredencialesOlvidadas,
  PaginaIngreso,
  PaginaMiIdentidad,
  PaginaNoDisponible,
  type AvisoDelIngreso,
} from './vistas/Ingreso';
import {
  PaginaFrase,
  PaginaRegistroVencido,
  PaginaTerminosRechazados,
  PaginaTutorial,
  PASOS_DEL_TUTORIAL,
} from './vistas/Onboarding';
import type { ContextoDeVista } from './vistas/Pagina';
import { PaginaTerminos } from './vistas/Terminos';

export type Entorno = { Variables: { sesion: Sesion | undefined; idSesion: string | undefined } };
type Pedido = Context<Entorno>;

/** Ruta que recibe el ticket del registro, en un formulario que envía el emisor (P-0026). */
export const RUTA_DE_CONTINUACION = '/registro/continuar';

/** Cookie de la sesión: de este host y solo de sesión (`__Host-`, sin vencimiento propio). */
const COOKIE = 'sesion';
const OPCIONES_DE_COOKIE = { path: '/', secure: true, httpOnly: true, sameSite: 'Lax', prefix: 'host' } as const;

type Pendiente = 'tutorial' | 'terminos';
const RUTA_DEL_PENDIENTE: Record<Pendiente, string> = { tutorial: '/tutorial', terminos: '/terminos/aceptar' };
/** Lo que puede pedir quien tiene el onboarding pendiente, además del paso que le falta. */
const LIBRES_EN_EL_ONBOARDING = new Set(['/salir', '/sesion/estado', '/sesion/actividad', '/terminos']);

type Dependencias = DependenciasAplicacion;

/** Lo que le falta del onboarding a una sesión de ciudadano (F-AP-02, paso 4). */
function pendienteDe(sesion: SesionDeCiudadano, tcVersion: string): Pendiente | undefined {
  if (!sesion.tutorialCompletado) return 'tutorial';
  return sesion.tcVersionAceptada === tcVersion ? undefined : 'terminos';
}

/** Contexto de las vistas para el pedido: la navegación depende de la sesión. */
export function contextoDe(c: Pedido, dep: Pick<Dependencias, 'debug' | 'urlEmisor' | 'tcVersion'>): ContextoDeVista {
  const sesion = c.get('sesion');
  const ciudadano = sesion?.tipo === 'ciudadano' ? sesion : undefined;
  const enOnboarding = ciudadano !== undefined && pendienteDe(ciudadano, dep.tcVersion) !== undefined;
  return { debug: dep.debug, urlEmisor: dep.urlEmisor, sesion: ciudadano !== undefined && !enOnboarding, enOnboarding };
}

export function montarCuenta(app: Hono<Entorno>, dep: Dependencias): void {
  const contexto = (c: Pedido) => contextoDe(c, dep);
  const visitante: ContextoDeVista = { debug: dep.debug, urlEmisor: dep.urlEmisor, sesion: false };
  const pagina = (c: Pedido, nodo: unknown, estado: 200 | 400 | 401 = 200) => {
    c.header('Cache-Control', 'no-store');
    return c.html(html(nodo as never), estado);
  };

  const abrirSesion = (c: Pedido, sesion: Sesion) => {
    dep.sesiones.cerrar(c.get('idSesion'));
    const id = dep.sesiones.abrir(sesion);
    setCookie(c, COOKIE, id, OPCIONES_DE_COOKIE);
    c.set('idSesion', id);
    c.set('sesion', sesion);
  };
  const cerrarSesion = (c: Pedido) => {
    dep.sesiones.cerrar(c.get('idSesion'));
    deleteCookie(c, COOKIE, OPCIONES_DE_COOKIE);
    c.set('idSesion', undefined);
    c.set('sesion', undefined);
  };
  /** La sesión de ciudadano del pedido; si no hay, la respuesta que lleva al ingreso. */
  const ciudadanoDe = (c: Pedido): SesionDeCiudadano | Response => {
    const sesion = c.get('sesion');
    if (sesion?.tipo === 'ciudadano') return sesion;
    // Una cookie sin sesión es una sesión que venció (P-0027).
    return c.redirect(c.get('idSesion') === undefined ? '/ingresar' : '/ingresar?motivo=inactividad', 303);
  };
  const estadoDeLaSesion = (c: Pedido) => {
    const restanteMs = dep.sesiones.restante(c.get('idSesion'));
    c.header('Cache-Control', 'no-store');
    return restanteMs === undefined
      ? c.json({ sesion: 'cerrada' }, 401)
      : c.json({ restanteMs, notificacionMs: dep.notificacionDeActividadMs });
  };

  // Sesión del pedido. Consultar el estado no cuenta como actividad: no la renueva (P-0027).
  app.use(async (c, next) => {
    const id = getCookie(c, COOKIE, 'host');
    const ruta = c.req.path;
    const sesion = ruta === '/sesion/estado' ? undefined : dep.sesiones.usar(id);
    c.set('idSesion', id);
    c.set('sesion', sesion);
    if (sesion) c.header('Cache-Control', 'no-store');
    // Con el tutorial o los términos pendientes no se accede al resto de la plataforma (H-2).
    if (sesion?.tipo === 'ciudadano') {
      const falta = pendienteDe(sesion, dep.tcVersion);
      if (falta && ruta !== RUTA_DEL_PENDIENTE[falta] && !LIBRES_EN_EL_ONBOARDING.has(ruta)) {
        return c.redirect(RUTA_DEL_PENDIENTE[falta], 303);
      }
    }
    return next();
  });

  // --- Llegada desde el emisor y frase secreta (F-AP-01, pasos 1 a 4)

  app.post(RUTA_DE_CONTINUACION, async (c) => {
    const ticket = (await c.req.parseBody())['ticket'];
    const pendiente =
      typeof ticket === 'string' && ticket.length <= 128 ? await canjearTicket(dep.base, ticket, dep.reloj.ahora()) : undefined;
    if (!pendiente) return pagina(c, <PaginaRegistroVencido contexto={contexto(c)} />);
    // El registro pendiente queda asociado a una sesión de onboarding (P-0026, paso 4).
    abrirSesion(c, { tipo: 'registro', pendiente });
    return c.redirect('/registro/frase', 303);
  });

  app.get('/registro/frase', async (c) => {
    const sesion = c.get('sesion');
    if (sesion?.tipo === 'ciudadano') return c.redirect('/', 303);
    const pendiente = sesion && (await registroPendiente(dep.base, sesion.pendiente.idFlujo, dep.reloj.ahora()));
    if (!pendiente) {
      cerrarSesion(c);
      return pagina(c, <PaginaRegistroVencido contexto={visitante} />);
    }
    return pagina(
      c,
      <PaginaFrase contexto={visitante} pseudonimo={pendiente.pseudonimo} minimos={dep.minimosDeLaFrase} sinHash={false} />,
    );
  });

  app.post('/registro/frase', async (c) => {
    const sesion = c.get('sesion');
    if (sesion?.tipo === 'ciudadano') return c.redirect('/', 303);
    if (!sesion) return pagina(c, <PaginaRegistroVencido contexto={visitante} />);
    const { pendiente } = sesion;
    const hash = (await c.req.parseBody())['hash'];
    if (!esHashDeFrase(hash)) {
      return pagina(
        c,
        <PaginaFrase contexto={visitante} pseudonimo={pendiente.pseudonimo} minimos={dep.minimosDeLaFrase} sinHash />,
        400,
      );
    }
    const claves = await registrar(dep.base, dep.credenciales, pendiente, hash, () => dep.reloj.ahora());
    if (!claves) {
      cerrarSesion(c);
      return pagina(c, <PaginaRegistroVencido contexto={visitante} />);
    }
    // El registro del ciudadano ya está guardado: se confirma al emisor en segundo plano, con
    // reintentos (P-0026, pasos 5 a 7). El identificador del flujo vive solo en ese pedido.
    void confirmarAlEmisor(dep.emisor, pendiente.idFlujo, dep.reintentosDeConfirmacion, (falla) =>
      dep.registro.registrar('error_interno', { origen: 'confirmacion_al_emisor', error: falla }),
    );
    abrirSesion(c, {
      tipo: 'ciudadano',
      pseudonimo: pendiente.pseudonimo,
      anonId: pendiente.anonId,
      claves,
      tutorialCompletado: false,
      tcVersionAceptada: null,
      bienvenidaPendiente: true,
    });
    dep.registro.registrar('sesion', { tipo: 'inicio' });
    return c.redirect('/tutorial', 303);
  });

  // --- Tutorial y términos (F-AP-01, pasos 5 a 7)

  app.get('/tutorial', (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    if (sesion.tutorialCompletado) return c.redirect('/', 303);
    const pedido = Number(c.req.query('paso') ?? '1');
    const paso = Number.isInteger(pedido) && pedido >= 1 && pedido <= PASOS_DEL_TUTORIAL ? pedido : 1;
    return pagina(c, <PaginaTutorial contexto={contexto(c)} paso={paso} />);
  });

  app.post('/tutorial', async (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    if (!sesion.tutorialCompletado) {
      await marcarTutorialCompletado(dep.base, sesion.anonId);
      sesion.tutorialCompletado = true;
    }
    return c.redirect('/', 303);
  });

  app.get('/terminos/aceptar', (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    if (pendienteDe(sesion, dep.tcVersion) !== 'terminos') return c.redirect('/', 303);
    return pagina(c, <PaginaTerminos contexto={contexto(c)} aceptacion={{ versionNueva: sesion.tcVersionAceptada !== null }} />);
  });

  app.post('/terminos/aceptar', async (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    if (pendienteDe(sesion, dep.tcVersion) !== 'terminos') return c.redirect('/', 303);
    if ((await c.req.parseBody())['decision'] !== 'acepto') {
      // Rechazo: no se guarda nada y la sesión se cierra (F-AP-03).
      cerrarSesion(c);
      dep.registro.registrar('sesion', { tipo: 'cierre' });
      return pagina(c, <PaginaTerminosRechazados contexto={visitante} />);
    }
    await aceptarTerminos(dep.base, sesion.anonId, dep.tcVersion);
    sesion.tcVersionAceptada = dep.tcVersion;
    return c.redirect('/', 303);
  });

  // --- Ingreso (F-AP-02)

  const AVISOS_DE_INGRESO: Record<string, AvisoDelIngreso> = { inactividad: 'inactividad' };

  app.get('/ingresar', (c) => {
    if (c.get('sesion')?.tipo === 'ciudadano') return c.redirect('/', 303);
    // Una cookie que ya no tiene sesión no sirve: se quita.
    if (c.get('idSesion') !== undefined && !c.get('sesion')) deleteCookie(c, COOKIE, OPCIONES_DE_COOKIE);
    return pagina(c, <PaginaIngreso contexto={visitante} aviso={AVISOS_DE_INGRESO[c.req.query('motivo') ?? '']} />);
  });

  app.post('/ingresar', async (c) => {
    const cuerpo = await c.req.parseBody();
    const identidad = typeof cuerpo['identidad'] === 'string' ? cuerpo['identidad'].slice(0, 64) : '';
    const hash = cuerpo['hash'];
    if (!esHashDeFrase(hash)) return pagina(c, <PaginaIngreso contexto={visitante} aviso="sin_hash" />, 400);
    const ingreso = await ingresar(dep.base, dep.credenciales, identidad, hash);
    if (!ingreso) {
      // El motivo no se distingue, ni en la respuesta ni en el registro (P-0020).
      dep.registro.registrar('fallo_de_login', {});
      return pagina(c, <PaginaIngreso contexto={visitante} aviso="credenciales" />, 401);
    }
    abrirSesion(c, { tipo: 'ciudadano', ...ingreso.ciudadano, claves: ingreso.claves, bienvenidaPendiente: true });
    dep.registro.registrar('sesion', { tipo: 'inicio' });
    return c.redirect('/', 303);
  });

  app.get('/ingresar/credenciales-olvidadas', (c) => pagina(c, <PaginaCredencialesOlvidadas contexto={contexto(c)} />));

  // --- Sesión (F-AP-03, P-0027)

  app.post('/salir', (c) => {
    if (c.get('sesion')) dep.registro.registrar('sesion', { tipo: 'cierre' });
    cerrarSesion(c);
    return c.redirect('/ingresar', 303);
  });

  // El navegador avisa que hubo interacción: el pedido ya renovó la sesión.
  app.post('/sesion/actividad', estadoDeLaSesion);
  // El navegador pregunta cuánto le queda a la sesión, sin renovarla.
  app.post('/sesion/estado', estadoDeLaSesion);

  // --- Pantallas con sesión

  app.get('/mi-identidad', (c) => {
    const sesion = ciudadanoDe(c);
    return sesion instanceof Response ? sesion : pagina(c, <PaginaMiIdentidad contexto={contexto(c)} />);
  });

  app.post('/mi-identidad', (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    return pagina(c, <PaginaMiIdentidad contexto={contexto(c)} pseudonimo={sesion.pseudonimo} />);
  });

  // Crear y apoyar todavía no existen: sus controles llevan a un aviso.
  app.get('/propuestas/nueva', (c) => {
    const sesion = ciudadanoDe(c);
    return sesion instanceof Response ? sesion : pagina(c, <PaginaNoDisponible contexto={contexto(c)} funcion="crear" />);
  });

  app.post('/propuestas/:id/apoyo', (c) => {
    const sesion = ciudadanoDe(c);
    return sesion instanceof Response ? sesion : pagina(c, <PaginaNoDisponible contexto={contexto(c)} funcion="apoyar" />);
  });
}

