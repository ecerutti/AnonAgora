// Flujos de emisión (F-CI-01): el recorrido de un ciudadano por el emisor, desde que inicia
// el registro hasta que su identidad se entrega a la aplicación destino. Todo este estado vive
// solo en memoria (P-0026, P-0032): un reinicio del emisor lo pierde.
//
// El emisor admite un solo flujo en curso por ciudadano (P-0032). Un flujo nuevo reemplaza al
// anterior mientras este no haya sido entregado; después de la entrega, el nuevo se rechaza
// hasta que el anterior se confirme o venza.
import { randomBytes } from 'node:crypto';
import type { ClienteDelCanal } from '../../comun/canal/cliente';
import {
  OPERACIONES,
  type PedidoDeEntrega,
  type PedidoDeLiberacion,
  type PedidoDeReserva,
  type RespuestaDeEntrega,
  type RespuestaDeReserva,
} from '../../comun/canal/protocolo';
import type { Reloj } from '../../comun/reloj';
import { coolDownVigente, finDelCoolDown } from './cool_down';
import { diaEn } from '../../comun/dias';
import type { RegistroDeEmisiones } from './emisiones';
import { derivarAnonId, derivarAnonSeed, nuevoIdDeFlujo } from './identificadores';
import type { EmisionesPendientes } from './pendientes';
import { buscarPseudonimoLibre, type Azar } from './pseudonimos';

export type MotivoDeRechazo = 'cool_down' | 'registro_en_curso';

/** Lo que las pantallas necesitan saber de un flujo. */
export type EstadoDelFlujo =
  | { etapa: 'verificacion' }
  | { etapa: 'identidad'; pseudonimo: string; aviso?: 'colision' }
  | { etapa: 'entregado'; pseudonimo: string; ticket: string }
  | { etapa: 'rechazado'; motivo: 'cool_down'; finDelCoolDown: string }
  | { etapa: 'rechazado'; motivo: 'registro_en_curso' }
  | { etapa: 'reemplazado' };

interface Flujo {
  idFlujo: string;
  /** `entregando`: la operación Entregar está en marcha; para P-0032 ya cuenta como entregado. */
  etapa: 'verificacion' | 'identidad' | 'entregando' | 'entregado' | 'rechazado' | 'reemplazado';
  /** Hay una operación del flujo en marcha: un segundo envío del mismo formulario no hace nada. */
  ocupado: boolean;
  anonSeed?: Buffer;
  pseudonimo?: string;
  ticket?: string;
  aviso?: 'colision';
  motivo?: MotivoDeRechazo;
  finDelCoolDown?: string;
  ultimaActividad: number;
}

export interface DependenciasDeLosFlujos {
  reloj: Reloj;
  saltDelSistema: Buffer;
  coolDownMeses: number;
  zonaHoraria: string;
  umbralSufijoDeLetra: number;
  /** Inactividad tras la cual vence un flujo que todavía no fue entregado. */
  inactividadMs: number;
  emisiones: Pick<RegistroDeEmisiones, 'fechaDeEmision'>;
  pendientes: EmisionesPendientes;
  /** Canal con la aplicación destino (DI-0006). */
  aplicacion: Pick<ClienteDelCanal, 'invocar'>;
  /** Se llama cuando una emisión se rechaza, sin ningún dato del ciudadano (P-0020). */
  alRechazar?: (motivo: MotivoDeRechazo) => void;
  azar?: Azar;
}

export class FlujosDeEmision {
  readonly #dep: DependenciasDeLosFlujos;
  /** Flujos por el identificador que lleva la cookie del navegador. */
  readonly #porSesion = new Map<string, Flujo>();
  /** El flujo en curso de cada ciudadano, por su `anon_seed` (P-0032). */
  readonly #enCurso = new Map<string, Flujo>();

  constructor(dependencias: DependenciasDeLosFlujos) {
    this.#dep = dependencias;
  }

  get cantidad(): number {
    return this.#porSesion.size;
  }

