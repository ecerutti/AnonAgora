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

/**
 * El texto del cuerpo sin las marcas de Markdown, para el revisor de lenguaje (P-0018): el
 * mismo análisis que lo muestra, de modo que el revisor lee lo que va a leer el público. Cada
 * bloque (párrafo, título, elemento de una lista, código) va en su propia línea.
 */
export function textoPlanoDelCuerpo(texto: string): string {
  const lineas: string[] = [];
  for (const token of markdown.parse(texto, {})) {
    if (token.type === 'inline') {
      lineas.push(
        (token.children ?? [])
          .map((hijo) => {
            if (hijo.type === 'softbreak') return ' ';
            if (hijo.type === 'hardbreak') return '\n';
            return hijo.type === 'text' || hijo.type === 'code_inline' ? hijo.content : '';
          })
          .join(''),
      );
    } else if (token.type === 'fence' || token.type === 'code_block') {
      lineas.push(token.content.replace(/\n$/, ''));
    }
  }
  return lineas.filter((l) => l.trim() !== '').join('\n');
}
