// Servidor HTTP de la aplicación destino: listado y detalle de propuestas, términos y
// condiciones, registro, ingreso y sesión (en `cuenta.tsx`), estáticos, chequeo de salud y
// páginas de estado.
import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import type { ClienteDelCanal, PoliticaDeReintentos } from '../comun/canal/cliente';
import { encabezadosDeSeguridad, estaticos, soloDesdeElPropioSitio } from '../comun/http';
import { describirError, type Registro } from '../comun/registro';
import type { Reloj } from '../comun/reloj';
import { html } from '../comun/vistas/Documento';
import { contextoDe, montarCuenta, RUTA_DE_CONTINUACION, type Entorno } from './cuenta';
import { cuerpoDePropuesta, propuestasConConteos, vinculosDePropuesta } from './datos/propuestas';
import type { Credenciales } from './dominio/credencial';
import { armarDetalle } from './dominio/detalle';
import type { MinimosDeLaFrase } from './dominio/frase';
import { leerIdentificador } from './dominio/identificadores';
import { armarListado, leerOrden, leerPagina, type Listado } from './dominio/listado';
import { PARAMETROS_DEL_RANKING, PROPUESTAS_POR_PAGINA } from './dominio/parametros';
import { inicioDeVentanaDeTendencia } from './dominio/ranking';
import type { Sesiones } from './dominio/sesiones';
import type { TablasAplicacion } from './esquema';
import type { EventoAplicacion } from './registro';
import { ErrorInterno, NoEncontrada } from './vistas/Estados';
import { PaginaDetalle } from './vistas/Detalle';
import { PaginaListado } from './vistas/Listado';
import { PaginaTerminos } from './vistas/Terminos';

export interface DependenciasAplicacion {
  base: Kysely<TablasAplicacion>;
  reloj: Reloj;
  registro: Registro<EventoAplicacion>;
  urlEmisor: string;
  debug: boolean;
  sesiones: Sesiones;
  credenciales: Credenciales;
  /** Canal con el emisor, para confirmarle las emisiones (P-0026). */
  emisor: Pick<ClienteDelCanal, 'invocar'>;
  reintentosDeConfirmacion: PoliticaDeReintentos;
  minimosDeLaFrase: MinimosDeLaFrase;
  /** Versión vigente de los términos y condiciones. */
  tcVersion: string;
  /** Intervalo mínimo entre notificaciones de actividad del navegador (P-0027). */
  notificacionDeActividadMs: number;
}

export function crearServidorAplicacion(dep: DependenciasAplicacion): Hono<Entorno> {
  const app = new Hono<Entorno>();

  app.use(encabezadosDeSeguridad());
  app.use('/estaticos/comun/*', estaticos());
  app.use('/estaticos/aplicacion/*', estaticos());
  // El ticket del registro llega en un formulario que envía el emisor (P-0026).
  app.use(soloDesdeElPropioSitio([RUTA_DE_CONTINUACION]));

  app.get('/salud', (c) => c.text('ok'));

  // Sesión, registro, onboarding, ingreso y salida. Va antes que las demás rutas: resuelve la
  // sesión de cada pedido y no deja pasar a quien tiene el onboarding pendiente.
  montarCuenta(app, dep);

  app.get('/', async (c) => {
    const contexto = contextoDe(c, dep);
    const sesion = c.get('sesion');
    // La bienvenida con el pseudónimo se muestra una sola vez (P-0028).
    const bienvenida = sesion?.tipo === 'ciudadano' && sesion.bienvenidaPendiente ? sesion.pseudonimo : undefined;
    if (sesion?.tipo === 'ciudadano') sesion.bienvenidaPendiente = false;
    const orden = leerOrden(c.req.query('orden'));
    const pagina = leerPagina(c.req.query('pagina'));
    const ahora = dep.reloj.ahora();
    let listado: Listado | null;
    try {
      const filas = await propuestasConConteos(dep.base, inicioDeVentanaDeTendencia(ahora, PARAMETROS_DEL_RANKING));
      listado = armarListado(filas, ahora, PARAMETROS_DEL_RANKING, orden, pagina, PROPUESTAS_POR_PAGINA);
    } catch (error) {
      dep.registro.registrar('error_interno', describirError(error));
      listado = null;
    }
    return c.html(
      html(<PaginaListado contexto={contexto} orden={orden} listado={listado} bienvenida={bienvenida} />),
      listado ? 200 : 503,
    );
  });

  // Detalle de una propuesta (F-AP-06). El número se acepta como lo escriba la persona
  // (minúsculas, O por 0, I o L por 1) y se redirige a su forma canónica.
  app.get('/propuestas/:id', async (c) => {
    const pedido = c.req.param('id');
    const id = leerIdentificador(pedido);
    if (id === null) return c.notFound();
    if (id !== pedido) return c.redirect(`/propuestas/${id}`, 301);
    const ahora = dep.reloj.ahora();
    const cuerpo = await cuerpoDePropuesta(dep.base, id);
    if (cuerpo === undefined) return c.notFound();
    const [filas, vinculos] = await Promise.all([
      propuestasConConteos(dep.base, inicioDeVentanaDeTendencia(ahora, PARAMETROS_DEL_RANKING)),
      vinculosDePropuesta(dep.base, id),
    ]);
    const detalle = armarDetalle(filas, ahora, PARAMETROS_DEL_RANKING, id, cuerpo, vinculos);
    if (detalle === null) return c.notFound();
    return c.html(html(<PaginaDetalle contexto={contextoDe(c, dep)} detalle={detalle} />));
  });

  app.get('/terminos', (c) => c.html(html(<PaginaTerminos contexto={contextoDe(c, dep)} />)));

  app.notFound((c) => c.html(html(<NoEncontrada contexto={contextoDe(c, dep)} />), 404));
  app.onError((error, c) => {
    dep.registro.registrar('error_interno', describirError(error));
    return c.html(html(<ErrorInterno contexto={contextoDe(c, dep)} />), 500);
  });

  return app;
}
