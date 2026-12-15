import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MS_POR_HORA, RelojManual } from '../../comun/reloj';
import { Sesiones, type SesionDeCiudadano } from './sesiones';

const INICIO = new Date('2026-12-10T15:00:00Z');
const mas = (minutos: number) => new Date(INICIO.getTime() + minutos * 60_000);

function deCiudadano(): SesionDeCiudadano {
  return {
    tipo: 'ciudadano',
    pseudonimo: 'Lobo Azul 714',
    anonId: randomBytes(32),
    claves: { claveDeApoyos: randomBytes(32), claveDeCupo: randomBytes(32) },
    tutorialCompletado: true,
    tcVersionAceptada: '2026-12-01',
    bienvenidaPendiente: true,
  };
}

describe('sesiones en memoria (P-0005, P-0027)', () => {
  it('el identificador tiene 256 bits al azar y no se repite', () => {
    const sesiones = new Sesiones(new RelojManual(INICIO), MS_POR_HORA);
    const [uno, otro] = [sesiones.abrir(deCiudadano()), sesiones.abrir(deCiudadano())];
    expect(uno).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(uno).not.toBe(otro);
    expect(sesiones.cantidad).toBe(2);
  });

  it('vence a la hora de inactividad, y cada uso renueva el plazo', () => {
    const reloj = new RelojManual(INICIO);
    const sesiones = new Sesiones(reloj, MS_POR_HORA);
    const identificador = sesiones.abrir(deCiudadano());
    reloj.fijar(mas(59));
    expect(sesiones.usar(identificador)?.tipo).toBe('ciudadano');
    reloj.fijar(mas(118));
    expect(sesiones.usar(identificador)).toBeDefined();
    reloj.fijar(mas(178));
    expect(sesiones.usar(identificador)).toBeUndefined();
    expect(sesiones.cantidad).toBe(0);
  });

  it('consultar cuánto le queda no la renueva', () => {
    const reloj = new RelojManual(INICIO);
    const sesiones = new Sesiones(reloj, MS_POR_HORA);
    const identificador = sesiones.abrir(deCiudadano());
    reloj.fijar(mas(45));
    expect(sesiones.restante(identificador)).toBe(15 * 60_000);
    reloj.fijar(mas(60));
    expect(sesiones.restante(identificador)).toBeUndefined();
    expect(sesiones.usar(identificador)).toBeUndefined();
  });

  it('al cerrarse o vencer se elimina por completo, con sus claves', () => {
    const reloj = new RelojManual(INICIO);
    const sesiones = new Sesiones(reloj, MS_POR_HORA);
    const [cerrada, vencida] = [deCiudadano(), deCiudadano()];
    const identificador = sesiones.abrir(cerrada);
    sesiones.abrir(vencida);
    sesiones.cerrar(identificador);
    expect(sesiones.usar(identificador)).toBeUndefined();
    expect(cerrada.claves.claveDeApoyos.equals(Buffer.alloc(32))).toBe(true);
    expect(cerrada.claves.claveDeCupo.equals(Buffer.alloc(32))).toBe(true);

    reloj.fijar(mas(60));
    sesiones.purgar();
    expect(sesiones.cantidad).toBe(0);
    expect(vencida.claves.claveDeApoyos.equals(Buffer.alloc(32))).toBe(true);
  });

  it('un identificador desconocido o vacío no abre nada', () => {
    const sesiones = new Sesiones(new RelojManual(INICIO), MS_POR_HORA);
    sesiones.abrir({ tipo: 'registro', pendiente: { idFlujo: 'a'.repeat(32), pseudonimo: 'Lobo Azul 714', anonId: randomBytes(32) } });
    for (const identificador of [undefined, '', 'x', randomBytes(32).toString('base64url')]) {
      expect(sesiones.usar(identificador)).toBeUndefined();
      expect(sesiones.restante(identificador)).toBeUndefined();
      sesiones.cerrar(identificador);
    }
    expect(sesiones.cantidad).toBe(1);
  });
});
