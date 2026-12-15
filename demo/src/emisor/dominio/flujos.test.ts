// Pruebas de los flujos de emisión (F-CI-01) y de la regla de un solo flujo en curso por
// ciudadano (P-0032). La aplicación destino se reemplaza por una versión en memoria.
import { describe, expect, it } from 'vitest';
import { CanalNoDisponible } from '../../comun/canal/cliente';
import { RelojManual } from '../../comun/reloj';
import { AplicacionDePrueba } from './aplicacion_de_prueba';
import { FlujosDeEmision, type EstadoDelFlujo, type MotivoDeRechazo } from './flujos';
import { EmisionesPendientes } from './pendientes';

const INICIO = new Date('2026-12-10T15:00:00Z');
const MINUTO = 60_000;
const ANA = '99123456780';
const BETO = '99876543210';

function armar(opciones: { emitidas?: Record<string, string> } = {}) {
  const reloj = new RelojManual(INICIO);
  const aplicacion = new AplicacionDePrueba();
  const pendientes = new EmisionesPendientes(reloj, 60 * MINUTO);
  const rechazos: MotivoDeRechazo[] = [];
  /** Emisiones confirmadas, por `anon_seed` en hexadecimal: lo que vería el cool-down. */
  const confirmadas = new Map<string, string>();
  const flujos = new FlujosDeEmision({
    reloj,
    saltDelSistema: Buffer.alloc(32, 7),
    coolDownMeses: 6,
    zonaHoraria: 'America/Argentina/Buenos_Aires',
    umbralSufijoDeLetra: 10,
    inactividadMs: 10 * MINUTO,
    emisiones: { fechaDeEmision: async (anonSeed) => confirmadas.get(anonSeed.toString('hex')) },
    pendientes,
    aplicacion,
    alRechazar: (motivo) => rechazos.push(motivo),
  });
  /** Lo que hace el emisor al recibir Confirmar: el cool-down queda consumido. */
  const confirmar = (idFlujo: string) => {
    const anonSeed = pendientes.confirmar(idFlujo);
    if (Buffer.isBuffer(anonSeed)) confirmadas.set(anonSeed.toString('hex'), '2026-12-10');
    return anonSeed;
  };
  const mas = (minutos: number) => reloj.fijar(new Date(reloj.ahora().getTime() + minutos * MINUTO));
  return { flujos, aplicacion, pendientes, rechazos, confirmadas, confirmar, mas };
}

const pseudonimoDe = (estado: EstadoDelFlujo | undefined) => {
  if (estado?.etapa !== 'identidad' && estado?.etapa !== 'entregado') throw new Error(`etapa inesperada: ${estado?.etapa}`);
  return estado.pseudonimo;
};

