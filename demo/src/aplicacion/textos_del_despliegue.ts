// Valores de los parámetros de los textos en la demo (`textos_de_la_demo.md`), que usan los
// valores de producción de la plataforma (DP-0002).
import { CATALOGO_DE_CAUSALES } from './dominio/causales';
import { CUPO_ANUAL } from './dominio/parametros';

export const TEXTOS_DEL_DESPLIEGUE = {
  verificadores: 'ARCA o ANSES, a través de AUTENTICAR (en la demo, simulados)',
  cupoAnual: CUPO_ANUAL,
  cooldown: '6 meses',
  expiracionSesion: '1 hora',
  proveedorRevisor: 'OpenAI',
  retencionProveedorRevisor: '30 días',
  retencionLogs: '7 días',
  retencionBackups: '30 días',
  catalogoDeCausales: CATALOGO_DE_CAUSALES.map((c) => c.corto),
  tcVersion: 1,
  /** La fecha de la primera publicación de la demo. */
  tcVigencia: '2026-12-09',
} as const;
