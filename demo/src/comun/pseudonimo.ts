// Forma normalizada del pseudónimo (P-0004): la que se usa para ingresar y sobre la que vale
// la unicidad (P-0025). Ignora mayúsculas, acentos, espacios y guiones medios y bajos, de
// modo que "Lobo Azul 714", "lobo azul 714" y "lobo_azul-714" son el mismo pseudónimo.
export function normalizarPseudonimo(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s\-_]+/g, '');
}
