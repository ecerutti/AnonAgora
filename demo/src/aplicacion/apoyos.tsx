// Rutas del apoyo a propuestas (F-AP-07). Apoyar no pide confirmación; retirar el apoyo sí
// (H-8): el servidor solo lo retira si el pedido llega confirmado, desde el diálogo o desde la
// página de confirmación que muestra sin JavaScript. Ninguna de las dos acciones se registra
// en los archivos de eventos (P-0020), y ninguna escribe ni bloquea el registro del ciudadano
// (P-0030, Decisión 3).
import type { Hono } from 'hono';
import { html } from '../comun/vistas/Documento';
import { ciudadanoDe, contextoDe, type Entorno, type Pedido } from './cuenta';
import { apoyaLaPropuesta, apoyar, datosDePropuesta, RechazoDePropuesta, retirarApoyo } from './datos/propuestas';
import { leerIdentificador } from './dominio/identificadores';
import type { DependenciasAplicacion } from './servidor';
import { PaginaConfirmarRetiroDeApoyo } from './vistas/Detalle';

/** El identificador de la ruta, solo en su forma canónica: los formularios la usan siempre. */
function idDeLaRuta(c: Pedido): string | null {
  const pedido = c.req.param('id') ?? '';
  return leerIdentificador(pedido) === pedido ? pedido : null;
}

const alDetalle = (c: Pedido, id: string) => c.redirect(`/propuestas/${id}`, 303);

export function montarApoyos(app: Hono<Entorno>, dep: DependenciasAplicacion): void {
  // El aviso del resultado se muestra una sola vez: cada página que se pide con la sesión lo
  // retira de ella, y solo el detalle de la propuesta en cuestión lo muestra.
  app.use(async (c, next) => {
    const sesion = c.get('sesion');
    if (c.req.method === 'GET' && sesion?.tipo === 'ciudadano' && sesion.avisoDeApoyo) {
      c.set('avisoDeApoyo', sesion.avisoDeApoyo);
      sesion.avisoDeApoyo = undefined;
    }
    return next();
  });

  // Rama A: dar apoyo.
  app.post('/propuestas/:id/apoyo', async (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    const id = idDeLaRuta(c);
    if (id === null) return c.notFound();
    try {
      await dep.base.transaction().execute((t) => apoyar(t, dep.reloj, sesion.claves.claveDeApoyos, id));
      sesion.avisoDeApoyo = { propuestaId: id, resultado: 'registrado' };
    } catch (error) {
      if (!(error instanceof RechazoDePropuesta)) throw error;
      if (error.motivo === 'propuesta_inexistente') return c.notFound();
      // Un apoyo repetido (un doble envío, otra pestaña) o una propuesta retirada: el detalle
      // muestra el estado real.
    }
    return alDetalle(c, id);
  });

  // Rama B: retirar el apoyo, con confirmación.
  app.post('/propuestas/:id/apoyo/retiro', async (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    const id = idDeLaRuta(c);
    if (id === null) return c.notFound();
    const confirmado = (await c.req.parseBody())['confirmado'] === 'si';
    if (!confirmado) {
      const datos = await datosDePropuesta(dep.base, id);
      if (datos === undefined) return c.notFound();
      // Sin apoyo que retirar, no hay nada que confirmar.
      if (datos.retirada || !(await apoyaLaPropuesta(dep.base, sesion.claves.claveDeApoyos, id))) return alDetalle(c, id);
      c.header('Cache-Control', 'no-store');
      return c.html(html(<PaginaConfirmarRetiroDeApoyo contexto={contextoDe(c, dep)} id={id} titulo={datos.titulo} />));
    }
    if (await retirarApoyo(dep.base, sesion.claves.claveDeApoyos, id)) {
      sesion.avisoDeApoyo = { propuestaId: id, resultado: 'retirado' };
    }
    return alDetalle(c, id);
  });
}
