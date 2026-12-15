// Lectura y validación de los pedidos del protocolo de emisión.
import type { Context } from 'hono';

/** El pedido no tiene la forma que exige la operación. */
export class PedidoInvalido extends Error {
  constructor() {
    super('Pedido inválido');
    this.name = 'PedidoInvalido';
  }
}

/** El pedido contradice el estado del flujo de emisión: no es un caso que el otro componente produzca. */
export class FlujoInconsistente extends Error {
  constructor() {
    super('El pedido no corresponde al estado del flujo de emisión');
    this.name = 'FlujoInconsistente';
  }
}

const ID_DE_FLUJO = /^[0-9a-f]{32}$/;
const ANON_ID = /^[0-9a-f]{64}$/;
const LARGO_MAXIMO_DEL_PSEUDONIMO = 64;

export async function leerPedido(c: Context): Promise<Record<string, unknown>> {
  let cuerpo: unknown;
  try {
    cuerpo = await c.req.json();
  } catch {
    throw new PedidoInvalido();
  }
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) throw new PedidoInvalido();
  return cuerpo as Record<string, unknown>;
}

export function idDeFlujo(pedido: Record<string, unknown>): string {
  const valor = pedido.id_flujo;
  if (typeof valor !== 'string' || !ID_DE_FLUJO.test(valor)) throw new PedidoInvalido();
  return valor;
}

export function anonId(pedido: Record<string, unknown>): string {
  const valor = pedido.anon_id;
  if (typeof valor !== 'string' || !ANON_ID.test(valor)) throw new PedidoInvalido();
  return valor;
}

export function pseudonimo(pedido: Record<string, unknown>): string {
  const valor = pedido.pseudonimo;
  if (typeof valor !== 'string' || valor.trim() === '' || valor.length > LARGO_MAXIMO_DEL_PSEUDONIMO) {
    throw new PedidoInvalido();
  }
  return valor.trim();
}