describe('flujo de emisión (F-CI-01)', () => {
  it('recorre la verificación, la identidad y la entrega', async () => {
    const { flujos, aplicacion, pendientes } = armar();
    const sesion = flujos.abrir();
    expect(sesion).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(flujos.estado(sesion)).toEqual({ etapa: 'verificacion' });

    const identidad = await flujos.verificar(sesion, ANA);
    const pseudonimo = pseudonimoDe(identidad);
    expect(pseudonimo).toMatch(/^\p{L}+ \p{L}+ \d{1,3}$/u);
    expect([...aplicacion.reservas.values()]).toEqual([pseudonimo]);

    const entregado = await flujos.aceptar(sesion);
    expect(entregado).toEqual({ etapa: 'entregado', pseudonimo, ticket: 'ticket-1' });
    expect(aplicacion.entregas).toHaveLength(1);
    expect(aplicacion.entregas[0]!.anonId).toMatch(/^[0-9a-f]{64}$/);
    expect(pendientes.estaPendiente(aplicacion.entregas[0]!.idFlujo)).toBe(true);
    // Recargar la pantalla de continuación no entrega de nuevo.
    expect(await flujos.aceptar(sesion)).toEqual(entregado);
    expect(aplicacion.entregas).toHaveLength(1);
  });

  it('generar otra libera la reserva anterior y toma una nueva', async () => {
    const { flujos, aplicacion } = armar();
    const sesion = flujos.abrir();
    const primero = pseudonimoDe(await flujos.verificar(sesion, ANA));
    const segundo = pseudonimoDe(await flujos.generarOtro(sesion));
    expect(segundo).not.toBe(primero);
    expect([...aplicacion.reservas.values()]).toEqual([segundo]);
  });

  it('con el cool-down vigente rechaza e informa desde cuándo puede pedirse otra', async () => {
    const { flujos, aplicacion, confirmar, rechazos } = armar();
    const primera = flujos.abrir();
    await flujos.verificar(primera, ANA);
    await flujos.aceptar(primera);
    confirmar(aplicacion.entregas[0]!.idFlujo);

    const segunda = flujos.abrir();
    expect(await flujos.verificar(segunda, ANA)).toEqual({ etapa: 'rechazado', motivo: 'cool_down', finDelCoolDown: '2027-06-10' });
    expect(flujos.estado(segunda)).toEqual({ etapa: 'rechazado', motivo: 'cool_down', finDelCoolDown: '2027-06-10' });
    expect(rechazos).toEqual(['cool_down']);
    expect(aplicacion.reservas.size).toBe(0);
    // El flujo confirmado terminó: su pantalla de continuación ya no existe.
    expect(flujos.estado(primera)).toBeUndefined();
  });

  it('si la entrega choca con otra emisión, propone otro pseudónimo y avisa', async () => {
    const { flujos, aplicacion, pendientes } = armar();
    const sesion = flujos.abrir();
    const primero = pseudonimoDe(await flujos.verificar(sesion, ANA));
    aplicacion.colisionEnLaProximaEntrega = true;
    const estado = await flujos.aceptar(sesion);
    expect(estado).toMatchObject({ etapa: 'identidad', aviso: 'colision' });
    expect(pseudonimoDe(estado)).not.toBe(primero);
    expect(pendientes.cantidad).toBe(0);
    expect(await flujos.aceptar(sesion)).toMatchObject({ etapa: 'entregado' });
  });

  it('si la aplicación destino no responde, no se entrega nada y se puede reintentar', async () => {
    const { flujos, aplicacion, pendientes } = armar();
    const sesion = flujos.abrir();
    aplicacion.caida = true;
    await expect(flujos.verificar(sesion, ANA)).rejects.toBeInstanceOf(CanalNoDisponible);
    expect(flujos.estado(sesion)).toEqual({ etapa: 'verificacion' });
    aplicacion.caida = false;
    await flujos.verificar(sesion, ANA);
    aplicacion.caida = true;
    await expect(flujos.aceptar(sesion)).rejects.toBeInstanceOf(CanalNoDisponible);
    expect(pendientes.cantidad).toBe(0);
    aplicacion.caida = false;
    expect(await flujos.aceptar(sesion)).toMatchObject({ etapa: 'entregado' });
  });

  it('un flujo sin entregar vence por inactividad y libera su reserva', async () => {
    const { flujos, aplicacion, mas } = armar();
    const sesion = flujos.abrir();
    await flujos.verificar(sesion, ANA);
    mas(9);
    expect(flujos.estado(sesion)?.etapa).toBe('identidad');
    mas(10);
    await flujos.purgar();
    expect(flujos.estado(sesion)).toBeUndefined();
    expect(aplicacion.reservas.size).toBe(0);
    expect(flujos.cantidad).toBe(0);
    expect(await flujos.aceptar(sesion)).toBeUndefined();
  });

  it('una sesión desconocida no tiene flujo', async () => {
    const { flujos } = armar();
    for (const sesion of [undefined, '', 'x']) {
      expect(flujos.estado(sesion)).toBeUndefined();
      expect(await flujos.verificar(sesion, ANA)).toBeUndefined();
      expect(await flujos.aceptar(sesion)).toBeUndefined();
      expect(await flujos.generarOtro(sesion)).toBeUndefined();
    }
  });
});

