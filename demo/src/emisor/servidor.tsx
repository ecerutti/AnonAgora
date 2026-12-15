// Servidor HTTP del emisor: el recorrido del registro (F-CI-01), con la verificación de
// identidad simulada (DP-0001), sus estáticos, el chequeo de salud y las páginas de estado.
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { encabezadosDeSeguridad, estaticos, soloDesdeElPropioSitio } from '../comun/http';
import { describirError, type Registro } from '../comun/registro';
import { html } from '../comun/vistas/Documento';
import { generarCuilFicticio, leerCuilFicticio } from './dominio/cuil';
import type { EstadoDelFlujo, FlujosDeEmision } from './dominio/flujos';
import type { EventoEmisor } from './registro';
import type { TextosDelEmisor } from './textos_del_despliegue';
import { ErrorInternoEmisor, NoEncontradaEmisor } from './vistas/Estados';
import {
  PaginaAviso,
  PaginaContinuacion,
  PaginaIdentidad,
  PaginaIdentidadYaEmitida,
  PaginaInicio,
  PaginaRegistroEnCurso,
  type ContextoEmisor,
} from './vistas/Registro';
import { esProveedor, PaginaProveedor, PaginaSelector } from './vistas/Simulacion';

export interface DependenciasEmisor {
  registro: Registro<EventoEmisor>;
  flujos: FlujosDeEmision;
  textos: TextosDelEmisor;
  urlAplicacion: string;
  debug: boolean;
}

/** Cookie del flujo de registro: de este host y solo de sesión (`__Host-`, sin vencimiento). */
const COOKIE = 'registro';
const OPCIONES_DE_COOKIE = { path: '/', secure: true, httpOnly: true, sameSite: 'Lax', prefix: 'host' } as const;

export function crearServidorEmisor(dep: DependenciasEmisor): Hono {
  const app = new Hono();
  const vista = { urlAplicacion: dep.urlAplicacion, debug: dep.debug };
  const contexto: ContextoEmisor = { ...vista, textos: dep.textos };
  const sesionDe = (c: Context) => getCookie(c, COOKIE, 'host');

  // El emisor envía a la aplicación destino el formulario con el ticket (P-0026).
  app.use(encabezadosDeSeguridad([new URL(dep.urlAplicacion).origin]));
  app.use('/estaticos/comun/*', estaticos());
  app.use('/estaticos/emisor/*', estaticos());
  app.use(soloDesdeElPropioSitio());

  app.get('/salud', (c) => c.text('ok'));

  // Las pantallas del registro dependen del flujo de cada persona: no se guardan en caché.
  const pagina = (c: Context, nodo: unknown, estado: 200 | 400 | 503 = 200) => {
    c.header('Cache-Control', 'no-store');
    return c.html(html(nodo as never), estado);
  };
  const falla = (c: Context, error: unknown, reintento: string) => {
    dep.registro.registrar('error_interno', { origen: 'aplicacion_destino', ...describirError(error) });
    return pagina(c, <PaginaAviso contexto={contexto} aviso="falla" reintento={reintento} />, 503);
  };
  /** Adónde va el navegador después de una acción, según cómo quedó el flujo. */
  const seguir = (c: Context, estado: EstadoDelFlujo | undefined) =>
    c.redirect(estado?.etapa === 'verificacion' ? '/verificacion' : '/registro', 303);

  app.get('/', (c) => pagina(c, <PaginaInicio contexto={contexto} />));

  app.post('/registro/iniciar', async (c) => {
    const actual = dep.flujos.estado(sesionDe(c));
    // Un registro ya avanzado sigue donde estaba; uno terminado deja lugar a otro.
    if (actual?.etapa === 'verificacion' || actual?.etapa === 'identidad' || actual?.etapa === 'entregado') {
      return seguir(c, actual);
    }
    await dep.flujos.abandonar(sesionDe(c));
    setCookie(c, COOKIE, dep.flujos.abrir(), OPCIONES_DE_COOKIE);
    return c.redirect('/verificacion', 303);
  });

  app.get('/verificacion', (c) => {
    const estado = dep.flujos.estado(sesionDe(c));
    if (estado?.etapa !== 'verificacion') return c.redirect('/registro', 303);
    return pagina(c, <PaginaSelector contexto={contexto} />);
  });

  app.get('/verificacion/:proveedor', (c) => {
    const proveedor = c.req.param('proveedor');
    if (!esProveedor(proveedor)) return c.notFound();
    const estado = dep.flujos.estado(sesionDe(c));
    if (estado?.etapa !== 'verificacion') return c.redirect('/registro', 303);
    return pagina(c, <PaginaProveedor contexto={contexto} proveedor={proveedor} cuil={generarCuilFicticio()} error={false} />);
  });

  app.post('/verificacion/:proveedor', async (c) => {
    const proveedor = c.req.param('proveedor');
    if (!esProveedor(proveedor)) return c.notFound();
    const sesion = sesionDe(c);
    if (dep.flujos.estado(sesion)?.etapa !== 'verificacion') return c.redirect('/registro', 303);
    const ingresado = (await c.req.parseBody())['cuil'];
    const texto = typeof ingresado === 'string' ? ingresado.slice(0, 40) : '';
    const cuil = leerCuilFicticio(texto);
    if (!cuil) return pagina(c, <PaginaProveedor contexto={contexto} proveedor={proveedor} cuil={texto} error />, 400);
    try {
      // El CUIL se usa para derivar el `anon_seed` y no se conserva (P-0015).
      await dep.flujos.verificar(sesion, cuil);
    } catch (error) {
      return falla(c, error, '/verificacion');
    }
    return c.redirect('/registro', 303);
  });

  app.get('/registro', (c) => {
    const sesion = sesionDe(c);
    const estado = dep.flujos.estado(sesion);
    if (!estado) {
      if (sesion === undefined) return c.redirect('/', 303);
      deleteCookie(c, COOKIE, OPCIONES_DE_COOKIE);
      return pagina(c, <PaginaAviso contexto={contexto} aviso="vencido" />);
    }
    switch (estado.etapa) {
      case 'verificacion':
        return c.redirect('/verificacion', 303);
      case 'identidad':
        return pagina(c, <PaginaIdentidad contexto={contexto} pseudonimo={estado.pseudonimo} colision={estado.aviso === 'colision'} />);
      case 'entregado':
        return pagina(c, <PaginaContinuacion contexto={contexto} pseudonimo={estado.pseudonimo} ticket={estado.ticket} />);
      case 'rechazado':
        return estado.motivo === 'cool_down'
          ? pagina(c, <PaginaIdentidadYaEmitida contexto={contexto} finDelCoolDown={estado.finDelCoolDown} />)
          : pagina(c, <PaginaRegistroEnCurso contexto={contexto} />);
      case 'reemplazado':
        return pagina(c, <PaginaAviso contexto={contexto} aviso="reemplazado" />);
    }
  });

  app.post('/registro/otra', async (c) => {
    try {
      return seguir(c, await dep.flujos.generarOtro(sesionDe(c)));
    } catch (error) {
      return falla(c, error, '/registro');
    }
  });

  app.post('/registro/aceptar', async (c) => {
    try {
      return seguir(c, await dep.flujos.aceptar(sesionDe(c)));
    } catch (error) {
      return falla(c, error, '/registro');
    }
  });

  app.notFound((c) => c.html(html(<NoEncontradaEmisor {...vista} />), 404));
  app.onError((error, c) => {
    dep.registro.registrar('error_interno', describirError(error));
    return c.html(html(<ErrorInternoEmisor {...vista} />), 500);
  });

  return app;
}