  /** Inicia un flujo y devuelve el identificador de sesión para la cookie. */
  abrir(): string {
    const sesion = randomBytes(32).toString('base64url');
    this.#porSesion.set(sesion, {
      idFlujo: nuevoIdDeFlujo(),
      etapa: 'verificacion',
      ocupado: false,
      ultimaActividad: this.#dep.reloj.ahora().getTime(),
    });
    return sesion;
  }

  /** El estado del flujo, o `undefined` si no existe o venció. Cuenta como actividad. */
  estado(sesion: string | undefined): EstadoDelFlujo | undefined {
    const flujo = this.#vigente(sesion);
    return flujo && this.#estadoDe(flujo);
  }

  /** Abandona el flujo: libera lo que tenía tomado. */
  async abandonar(sesion: string | undefined): Promise<void> {
    const flujo = sesion === undefined ? undefined : this.#porSesion.get(sesion);
    if (!flujo || sesion === undefined) return;
    // Un flujo entregado no se abandona: sigue en curso hasta que se confirme o venza (P-0032).
    if (flujo.etapa === 'entregando' || flujo.etapa === 'entregado') return;
    this.#porSesion.delete(sesion);
    await this.#descartar(flujo);
  }

  /**
   * El ciudadano fue verificado (F-CI-01, pasos 5 a 8): deriva el `anon_seed`, aplica P-0032 y
   * el cool-down, y reserva un pseudónimo. `cuil` son los once dígitos; no se conserva.
   */
  async verificar(sesion: string | undefined, cuil: string): Promise<EstadoDelFlujo | undefined> {
    const flujo = this.#vigente(sesion);
    if (!flujo) return undefined;
    if (flujo.etapa !== 'verificacion' || flujo.ocupado) return this.#estadoDe(flujo);

    const anonSeed = derivarAnonSeed(this.#dep.saltDelSistema, cuil);
    const clave = anonSeed.toString('hex');
    // Desde acá hasta registrar el flujo no hay ninguna espera: dos flujos del mismo ciudadano
    // no pueden pasar a la vez por esta comprobación.
    const anterior = this.#enCurso.get(clave);
    if (anterior && anterior !== flujo) {
      if (this.#fueEntregado(anterior)) return this.#rechazar(flujo, 'registro_en_curso');
      // Un flujo entregado que ya se confirmó o venció terminó: no hay nada que reemplazar.
      if (anterior.etapa === 'entregado') this.#soltar(anterior);
      else void this.#reemplazar(anterior);
    }
    flujo.anonSeed = anonSeed;
    this.#enCurso.set(clave, flujo);

    flujo.ocupado = true;
    try {
      // El registro de flujos en curso se consulta antes que el cool-down: así, una emisión
      // que se confirma en el medio queda a la vista en uno de los dos.
      const fecha = await this.#dep.emisiones.fechaDeEmision(anonSeed);
      if (flujo.etapa !== 'verificacion') return this.#estadoDe(flujo);
      const hoy = diaEn(this.#dep.zonaHoraria, this.#dep.reloj.ahora());
      if (fecha !== undefined && coolDownVigente(fecha, this.#dep.coolDownMeses, hoy)) {
        return this.#rechazar(flujo, 'cool_down', finDelCoolDown(fecha, this.#dep.coolDownMeses));
      }
      const pseudonimo = await this.#reservarPseudonimo(flujo);
      if (flujo.etapa !== 'verificacion') {
        await this.#liberar(flujo);
        return this.#estadoDe(flujo);
      }
      flujo.pseudonimo = pseudonimo;
      flujo.etapa = 'identidad';
      return this.#estadoDe(flujo);
    } catch (error) {
      // No se pudo consultar o reservar: el flujo vuelve a la verificación, sin ciudadano.
      if (flujo.etapa === 'verificacion') this.#soltar(flujo);
      throw error;
    } finally {
      flujo.ocupado = false;
    }
  }

  /** El ciudadano pide otro pseudónimo (P-0003, P-0025): libera la reserva y toma otra. */
  async generarOtro(sesion: string | undefined): Promise<EstadoDelFlujo | undefined> {
    const flujo = this.#vigente(sesion);
    if (!flujo) return undefined;
    if (flujo.etapa !== 'identidad' || flujo.ocupado) return this.#estadoDe(flujo);
    flujo.ocupado = true;
    try {
      await this.#liberar(flujo);
      const pseudonimo = await this.#reservarPseudonimo(flujo);
      if (flujo.etapa !== 'identidad') {
        await this.#liberar(flujo);
        return this.#estadoDe(flujo);
      }
      flujo.pseudonimo = pseudonimo;
      delete flujo.aviso;
      return this.#estadoDe(flujo);
    } finally {
      flujo.ocupado = false;
    }
  }

  /**
   * El ciudadano acepta el pseudónimo (F-CI-01, paso 9): el emisor genera el `anon_id`, entrega
   * la identidad a la aplicación destino y conserva solo `{anon_seed, id_flujo}` a la espera de
   * la confirmación (P-0026).
   */
  async aceptar(sesion: string | undefined): Promise<EstadoDelFlujo | undefined> {
    const flujo = this.#vigente(sesion);
    if (!flujo) return undefined;
    if (flujo.etapa !== 'identidad' || flujo.ocupado) return this.#estadoDe(flujo);
    // P-0032: un flujo reemplazado ya no está en la etapa `identidad`, así que este sigue
    // siendo el flujo en curso del ciudadano. Pasa a entregado en este mismo paso, sin esperas.
    flujo.etapa = 'entregando';
    flujo.ocupado = true;
    try {
      const pedido: PedidoDeEntrega = {
        id_flujo: flujo.idFlujo,
        pseudonimo: flujo.pseudonimo!,
        // El `anon_id` existe solo en este pedido: el emisor no lo conserva.
        anon_id: derivarAnonId(flujo.anonSeed!),
      };
      const respuesta = await this.#dep.aplicacion.invocar<RespuestaDeEntrega>(OPERACIONES.entregar, pedido);
      if (respuesta.resultado === 'entregado') {
        this.#dep.pendientes.agregar(flujo.idFlujo, flujo.anonSeed!);
        flujo.ticket = respuesta.ticket;
        flujo.etapa = 'entregado';
        return this.#estadoDe(flujo);
      }
      // Colisión: otra emisión tomó el pseudónimo cuando la reserva ya había vencido (P-0025).
      flujo.pseudonimo = await this.#reservarPseudonimo(flujo);
      flujo.aviso = 'colision';
      flujo.etapa = 'identidad';
      return this.#estadoDe(flujo);
    } catch (error) {
      flujo.etapa = 'identidad';
      throw error;
    } finally {
      flujo.ocupado = false;
    }
  }

  /** Descarta los flujos vencidos. */
  async purgar(): Promise<void> {
    const ahora = this.#dep.reloj.ahora().getTime();
    const vencidos: Flujo[] = [];
    for (const [sesion, flujo] of this.#porSesion) {
      if (flujo.etapa === 'entregando') continue;
      const vencio =
        flujo.etapa === 'entregado'
          ? !this.#dep.pendientes.estaPendiente(flujo.idFlujo)
          : ahora - flujo.ultimaActividad >= this.#dep.inactividadMs;
      if (!vencio) continue;
      this.#porSesion.delete(sesion);
      vencidos.push(flujo);
    }
    await Promise.all(vencidos.map((flujo) => (flujo.etapa === 'entregado' ? this.#soltar(flujo) : this.#descartar(flujo))));
  }

  #vigente(sesion: string | undefined): Flujo | undefined {
    if (!sesion) return undefined;
    const flujo = this.#porSesion.get(sesion);
    if (!flujo) return undefined;
    const ahora = this.#dep.reloj.ahora().getTime();
    if (flujo.etapa === 'entregado') {
      // Confirmado o vencido: el flujo terminó.
      if (!this.#dep.pendientes.estaPendiente(flujo.idFlujo)) {
        this.#porSesion.delete(sesion);
        this.#soltar(flujo);
        return undefined;
      }
    } else if (flujo.etapa !== 'entregando' && ahora - flujo.ultimaActividad >= this.#dep.inactividadMs) {
      this.#porSesion.delete(sesion);
      void this.#descartar(flujo);
      return undefined;
    }
    flujo.ultimaActividad = ahora;
    return flujo;
  }

  #estadoDe(flujo: Flujo): EstadoDelFlujo {
    switch (flujo.etapa) {
      case 'verificacion':
        return { etapa: 'verificacion' };
      case 'identidad':
      case 'entregando': {
        const estado: EstadoDelFlujo = { etapa: 'identidad', pseudonimo: flujo.pseudonimo! };
        if (flujo.aviso) estado.aviso = flujo.aviso;
        return estado;
      }
      case 'entregado':
        return { etapa: 'entregado', pseudonimo: flujo.pseudonimo!, ticket: flujo.ticket! };
      case 'rechazado':
        return flujo.motivo === 'cool_down'
          ? { etapa: 'rechazado', motivo: 'cool_down', finDelCoolDown: flujo.finDelCoolDown! }
          : { etapa: 'rechazado', motivo: 'registro_en_curso' };
      case 'reemplazado':
        return { etapa: 'reemplazado' };
    }
  }

  /** P-0032: el flujo ya fue entregado y todavía no se confirmó ni venció. */
  #fueEntregado(flujo: Flujo): boolean {
    return flujo.etapa === 'entregando' || (flujo.etapa === 'entregado' && this.#dep.pendientes.estaPendiente(flujo.idFlujo));
  }

  #rechazar(flujo: Flujo, motivo: MotivoDeRechazo, fin?: string): EstadoDelFlujo {
    this.#soltar(flujo);
    flujo.etapa = 'rechazado';
    flujo.motivo = motivo;
    if (fin !== undefined) flujo.finDelCoolDown = fin;
    this.#dep.alRechazar?.(motivo);
    return this.#estadoDe(flujo);
  }

  /** P-0032: el flujo queda sin efecto porque el mismo ciudadano inició otro. */
  async #reemplazar(flujo: Flujo): Promise<void> {
    const teniaReserva = flujo.pseudonimo !== undefined;
    this.#soltar(flujo);
    flujo.etapa = 'reemplazado';
    if (teniaReserva) await this.#liberar(flujo);
  }

  /** El flujo venció o se abandonó sin entregarse: libera su reserva. */
  async #descartar(flujo: Flujo): Promise<void> {
    const teniaReserva = flujo.pseudonimo !== undefined && flujo.etapa === 'identidad';
    this.#soltar(flujo);
    if (teniaReserva) await this.#liberar(flujo);
  }

  /** El flujo deja de ser el flujo en curso de su ciudadano, y olvida su `anon_seed`. */
  #soltar(flujo: Flujo): void {
    if (!flujo.anonSeed) return;
    const clave = flujo.anonSeed.toString('hex');
    if (this.#enCurso.get(clave) === flujo) this.#enCurso.delete(clave);
    flujo.anonSeed.fill(0);
    delete flujo.anonSeed;
  }

  #reservarPseudonimo(flujo: Flujo): Promise<string> {
    return buscarPseudonimoLibre({
      umbralDeSufijo: this.#dep.umbralSufijoDeLetra,
      ...(this.#dep.azar ? { azar: this.#dep.azar } : {}),
      reservar: async (pseudonimo) => {
        const pedido: PedidoDeReserva = { id_flujo: flujo.idFlujo, pseudonimo };
        return (await this.#dep.aplicacion.invocar<RespuestaDeReserva>(OPERACIONES.reservar, pedido)).resultado;
      },
    });
  }

  /** Libera la reserva del flujo. Si falla, la reserva vence sola (P-0025). */
  async #liberar(flujo: Flujo): Promise<void> {
    const pedido: PedidoDeLiberacion = { id_flujo: flujo.idFlujo };
    await this.#dep.aplicacion.invocar(OPERACIONES.liberar, pedido).catch(() => undefined);
  }
}
