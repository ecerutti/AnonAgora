// Cool-down entre emisiones sucesivas (P-0015): una persona puede pedir una identidad nueva
// cuando pasó el período de cool-down desde su emisión anterior.
import { sumarMeses } from '../../comun/dias';

/** Día a partir del cual puede pedirse una identidad nueva. */
export function finDelCoolDown(fechaDeEmision: string, meses: number): string {
  return sumarMeses(fechaDeEmision, meses);
}

/** `hoy` y las fechas son días `AAAA-MM-DD`, que se comparan como texto. */
export function coolDownVigente(fechaDeEmision: string, meses: number, hoy: string): boolean {
  return hoy < finDelCoolDown(fechaDeEmision, meses);
}
