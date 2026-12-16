// Tipos mínimos de `@primer/octicons`, que no trae los suyos: solo lo que usa la barra de
// formato del editor.
declare module '@primer/octicons' {
  interface Octicon {
    /** El ícono como SVG; sin `aria-label`, lleva `aria-hidden="true"`. */
    toSVG(atributos?: Record<string, string | number>): string;
  }
  const octicons: Record<string, Octicon>;
  export default octicons;
}
