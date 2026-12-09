// Servidor HTTP de la aplicación destino. En esta etapa: listado y detalle de propuestas,
// términos y condiciones, estáticos, chequeo de salud y páginas de estado.
import { Hono } from 'hono';
import type { Kysely } from 'kysely';
import { encabezadosDeSeguridad, estaticos } from '../comun/http';
import { describirError, type Registro } from '../comun/registro';
import type { Reloj } from '../comun/reloj';
import { html } from '../comun/vistas/Documento';
import { cuerpoDePropuesta, propuestasConConteos, vinculosDePropuesta } from './datos/propuestas';
import { armarDetalle } from './dominio/detalle';
import { leerIdentificador } from './dominio/identificadores';
import { armarListado, leerOrden, leerPagina, type Listado } from './dominio/listado';
import { PARAMETROS_DEL_RANKING, PROPUESTAS_POR_PAGINA } from './dominio/parametros';
import { inicioDeVentanaDeTendencia } from './dominio/ranking';
import type { TablasAplicacion } from './esquema';
import type { EventoAplicacion } from './registro';
import { ErrorInterno, NoEncontrada } from './vistas/Estados';
import { PaginaDetalle } from './vistas/Detalle';
import { PaginaListado } from './vistas/Listado';
import type { ContextoDeVista } from './vistas/Pagina';
import { PaginaTerminos } from './vistas/Terminos';

export interface DependenciasAplicacion {
  base: Kysely<TablasAplicacion>;
  reloj: Reloj;
  registro: Registro<EventoAplicacion>;
  urlEmisor: string;
  debug: boolean;
}

export function crearServidorAplicacion(dep: DependenciasAplicacion): Hono {
  const app = new Hono();
  // Sin sesiones todavía: toda visita es de un visitante sin sesión (H-1).
  const contexto: ContextoDeVista = { debug: dep.debug, urlEmisor: dep.urlEmisor, sesion: false };

  app.use(encabezadosDeSeguridad());
  app.use('/estaticos/comun/*', estaticos());
  app.use('/estaticos/aplicacion/*', estaticos());

  app.get('/salud', (c) => c.text('ok'));

  app.get('/', async (c) => {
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
    return c.html(html(<PaginaListado contexto={contexto} orden={orden} listado={listado} />), listado ? 200 : 503);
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
    return c.html(html(<PaginaDetalle contexto={contexto} detalle={detalle} />));
  });

  app.get('/terminos', (c) => c.html(html(<PaginaTerminos contexto={contexto} />)));

  app.notFound((c) => c.html(html(<NoEncontrada contexto={contexto} />), 404));
  app.onError((error, c) => {
    dep.registro.registrar('error_interno', describirError(error));
    return c.html(html(<ErrorInterno contexto={contexto} />), 500);
  });

  return app;
}
