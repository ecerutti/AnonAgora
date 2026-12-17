// Rutas de la creación de propuestas (F-AP-08): cupo, recordatorio, editor, revisor de
// lenguaje, vista previa y publicación. "Revisar" envía el texto al revisor y, si lo aprueba,
// muestra la vista previa; "Publicar" publica. El borrador viaja en cada pedido y el servidor
// no lo guarda (H-10, P-0022 Decisión 4) ni lo registra en los archivos de eventos: la sesión
// solo conserva la huella del texto aprobado, para no publicar uno que el revisor no vio.
// Publicar no escribe ni bloquea el registro del ciudadano (P-0030, Decisión 3).
import { createHash } from 'node:crypto';
import type { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { diaEn } from '../comun/dias';
import { html } from '../comun/vistas/Documento';
import { ciudadanoDe, contextoDe, type Entorno, type Pedido } from './cuenta';
import { diasConsumidos } from './datos/cupo';
import { buscarVinculables, type PropuestaVinculable } from './datos/busqueda';
import { propuestasParaVincular, publicarComoCiudadano, RechazoDePropuesta } from './datos/propuestas';
import {
  BORRADOR_VACIO,
  hayErrores,
  leerBorrador,
  leerVinculos,
  revisarBorrador,
  type Borrador,
  type ErroresDelBorrador,
} from './dominio/borrador';
import { cupoAgotado, estadoDelCupo, type EstadoDelCupo } from './dominio/cupo';
import { leerIdentificador, mostrarIdentificador } from './dominio/identificadores';
import { LIMITES_DE_PROPUESTA } from './dominio/parametros';
import { RevisorNoDisponible } from './dominio/revisor';
import type { SesionDeCiudadano } from './dominio/sesiones';
import type { DependenciasAplicacion } from './servidor';
import {
  PaginaCupoAgotado,
  PaginaEditor,
  PaginaRecordatorio,
  PaginaVistaPrevia,
  type BusquedaDeVinculos,
  type ResultadoDelRevisor,
} from './vistas/Creacion';

/** Huella del título y el cuerpo que aprobó el revisor: la sesión guarda esto, no el texto. */
const huella = (borrador: Borrador) =>
  createHash('sha256').update(JSON.stringify([borrador.titulo.trim(), borrador.cuerpo.trim()]), 'utf8').digest();

/** Resultados del buscador de propuestas para mencionar (H-12). */
const VINCULABLES_POR_BUSQUEDA = 8;

/** Ningún borrador válido ocupa tanto: título, cuerpo y vínculos, codificados en el formulario. */
const TAMANO_MAXIMO_DEL_PEDIDO = 512 * 1024;

export function montarCreacion(app: Hono<Entorno>, dep: DependenciasAplicacion): void {
  const limites = LIMITES_DE_PROPUESTA;
  const pagina = (c: Pedido, nodo: unknown, estado: 200 | 400 = 200) => {
    // Las pantallas llevan el borrador: el navegador no las guarda.
    c.header('Cache-Control', 'no-store');
    return c.html(html(nodo as never), estado);
  };

  const cupoDe = async (sesion: SesionDeCiudadano): Promise<EstadoDelCupo> => {
    const hoy = diaEn(dep.zonaHoraria, dep.reloj.ahora());
    return estadoDelCupo(await diasConsumidos(dep.base, sesion.claves.claveDeCupo, hoy), hoy, dep.cupoAnual);
  };

  /** Controla el borrador contra la base: números de las propuestas mencionadas y retiradas. */
  const revisar = async (borrador: Borrador) => {
    const vinculables = await propuestasParaVincular(dep.base, leerVinculos(borrador.vinculos).ids);
    const { errores, ids } = revisarBorrador(borrador, limites, vinculables);
    return { errores, ids, vinculables };
  };

  /**
   * Buscador de propuestas para mencionar (H-12): por texto o por número, solo vigentes,
   * porque un aviso de retiro no se puede vincular (P-0033).
   */
  const buscarParaMencionar = async (texto: string): Promise<PropuestaVinculable[]> => {
    const limpio = texto.trim().slice(0, 200);
    if (!limpio) return [];
    const numero = /^\S+$/.test(limpio) ? leerIdentificador(limpio) : null;
    return buscarVinculables(dep.base, limpio, numero, VINCULABLES_POR_BUSQUEDA);
  };

  // Con JavaScript, el editor busca sin recargar la página: el borrador queda en el navegador.
  app.get('/propuestas/vinculables', async (c) => {
    c.header('Cache-Control', 'no-store');
    const sesion = c.get('sesion');
    if (sesion?.tipo !== 'ciudadano') return c.json({ error: 'sin_sesion' }, 401);
    return c.json({ resultados: await buscarParaMencionar(c.req.query('q') ?? '') });
  });

  // El aviso de la publicación se muestra una sola vez, en el detalle de la propuesta publicada.
  app.use(async (c, next) => {
    const sesion = c.get('sesion');
    if (c.req.method === 'GET' && sesion?.tipo === 'ciudadano' && sesion.avisoDePublicacion) {
      c.set('avisoDePublicacion', sesion.avisoDePublicacion);
      sesion.avisoDePublicacion = undefined;
    }
    return next();
  });

  // Entrada desde el listado (o la barra superior): cupo y recordatorio. Desde el detalle de
  // una propuesta, con su número como vínculo: cupo y editor (F-AP-08, condición de entrada).
  app.get('/propuestas/nueva', async (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    const vinculo = leerIdentificador(c.req.query('vinculo') ?? '');
    const cupo = await cupoDe(sesion);
    if (cupoAgotado(cupo)) return pagina(c, <PaginaCupoAgotado contexto={contextoDe(c, dep)} cupo={cupo} desde={vinculo} />);
    if (vinculo === null) return pagina(c, <PaginaRecordatorio contexto={contextoDe(c, dep)} cupo={cupo} />);
    const borrador = { ...BORRADOR_VACIO, vinculos: `#${vinculo}`, desde: vinculo };
    return pagina(c, <PaginaEditor contexto={contextoDe(c, dep)} borrador={borrador} limites={limites} cupo={cupo} />);
  });

  app.get('/propuestas/nueva/redactar', async (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    const cupo = await cupoDe(sesion);
    if (cupoAgotado(cupo)) return pagina(c, <PaginaCupoAgotado contexto={contextoDe(c, dep)} cupo={cupo} desde={null} />);
    return pagina(c, <PaginaEditor contexto={contextoDe(c, dep)} borrador={BORRADOR_VACIO} limites={limites} cupo={cupo} />);
  });

  app.post('/propuestas/nueva', bodyLimit({ maxSize: TAMANO_MAXIMO_DEL_PEDIDO }), async (c) => {
    const sesion = ciudadanoDe(c);
    if (sesion instanceof Response) return sesion;
    const campos = await c.req.parseBody();
    const borrador = leerBorrador(campos, limites);
    const accion = campos['accion'];
    const contexto = contextoDe(c, dep);

    const cupo = await cupoDe(sesion);
    if (cupoAgotado(cupo)) return pagina(c, <PaginaCupoAgotado contexto={contexto} cupo={cupo} desde={borrador.desde} />);
    const editor = (
      opciones: { errores?: ErroresDelBorrador; revisor?: ResultadoDelRevisor; vinculables?: BusquedaDeVinculos } = {},
      estado: 200 | 400 = 200,
    ) =>
      pagina(c, <PaginaEditor contexto={contexto} borrador={borrador} limites={limites} cupo={cupo} {...opciones} />, estado);

    // Sin JavaScript, buscar una propuesta para mencionar o mencionar una de los resultados
    // vuelve al mismo editor, con el borrador que viajó en el formulario (H-10, H-12).
    const agregar = typeof campos['agregar'] === 'string' ? leerIdentificador(campos['agregar']) : null;
    if (accion === 'buscar' || agregar !== null) {
      const texto = typeof campos['buscar_vinculo'] === 'string' ? campos['buscar_vinculo'].slice(0, 200) : '';
      if (agregar !== null && !leerVinculos(borrador.vinculos).ids.includes(agregar)) {
        borrador.vinculos = [borrador.vinculos.trim(), mostrarIdentificador(agregar)].filter(Boolean).join(' ');
      }
      const vinculables: BusquedaDeVinculos = { texto, resultados: texto.trim() ? await buscarParaMencionar(texto) : null };
      return editor({ vinculables });
    }
    if (accion !== 'revisar' && accion !== 'publicar') return editor();
    const { errores, ids, vinculables } = await revisar(borrador);
    if (hayErrores(errores)) return editor({ errores }, 400);

    // F-AP-08, pasos 4 y 5: el revisor de lenguaje, con reintentos y fail-closed (P-0022). Al
    // publicar no se vuelve a llamar si el texto es el que ya aprobó en esta sesión.
    const aprobado = sesion.revisionAprobada?.equals(huella(borrador)) === true;
    if (accion === 'revisar' || !aprobado) {
      try {
        const veredicto = await dep.revisor.revisar({ titulo: borrador.titulo.trim(), cuerpo: borrador.cuerpo.trim() });
        if (veredicto.resultado === 'rechazada') {
          // El motivo del rechazo no se registra fuera del modo debug (P-0020).
          dep.registro.registrar('rechazo_del_revisor');
          return editor({ revisor: { tipo: 'rechazo', aspectos: veredicto.aspectos } });
        }
      } catch (error) {
        if (!(error instanceof RevisorNoDisponible)) throw error;
        dep.registro.registrar('error_del_revisor', { estado: error.estado ?? 'sin_respuesta' });
        return editor({ revisor: { tipo: 'no_disponible' } });
      }
      sesion.revisionAprobada = huella(borrador);
    }

    if (accion === 'revisar') {
      const mencionadas = ids.map((id) => ({ id, titulo: vinculables.get(id)!.titulo }));
      return pagina(c, <PaginaVistaPrevia contexto={contexto} borrador={borrador} mencionadas={mencionadas} cupo={cupo} />);
    }

    // F-AP-08, paso 6: la publicación, con su cupo y el apoyo del autor, en una transacción.
    let id: string;
    try {
      id = await publicarComoCiudadano(
        dep.base,
        dep.reloj,
        limites,
        { limite: dep.cupoAnual, zonaHoraria: dep.zonaHoraria },
        sesion.claves,
        { titulo: borrador.titulo, cuerpo: borrador.cuerpo, vinculos: ids },
      );
    } catch (error) {
      if (!(error instanceof RechazoDePropuesta)) throw error;
      // Otra pestaña usó el último lugar, o una propuesta mencionada se retiró mientras tanto.
      if (error.motivo === 'cupo_agotado') {
        return pagina(c, <PaginaCupoAgotado contexto={contexto} cupo={await cupoDe(sesion)} desde={borrador.desde} />);
      }
      const nuevo = await revisar(borrador);
      if (hayErrores(nuevo.errores)) return editor({ errores: nuevo.errores }, 400);
      throw error;
    }
    sesion.revisionAprobada = undefined;
    dep.registro.registrar('publicacion');
    // F-AP-08, paso 7: el detalle de la propuesta publicada, con la confirmación.
    sesion.avisoDePublicacion = id;
    return c.redirect(`/propuestas/${id}`, 303);
  });
}