describe('un solo flujo de emisión en curso por ciudadano (P-0032)', () => {
  it('un flujo nuevo reemplaza al anterior que todavía no fue entregado', async () => {
    const { flujos, aplicacion, rechazos } = armar();
    const [primera, segunda] = [flujos.abrir(), flujos.abrir()];
    const anterior = pseudonimoDe(await flujos.verificar(primera, ANA));
    const nuevo = pseudonimoDe(await flujos.verificar(segunda, ANA));

    // El anterior quedó sin efecto y su reserva se liberó.
    expect(flujos.estado(primera)).toEqual({ etapa: 'reemplazado' });
    expect([...aplicacion.reservas.values()]).toEqual([nuevo]);
    expect(nuevo).not.toBe(anterior);
    expect(await flujos.aceptar(primera)).toEqual({ etapa: 'reemplazado' });
    expect(await flujos.generarOtro(primera)).toEqual({ etapa: 'reemplazado' });
    expect(aplicacion.entregas).toEqual([]);

    expect(await flujos.aceptar(segunda)).toMatchObject({ etapa: 'entregado' });
    expect(aplicacion.entregas).toHaveLength(1);
    expect(rechazos).toEqual([]);
  });

  it('con un flujo ya entregado, el nuevo se rechaza hasta que aquel se confirme', async () => {
    const { flujos, aplicacion, confirmar, rechazos } = armar();
    const primera = flujos.abrir();
    await flujos.verificar(primera, ANA);
    await flujos.aceptar(primera);

    const segunda = flujos.abrir();
    expect(await flujos.verificar(segunda, ANA)).toEqual({ etapa: 'rechazado', motivo: 'registro_en_curso' });
    expect(rechazos).toEqual(['registro_en_curso']);
    expect(aplicacion.reservas.size).toBe(0);
    // El flujo entregado sigue en pie.
    expect(flujos.estado(primera)).toMatchObject({ etapa: 'entregado' });

    // Confirmado el primero, rige el cool-down: tampoco hay segunda identidad.
    confirmar(aplicacion.entregas[0]!.idFlujo);
    const tercera = flujos.abrir();
    expect(await flujos.verificar(tercera, ANA)).toMatchObject({ etapa: 'rechazado', motivo: 'cool_down' });
    expect(aplicacion.entregas).toHaveLength(1);
  });

  it('si el flujo entregado vence sin confirmarse, se puede empezar de nuevo', async () => {
    const { flujos, mas } = armar();
    const primera = flujos.abrir();
    await flujos.verificar(primera, ANA);
    await flujos.aceptar(primera);
    mas(59);
    const temprana = flujos.abrir();
    expect(await flujos.verificar(temprana, ANA)).toMatchObject({ motivo: 'registro_en_curso' });
    mas(1);
    const tardia = flujos.abrir();
    expect(await flujos.verificar(tardia, ANA)).toMatchObject({ etapa: 'identidad' });
  });

  it('dos pestañas que se verifican a la vez no llegan a dos entregas', async () => {
    const { flujos, aplicacion } = armar();
    for (let vuelta = 0; vuelta < 20; vuelta++) {
      const cuil = `99${String(vuelta).padStart(9, '0')}`;
      const sesiones = [flujos.abrir(), flujos.abrir(), flujos.abrir()];
      await Promise.all(sesiones.map((sesion) => flujos.verificar(sesion, cuil)));
      const antes = aplicacion.entregas.length;
      const estados = await Promise.all(sesiones.map((sesion) => flujos.aceptar(sesion)));
      expect(aplicacion.entregas.length - antes, `vuelta ${vuelta}`).toBe(1);
      expect(estados.filter((estado) => estado?.etapa === 'entregado')).toHaveLength(1);
      expect(estados.filter((estado) => estado?.etapa === 'reemplazado')).toHaveLength(2);
    }
  });

  it('una verificación que llega mientras la entrega está en marcha se rechaza', async () => {
    const { flujos, aplicacion } = armar();
    const primera = flujos.abrir();
    await flujos.verificar(primera, ANA);
    let abrir!: () => void;
    aplicacion.compuerta = new Promise((resolver) => (abrir = resolver));
    const entrega = flujos.aceptar(primera);
    // La entrega todavía no respondió: para P-0032 el flujo ya cuenta como entregado.
    const segunda = flujos.abrir();
    const verificacion = flujos.verificar(segunda, ANA);
    abrir();
    aplicacion.compuerta = undefined;
    expect(await verificacion).toEqual({ etapa: 'rechazado', motivo: 'registro_en_curso' });
    expect(await entrega).toMatchObject({ etapa: 'entregado' });
    expect(aplicacion.entregas).toHaveLength(1);
  });

  it('un flujo reemplazado mientras reservaba su pseudónimo no se queda con la reserva', async () => {
    const { flujos, aplicacion } = armar();
    const [primera, segunda] = [flujos.abrir(), flujos.abrir()];
    let abrir!: () => void;
    aplicacion.compuerta = new Promise((resolver) => (abrir = resolver));
    const lenta = flujos.verificar(primera, ANA);
    const nueva = flujos.verificar(segunda, ANA);
    abrir();
    aplicacion.compuerta = undefined;
    expect(await lenta).toEqual({ etapa: 'reemplazado' });
    const pseudonimo = pseudonimoDe(await nueva);
    expect([...aplicacion.reservas.values()]).toEqual([pseudonimo]);
  });

  it('si la entrega falla, el flujo vuelve a estar abierto y otro puede reemplazarlo', async () => {
    const { flujos, aplicacion } = armar();
    const primera = flujos.abrir();
    await flujos.verificar(primera, ANA);
    aplicacion.caida = true;
    await expect(flujos.aceptar(primera)).rejects.toBeInstanceOf(CanalNoDisponible);
    aplicacion.caida = false;
    const segunda = flujos.abrir();
    expect(await flujos.verificar(segunda, ANA)).toMatchObject({ etapa: 'identidad' });
    expect(flujos.estado(primera)).toEqual({ etapa: 'reemplazado' });
  });

  it('los flujos de personas distintas no se afectan', async () => {
    const { flujos, aplicacion } = armar();
    const [deAna, deBeto] = [flujos.abrir(), flujos.abrir()];
    await flujos.verificar(deAna, ANA);
    await flujos.verificar(deBeto, BETO);
    expect(await flujos.aceptar(deAna)).toMatchObject({ etapa: 'entregado' });
    expect(await flujos.aceptar(deBeto)).toMatchObject({ etapa: 'entregado' });
    expect(new Set(aplicacion.entregas.map((entrega) => entrega.anonId)).size).toBe(2);
  });
});
