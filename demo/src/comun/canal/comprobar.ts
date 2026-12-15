// Herramienta de operador (P-0024): comprueba el canal con el otro componente de punta a
// punta, sin invocar ninguna operación del protocolo. Sirve después de un despliegue o de
// renovar un certificado (DI-0006). Corre dentro del contenedor, con sus mismas variables.
import { crearClienteDelCanal, RechazoDelCanal } from './cliente';
import { leerConfiguracionDelCanal } from './configuracion';

const DIAS_DE_AVISO = 30;

function motivo(error: unknown): string {
  if (error instanceof RechazoDelCanal) {
    return error.estado === 403
      ? 'el otro componente no tiene este certificado en su lista de aceptados'
      : `el otro componente respondió ${error.estado}`;
  }
  const codigo = (error as { code?: unknown }).code;
  switch (codigo) {
    case 'ECONNREFUSED':
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
    case 'EHOSTUNREACH':
    case 'ETIMEDOUT':
      return `no se pudo conectar con la dirección interna (${codigo})`;
    case 'ECONNRESET':
    case 'EPIPE':
    case 'ERR_SSL_TLSV13_ALERT_CERTIFICATE_REQUIRED':
    case 'ERR_SSL_TLSV1_ALERT_UNKNOWN_CA':
      return 'el otro componente rechazó la conexión: revisar que tenga este certificado en su lista de aceptados';
    case 'ERR_TLS_CERT_ALTNAME_INVALID':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'SELF_SIGNED_CERT_IN_CHAIN':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
    case 'CERT_HAS_EXPIRED':
      return `el certificado que presentó el otro componente no es el esperado (${codigo})`;
    default:
      return typeof codigo === 'string' ? codigo : error instanceof Error ? error.message : 'error desconocido';
  }
}

export async function comprobarCanal(opciones: {
  otro: 'EMISOR' | 'APLICACION';
  puertoPorDefecto: number;
  nombreEsperado: string;
  descripcion: string;
}): Promise<void> {
  const canal = leerConfiguracionDelCanal(opciones.otro, opciones.puertoPorDefecto);
  const cliente = crearClienteDelCanal({
    material: canal.material,
    url: canal.urlDelOtro,
    nombreEsperado: opciones.nombreEsperado,
  });
  const diasRestantes = Math.floor((canal.material.vence.getTime() - Date.now()) / 86_400_000);
  const vencimiento = canal.material.vence.toISOString().slice(0, 10);
  console.log(
    diasRestantes < 0
      ? `El certificado propio venció el ${vencimiento}.`
      : `El certificado propio vence el ${vencimiento}` +
          (diasRestantes <= DIAS_DE_AVISO ? `: quedan ${diasRestantes} días.` : '.'),
  );
  try {
    await cliente.comprobar();
    console.log(`Canal con ${opciones.descripcion}: correcto.`);
  } catch (error) {
    console.log(`Canal con ${opciones.descripcion}: falló. Motivo: ${motivo(error)}.`);
    process.exitCode = 1;
  } finally {
    cliente.cerrar();
  }
}
