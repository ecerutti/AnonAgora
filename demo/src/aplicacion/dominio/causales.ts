// Catálogo de causales de retiro por defecto (P-0023), con los textos de
// `textos_para_el_ciudadano.md`.

export interface Causal {
  id: string;
  /** Texto corto: completa el título "Propuesta removida por <causal>". */
  corto: string;
  /** Texto largo: es el cuerpo del aviso que reemplaza a la propuesta. */
  largo: string;
}

export const CATALOGO_DE_CAUSALES: readonly Causal[] = [
  {
    id: 'orden_judicial',
    corto: 'orden judicial',
    largo:
      'Esta propuesta fue retirada para cumplir una orden judicial recibida por quien administra la plataforma. Su contenido, sus apoyos y los vínculos que declaraba fueron eliminados y no se conservan en el sistema. El retiro no es una evaluación de las ideas que planteaba. Las propuestas que la mencionaban siguen publicadas. La fecha que se muestra es la del retiro.',
  },
  {
    id: 'contenido_manifiestamente_ilegal',
    corto: 'contenido manifiestamente ilegal',
    largo:
      'Esta propuesta fue retirada por quien administra la plataforma porque su contenido era manifiestamente ilegal según la ley aplicable; por ejemplo, amenazas contra personas concretas, datos personales de terceros o infracciones a derechos de autor. Su contenido, sus apoyos y los vínculos que declaraba fueron eliminados y no se conservan en el sistema. El retiro no es una evaluación de las ideas que planteaba. Las propuestas que la mencionaban siguen publicadas. La fecha que se muestra es la del retiro.',
  },
];

export function buscarCausal(id: string): Causal | undefined {
  return CATALOGO_DE_CAUSALES.find((c) => c.id === id);
}

export function tituloDeRetiro(causal: Causal): string {
  return `Propuesta removida por ${causal.corto}`;
}
