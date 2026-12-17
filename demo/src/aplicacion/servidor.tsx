// Servidor HTTP de la aplicación destino: listado y detalle de propuestas, términos y
// condiciones, registro, ingreso y sesión (en `cuenta.tsx`), apoyos (en `apoyos.tsx`),
// creación de propuestas (en `creacion.tsx`), estáticos, chequeo de salud y páginas de estado.
import { Hono } from 'hono';
import { diaEn } from '../comun/dias';
import type { Kysely } from 'kysely';
import type { ClienteDelCanal, PoliticaDeReintentos } from '../comun/canal/cliente';
import { encabezadosDeSeguridad, estaticos, soloDesdeElPropioSitio } from '../comun/http';
import { describirError, type Registro } from '../comun/registro';
import type { Reloj } from '../comun/reloj';
import { html } from '../comun/vistas/Documento';
import { montarApoyos } from './apoyos';
import { montarCreacion } from './creacion';
import { contextoDe, montarCuenta, RUTA_DE_CONTINUACION, type Entorno } from './cuenta';
import {
  apoyaLaPropuesta,
  cantidadDeRetiros,
  datosDePropuesta,
  propuestasConConteos,
  propuestasRetiradas,
  vinculosDePropuesta,
} from './datos/propuestas';
import {
  cantidadDeVinculos,
  coincidenciasDeTexto,
  propuestasApoyadas,
  propuestasQueMencionan,
  retiradasQueCoinciden,
} from './datos/busqueda';
import type { Credenciales } from './dominio/credencial';
import { armarAviso, armarDetalle } from './dominio/detalle';
import type { MinimosDeLaFrase } from './dominio/frase';
import type { Revisor } from './dominio/revisor';
import { leerIdentificador } from './dominio/identificadores';
import {
  direccionDelListado,
  filtrarYOrdenar,
  leerCriterios,
  leerOrdenDeBusqueda,
  numeroBuscado,
  paginar,
} from './dominio/busqueda';
import { clasificarFilas, leerPagina } from './dominio/listado';
import { armarVistaDeRetiros, type VistaDeRetiros } from './dominio/retiros';
import { PARAMETROS_DEL_RANKING, PROPUESTAS_POR_PAGINA } from './dominio/parametros';
import { inicioDeVentanaDeTendencia } from './dominio/ranking';
import type { Sesiones } from './dominio/sesiones';
import type { TablasAplicacion } from './esquema';
import type { EventoAplicacion } from './registro';
import { ErrorInterno, NoEncontrada } from './vistas/Estados';
import { PaginaAvisoDeRetiro, PaginaDetalle, type EstadoDelApoyo } from './vistas/Detalle';
import { PaginaRetiros } from './vistas/Retiros';
import { PaginaListado, type PropuestaDelNumero, type ResultadosDelListado } from './vistas/Listado';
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
  /** Revisor de lenguaje de las propuestas (P-0011). */
  revisor: Revisor;
  /** Propuestas por identidad cada 365 días (P-0017); 0 es sin límite. */
  cupoAnual: number;
  /** Zona horaria del despliegue: define el día del cupo (P-0030). */
  zonaHoraria: string;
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
  // Dar y retirar apoyos (F-AP-07).
  montarApoyos(app, dep);
  // Crear propuestas (F-AP-08). Va antes del detalle: `/propuestas/nueva` no es un número.
  montarCreacion(app, dep);

  // Listado (F-AP-04), con la búsqueda y los filtros (F-AP-05) en la misma dirección.
  app.get('/', async (c) => {
    const contexto = contextoDe(c, dep);
    const sesion = c.get('sesion');
    const { criterios, errores, textos } = leerCriterios((campo) => c.req.query(campo));
    const orden = leerOrdenDeBusqueda(c.req.query('orden'), criterios);
    const pagina = leerPagina(c.req.query('pagina'));
    // Sin errores, la dirección se lleva a su forma canónica: sin los campos vacíos que deja
    // el formulario, para que el historial y los enlaces muestren solo lo que se buscó.
    // El orden de los campos no importa.
    const canonica = direccionDelListado(criterios, orden, pagina);
    const ordenados = (consulta: string) => [...new URLSearchParams(consulta)].map(([k, v]) => `${k}=${v}`).sort().join('&');
    const recibida = new URL(c.req.url).search;
    if (Object.keys(errores).length === 0 && ordenados(recibida) !== ordenados(canonica.replace(/^\/\??/, ''))) {
      return c.redirect(canonica, 302);
    }
    // La bienvenida con el pseudónimo se muestra una sola vez (P-0028).
    const bienvenida = sesion?.tipo === 'ciudadano' && sesion.bienvenidaPendiente ? sesion.pseudonimo : undefined;
    if (sesion?.tipo === 'ciudadano') sesion.bienvenidaPendiente = false;
    const ahora = dep.reloj.ahora();
    let resultados: ResultadosDelListado | null;
    let retiradas: number | null;
    let numero: PropuestaDelNumero | null = null;
    try {
      const buscado = numeroBuscado(criterios);
      const [cantidad, delNumero] = await Promise.all([
        cantidadDeRetiros(dep.base),
        buscado === null ? undefined : datosDePropuesta(dep.base, buscado),
      ]);
      retiradas = cantidad;
      if (buscado !== null && delNumero) numero = { id: buscado, titulo: delNumero.titulo, retirada: delNumero.retirada };
      if (criterios.retiradas) {
        // Los avisos de retiro (P-0033): solo el texto y las fechas, que acá son las del retiro.
        const avisos = (await retiradasQueCoinciden(dep.base, criterios.texto)).filter((f) => {
          const dia = diaEn(dep.zonaHoraria, f.fechaRetiro);
          return (criterios.fechas.desde === null || dia >= criterios.fechas.desde) && (criterios.fechas.hasta === null || dia <= criterios.fechas.hasta);
        });
        resultados = { tipo: 'retiradas', vista: armarVistaDeRetiros(avisos, pagina, PROPUESTAS_POR_PAGINA) };
      } else {
        const filas = clasificarFilas(
          await propuestasConConteos(dep.base, inicioDeVentanaDeTendencia(ahora, PARAMETROS_DEL_RANKING)),
          ahora,
          PARAMETROS_DEL_RANKING,
        );
        const conSesion = sesion?.tipo === 'ciudadano' ? sesion : undefined;
        const [coincidencias, mencionan, vinculos, apoyadas] = await Promise.all([
          criterios.texto !== '' ? coincidenciasDeTexto(dep.base, criterios.texto) : undefined,
          criterios.menciona.length ? propuestasQueMencionan(dep.base, criterios.menciona) : undefined,
          criterios.vinculos.desde !== null || criterios.vinculos.hasta !== null ? cantidadDeVinculos(dep.base) : undefined,
          // Solo con sesión: las apoyadas se reconocen con la clave de apoyos de la sesión (P-0029).
          conSesion && criterios.misApoyos !== 'todas'
            ? propuestasApoyadas(dep.base, conSesion.claves.claveDeApoyos, filas.map((f) => f.id))
            : undefined,
        ]);
        const elegidas = filtrarYOrdenar(filas, criterios, { coincidencias, mencionan, vinculos, apoyadas }, orden, dep.zonaHoraria);
        resultados = { tipo: 'propuestas', listado: paginar(elegidas, pagina, PROPUESTAS_POR_PAGINA) };
      }
    } catch (error) {
      dep.registro.registrar('error_interno', describirError(error));
      resultados = null;
      retiradas = null;
    }
    return c.html(
      html(
        <PaginaListado
          contexto={contexto}
          orden={orden}
          busqueda={{ criterios, errores, textos, numero }}
          resultados={resultados}
          retiradas={retiradas}
          bienvenida={bienvenida}
        />,
      ),
      resultados ? 200 : 503,
    );
  });

  // Vista de retiros (P-0033): los avisos de retiro, a los que lleva el total del listado.
  app.get('/retiros', async (c) => {
    let vista: VistaDeRetiros | null;
    try {
      vista = armarVistaDeRetiros(await propuestasRetiradas(dep.base), leerPagina(c.req.query('pagina')), PROPUESTAS_POR_PAGINA);
    } catch (error) {
      dep.registro.registrar('error_interno', describirError(error));
      vista = null;
    }
    return c.html(html(<PaginaRetiros contexto={contextoDe(c, dep)} vista={vista} />), vista ? 200 : 503);
  });

  // Detalle de una propuesta (F-AP-06). El número se acepta como lo escriba la persona
  // (minúsculas, O por 0, I o L por 1) y se redirige a su forma canónica.
  app.get('/propuestas/:id', async (c) => {
    const pedido = c.req.param('id');
    const id = leerIdentificador(pedido);
    if (id === null) return c.notFound();
    if (id !== pedido) return c.redirect(`/propuestas/${id}`, 301);
    const ahora = dep.reloj.ahora();
    const datos = await datosDePropuesta(dep.base, id);
    if (datos === undefined) return c.notFound();
    const [filas, retiradas, vinculos] = await Promise.all([
      propuestasConConteos(dep.base, inicioDeVentanaDeTendencia(ahora, PARAMETROS_DEL_RANKING)),
      propuestasRetiradas(dep.base),
      vinculosDePropuesta(dep.base, id),
    ]);
    // Un aviso de retiro no es una propuesta: sin datos de participación ni acciones (P-0033).
    if (datos.retirada) {
      const aviso = armarAviso(
        { id, titulo: datos.titulo, cuerpo: datos.cuerpo, fechaRetiro: datos.fecha },
        filas,
        retiradas,
        ahora,
        PARAMETROS_DEL_RANKING,
        vinculos.laMencionan,
      );
      return c.html(html(<PaginaAvisoDeRetiro contexto={contextoDe(c, dep)} aviso={aviso} />));
    }
    const detalle = armarDetalle(filas, retiradas, ahora, PARAMETROS_DEL_RANKING, id, datos.cuerpo, vinculos);
    if (detalle === null) return c.notFound();
    // Con sesión, si el ciudadano la apoya: lo sabe solo con la clave de apoyos de la sesión (P-0029).
    const sesion = c.get('sesion');
    let apoyo: EstadoDelApoyo | undefined;
    if (sesion?.tipo === 'ciudadano') {
      const aviso = c.get('avisoDeApoyo');
      apoyo = {
        apoya: await apoyaLaPropuesta(dep.base, sesion.claves.claveDeApoyos, id),
        aviso: aviso?.propuestaId === id ? aviso.resultado : undefined,
      };
    }
    const publicada = c.get('avisoDePublicacion') === id;
    return c.html(
      html(<PaginaDetalle contexto={contextoDe(c, dep)} detalle={detalle} apoyo={apoyo} publicada={publicada} />),
    );
  });

  app.get('/terminos', (c) => c.html(html(<PaginaTerminos contexto={contextoDe(c, dep)} />)));

  app.notFound((c) => c.html(html(<NoEncontrada contexto={contextoDe(c, dep)} />), 404));
  app.onError((error, c) => {
    dep.registro.registrar('error_interno', describirError(error));
    return c.html(html(<ErrorInterno contexto={contextoDe(c, dep)} />), 500);
  });

  return app;
}
