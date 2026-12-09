// Composición de los datos iniciales (DI-0003), transcripta de
// `demo/implementation/aplicaciones/participacion_ciudadana/datos_iniciales.md`.
// Los textos de cada propuesta están en `textos.ts`.

export interface PropuestaDeLaSemilla {
  ref: string;
  /** Identificador fijo en el formato de la demo (`identificador_propuestas.md`). */
  id: string;
  /** Antigüedad en días respecto del momento de la carga. */
  edadDias: number;
  /** Apoyos al momento de la carga. */
  apoyos: number;
  /** Cuántos de esos apoyos tienen hora dentro de la ventana de tendencia. */
  enVentana: number;
  /** Referencias de las propuestas que vincula. */
  vinculos: string[];
  /** El autor retiró su apoyo: no existe el apoyo automático (S33). */
  sinApoyoDelAutor?: boolean;
  /** Retiro aplicado por el seed con la operación real de P-0023 (S17). */
  retiro?: { edadDias: number; causal: string };
}

export const PROPUESTAS_DE_LA_SEMILLA: readonly PropuestaDeLaSemilla[] = [
  { ref: 'S01', id: 'DMWQ', edadDias: 320, apoyos: 380, enVentana: 2, vinculos: [] },
  { ref: 'S02', id: '3QWG', edadDias: 300, apoyos: 340, enVentana: 3, vinculos: [] },
  { ref: 'S03', id: 'B2HX', edadDias: 280, apoyos: 310, enVentana: 4, vinculos: [] },
  { ref: 'S04', id: 'N6FA', edadDias: 250, apoyos: 220, enVentana: 30, vinculos: [] },
  { ref: 'S05', id: '1SB1', edadDias: 230, apoyos: 190, enVentana: 1, vinculos: [] },
  { ref: 'S06', id: '9VCE', edadDias: 200, apoyos: 260, enVentana: 25, vinculos: [] },
  { ref: 'S07', id: 'FGA9', edadDias: 170, apoyos: 140, enVentana: 2, vinculos: ['S02'] },
  { ref: 'S08', id: '9GW8', edadDias: 150, apoyos: 95, enVentana: 1, vinculos: ['S02'] },
  { ref: 'S09', id: '61G1', edadDias: 140, apoyos: 120, enVentana: 1, vinculos: ['S02'] },
  { ref: 'S10', id: 'ZKQ9', edadDias: 125, apoyos: 60, enVentana: 0, vinculos: [] },
  { ref: 'S11', id: '14JS', edadDias: 110, apoyos: 85, enVentana: 2, vinculos: [] },
  { ref: 'S12', id: 'XN5Y', edadDias: 105, apoyos: 90, enVentana: 2, vinculos: ['S11'] },
  { ref: 'S13', id: '94RE', edadDias: 95, apoyos: 110, enVentana: 1, vinculos: [] },
  { ref: 'S14', id: 'B3D9', edadDias: 85, apoyos: 130, enVentana: 1, vinculos: [] },
  { ref: 'S15', id: 'R4AF', edadDias: 75, apoyos: 45, enVentana: 0, vinculos: [] },
  { ref: 'S16', id: 'X88T', edadDias: 65, apoyos: 35, enVentana: 0, vinculos: [] },
  // Publicada hace 60 días con apoyos; retirada hace 20 por orden judicial. Al cargar
  // muestra 20 días de edad y cero apoyos.
  {
    ref: 'S17',
    id: '3MRT',
    edadDias: 60,
    apoyos: 14,
    enVentana: 0,
    vinculos: [],
    retiro: { edadDias: 20, causal: 'orden_judicial' },
  },
  { ref: 'S18', id: '40H8', edadDias: 58, apoyos: 70, enVentana: 1, vinculos: ['S03'] },
  { ref: 'S19', id: 'Q7WB', edadDias: 52, apoyos: 55, enVentana: 1, vinculos: [] },
  { ref: 'S20', id: 'AJZM', edadDias: 45, apoyos: 40, enVentana: 0, vinculos: [] },
  { ref: 'S21', id: 'T8HC', edadDias: 40, apoyos: 25, enVentana: 0, vinculos: ['S17'] },
  { ref: 'S22', id: '3FVJ', edadDias: 35, apoyos: 28, enVentana: 0, vinculos: [] },
  { ref: 'S23', id: 'JJFN', edadDias: 28, apoyos: 30, enVentana: 1, vinculos: [] },
  { ref: 'S24', id: 'BESY', edadDias: 25, apoyos: 50, enVentana: 2, vinculos: ['S01'] },
  { ref: 'S25', id: '69T9', edadDias: 22, apoyos: 20, enVentana: 0, vinculos: ['S19'] },
  { ref: 'S26', id: 'H7MB', edadDias: 20, apoyos: 60, enVentana: 3, vinculos: [] },
  { ref: 'S27', id: 'X12P', edadDias: 18, apoyos: 15, enVentana: 0, vinculos: ['S13'] },
  { ref: 'S28', id: '42TJ', edadDias: 15, apoyos: 45, enVentana: 2, vinculos: ['S02', 'S09'] },
  {
    ref: 'S29',
    id: '22DA',
    edadDias: 12,
    apoyos: 18,
    enVentana: 1,
    vinculos: ['S02', 'S06', 'S07', 'S08', 'S09', 'S16', 'S18', 'S25', 'S27', 'S28'],
  },
  { ref: 'S30', id: 'M0SK', edadDias: 10, apoyos: 22, enVentana: 1, vinculos: [] },
  { ref: 'S31', id: 'SH38', edadDias: 9, apoyos: 10, enVentana: 1, vinculos: ['S14'] },
  { ref: 'S32', id: 'YN8F', edadDias: 8, apoyos: 28, enVentana: 2, vinculos: [] },
  { ref: 'S33', id: '93D6', edadDias: 6, apoyos: 0, enVentana: 0, vinculos: [], sinApoyoDelAutor: true },
  { ref: 'S34', id: 'B8RW', edadDias: 5, apoyos: 42, enVentana: 20, vinculos: [] },
  { ref: 'S35', id: 'Z3PD', edadDias: 4, apoyos: 12, enVentana: 8, vinculos: ['S24'] },
  { ref: 'S36', id: '7QX4', edadDias: 3, apoyos: 70, enVentana: 55, vinculos: ['S19'] },
  { ref: 'S37', id: 'K2M9', edadDias: 2.5, apoyos: 32, enVentana: 20, vinculos: ['S13'] },
  { ref: 'S38', id: 'H4TN', edadDias: 1.5, apoyos: 8, enVentana: 8, vinculos: ['S03', 'S18'] },
  { ref: 'S39', id: 'R1JX', edadDias: 1, apoyos: 3, enVentana: 3, vinculos: [] },
  { ref: 'S40', id: 'E5QG', edadDias: 0.5, apoyos: 1, enVentana: 1, vinculos: ['S06'] },
];

/** Identificadores reservados para las propuestas de las oleadas (DI-0003, Decisión 2). */
export const IDENTIFICADORES_DE_LA_RESERVA = ['BJFQ', 'CA4X', '48H7', 'T873', 'HQ0P', 'YMNE', 'EF7P', 'CRVZ'] as const;
