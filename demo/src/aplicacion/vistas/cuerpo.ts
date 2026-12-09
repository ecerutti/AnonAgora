// Cuerpo de una propuesta: Markdown renderizado y saneado (P-0018, F-AP-06).
import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt('default', { html: false, linkify: true, typographer: false });

// P-0018: las propuestas no admiten imágenes, y los enlaces se muestran como texto plano no
// clickeable. Sin las reglas de enlace, `[texto](url)`, `<url>` y las definiciones de
// referencias quedan como texto; las direcciones que contiene el texto se marcan aparte.
markdown.disable(['image', 'link', 'autolink', 'reference']);
markdown.renderer.rules.link_open = () => '<span class="url-plana">';
markdown.renderer.rules.link_close = () => '</span>';

// El título de la propuesta es el h1 de la página: los títulos del cuerpo empiezan en h2.
markdown.core.ruler.push('titulos_desde_h2', (estado) => {
  for (const token of estado.tokens) {
    if (token.type === 'heading_open' || token.type === 'heading_close') {
      token.tag = `h${Math.max(2, Number(token.tag.slice(1)))}`;
    }
  }
});

/** Convierte el cuerpo en HTML. El HTML que traiga el texto se muestra escapado. */
export function renderizarCuerpo(texto: string): string {
  return markdown.render(texto);
}
