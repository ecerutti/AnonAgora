// Clave y certificados con los que un componente se identifica en el canal del protocolo de
// emisión y reconoce al otro (P-0026, DI-0006). Llegan por variables de entorno, en PEM
// codificado en base64. Los mensajes de error nunca incluyen el contenido de un valor.
import { createPrivateKey, X509Certificate } from 'node:crypto';

/** Nombres que llevan los certificados. No se resuelven en ninguna red: solo se verifican. */
export const NOMBRE_DEL_EMISOR = 'emisor.internal';
export const NOMBRE_DE_LA_APLICACION = 'aplicacion.internal';

/** Como mucho, el certificado vigente del otro componente y el de una renovación en curso. */
const MAXIMO_DE_ACEPTADOS = 2;

export interface ValoresDelCanal {
  /** `CANAL_CLAVE_PRIVADA`: la clave privada propia. */
  clavePrivada: string;
  /** `CANAL_CERTIFICADO`: el certificado propio. */
  certificado: string;
  /** `CANAL_CERTIFICADOS_<OTRO>`: los certificados que se aceptan del otro componente. */
  aceptados: string;
  /** Nombre de la variable de los aceptados, para los mensajes de error. */
  variableDeAceptados: string;
}

export interface MaterialDelCanal {
  clavePrivada: string;
  certificado: string;
  /** Certificados aceptados del otro componente, en PEM: los únicos anclajes de confianza. */
  aceptados: string[];
  /** Los mismos certificados, en DER, para comparar el que se presenta byte a byte. */
  aceptadosDer: Buffer[];
  /** Vencimiento del certificado propio. */
  vence: Date;
}

const BLOQUE_DE_CERTIFICADO = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g;

function decodificar(variable: string, valor: string): string {
  const compacto = valor.replace(/\s+/g, '');
  if (compacto === '' || !/^[A-Za-z0-9+/]+={0,2}$/.test(compacto)) {
    throw new Error(`${variable} debe contener un PEM codificado en base64`);
  }
  const texto = Buffer.from(compacto, 'base64').toString('utf8');
  if (!texto.includes('-----BEGIN ')) {
    throw new Error(`${variable} debe contener un PEM codificado en base64`);
  }
  return texto;
}

function leerCertificado(variable: string, pem: string): X509Certificate {
  try {
    return new X509Certificate(pem);
  } catch {
    throw new Error(`${variable} no contiene un certificado válido`);
  }
}

export function leerMaterialDelCanal(valores: ValoresDelCanal): MaterialDelCanal {
  const pemDeLaClave = decodificar('CANAL_CLAVE_PRIVADA', valores.clavePrivada);
  const pemDelCertificado = decodificar('CANAL_CERTIFICADO', valores.certificado);
  const pemDeLosAceptados = decodificar(valores.variableDeAceptados, valores.aceptados);

  const bloquesPropios = pemDelCertificado.match(BLOQUE_DE_CERTIFICADO) ?? [];
  if (bloquesPropios.length !== 1) {
    throw new Error('CANAL_CERTIFICADO debe contener exactamente un certificado');
  }
  const propio = leerCertificado('CANAL_CERTIFICADO', bloquesPropios[0]!);

  let clave;
  try {
    clave = createPrivateKey(pemDeLaClave);
  } catch {
    throw new Error('CANAL_CLAVE_PRIVADA no contiene una clave privada válida');
  }
  if (!propio.checkPrivateKey(clave)) {
    throw new Error('CANAL_CLAVE_PRIVADA no corresponde a CANAL_CERTIFICADO');
  }

  const bloques = pemDeLosAceptados.match(BLOQUE_DE_CERTIFICADO) ?? [];
  if (bloques.length === 0 || bloques.length > MAXIMO_DE_ACEPTADOS) {
    throw new Error(
      `${valores.variableDeAceptados} debe contener uno o dos certificados del otro componente`,
    );
  }
  const aceptados = bloques.map((bloque) => leerCertificado(valores.variableDeAceptados, bloque));

  return {
    clavePrivada: pemDeLaClave,
    certificado: bloquesPropios[0]!,
    aceptados: bloques,
    aceptadosDer: aceptados.map((certificado) => certificado.raw),
    vence: propio.validToDate,
  };
}

/** El certificado presentado es exactamente uno de los aceptados (DI-0006, Decisión 2). */
export function esAceptado(material: MaterialDelCanal, presentadoDer: Buffer | undefined): boolean {
  if (!presentadoDer || presentadoDer.length === 0) return false;
  return material.aceptadosDer.some((aceptado) => aceptado.equals(presentadoDer));
}
