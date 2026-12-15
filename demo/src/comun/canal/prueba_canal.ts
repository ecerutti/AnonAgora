// Ayuda para las pruebas que usan el canal del protocolo de emisión con conexiones TLS reales.
// Las claves y los certificados se generan en cada corrida con la misma herramienta que usa
// el operador (`herramientas/generar_certificado.sh`), que requiere openssl.
import type { ServerType } from '@hono/node-server';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerMaterialDelCanal, type MaterialDelCanal } from './material';
import { atenderElProtocolo, type AppDelCanal } from './servidor';

const HERRAMIENTA = fileURLToPath(new URL('../../herramientas/generar_certificado.sh', import.meta.url));
const enBase64 = (texto: string) => Buffer.from(texto, 'utf8').toString('base64');

export interface Identidad {
  clave: string;
  certificado: string;
}

/** Genera la clave y el certificado de un componente, como lo haría su operador. */
export function generarIdentidad(componente: 'emisor' | 'aplicacion'): Identidad {
  const directorio = mkdtempSync(join(tmpdir(), 'canal-'));
  execFileSync('sh', [HERRAMIENTA, componente, directorio], { stdio: 'pipe' });
  return {
    clave: readFileSync(join(directorio, `${componente}.clave.pem`), 'utf8'),
    certificado: readFileSync(join(directorio, `${componente}.certificado.pem`), 'utf8'),
  };
}

/** Los valores de las variables del canal para una identidad y los certificados que acepta. */
export function valoresDePrueba(propia: Identidad, aceptados: Identidad[]) {
  return {
    clavePrivada: enBase64(propia.clave),
    certificado: enBase64(propia.certificado),
    aceptados: enBase64(aceptados.map((a) => a.certificado).join('\n')),
    variableDeAceptados: 'CANAL_CERTIFICADOS_PRUEBA',
  };
}

export function materialDePrueba(propia: Identidad, aceptados: Identidad[]): MaterialDelCanal {
  return leerMaterialDelCanal(valoresDePrueba(propia, aceptados));
}

export interface PuertoDePrueba {
  servidor: ServerType;
  url: string;
  /** Conexiones que la capa TLS rechazó. */
  rechazos: () => number;
}

/** Atiende una aplicación del protocolo en un puerto libre de la máquina. */
export async function levantarPuerto(app: AppDelCanal, material: MaterialDelCanal): Promise<PuertoDePrueba> {
  let rechazos = 0;
  const { servidor, puerto } = await new Promise<{ servidor: ServerType; puerto: number }>((resolver) => {
    const servidor = atenderElProtocolo(
      { app, material, puerto: 0, alRechazarConexion: () => rechazos++ },
      (direccion: AddressInfo) => resolver({ servidor, puerto: direccion.port }),
    );
  });
  return { servidor, url: `https://127.0.0.1:${puerto}`, rechazos: () => rechazos };
}
