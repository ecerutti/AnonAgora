// Editor de propuestas (F-AP-08). Con JavaScript, el campo del texto se reemplaza por un editor
// visual (TipTap): la negrita se ve en negrita, sin marcas, como pide P-0018 ("sin requerir
// conocimiento del formato"). El editor escribe el Markdown en el campo original, que es lo que
// viaja en el formulario, así que el servidor recibe lo mismo que sin JavaScript. Solo admite lo
// que la propuesta puede mostrar: subtítulos, negrita, cursiva, tachado, código, listas y citas;
// ni enlaces ni imágenes (P-0018). Las marcas de Markdown escritas a mano también funcionan.
import { Editor, Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { Markdown } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';

type Accion = (editor: Editor) => boolean;

/**
 * Cada renglón es un párrafo (o un elemento de la lista). Algunos navegadores y métodos de
 * entrada insertan con Enter un salto de línea dentro del párrafo, como Shift+Enter: entonces la
 * lista o la cita tomaban todos los renglones como uno solo. Shift+Enter y Ctrl+Enter crean un
 * párrafo nuevo, y todo salto de línea que llegue igual (del navegador o pegado) se convierte en
 * un párrafo nuevo.
 */
const RenglonesComoParrafos = Extension.create({
  name: 'renglonesComoParrafos',
  addKeyboardShortcuts() {
    const nuevoRenglon = () => this.editor.commands.first(({ commands }) => [() => commands.splitListItem('listItem'), () => commands.splitBlock()]);
    return { 'Shift-Enter': nuevoRenglon, 'Mod-Enter': nuevoRenglon };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transacciones, _anterior, estado) {
          if (!transacciones.some((t) => t.docChanged)) return null;
          // Cada salto, y si es el de relleno que el navegador agrega al final del renglón detrás
          // de otro salto: ese solo se borra, para no dejar un renglón vacío.
          const saltos: { posicion: number; relleno: boolean }[] = [];
          estado.doc.descendants((nodo, posicion, padre, indice) => {
            if (nodo.type.name !== 'hardBreak' || !padre) return;
            const ultimo = indice === padre.childCount - 1;
            const trasOtroSalto = indice > 0 && padre.child(indice - 1).type.name === 'hardBreak';
            saltos.push({ posicion, relleno: ultimo && trasOtroSalto });
          });
          if (saltos.length === 0) return null;
          const tr = estado.tr;
          // Del último al primero: cada cambio no mueve las posiciones anteriores.
          for (const { posicion, relleno } of saltos.reverse()) {
            tr.delete(posicion, posicion + 1);
            if (relleno) continue;
            const lugar = tr.doc.resolve(posicion);
            const enLista = lugar.depth >= 2 && lugar.node(lugar.depth - 1).type.name === 'listItem';
            tr.split(posicion, enLista ? 2 : 1);
          }
          return tr;
        },
      }),
    ];
  },
});

/** Lo que hace cada botón de la barra, y cómo saber si su formato está aplicado. */
const ACCIONES: Record<string, { aplicar: Accion; activo: (editor: Editor) => boolean }> = {
  'header-2': { aplicar: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(), activo: (e) => e.isActive('heading') },
  bold: { aplicar: (e) => e.chain().focus().toggleBold().run(), activo: (e) => e.isActive('bold') },
  italic: { aplicar: (e) => e.chain().focus().toggleItalic().run(), activo: (e) => e.isActive('italic') },
  'unordered-list': { aplicar: (e) => e.chain().focus().toggleBulletList().run(), activo: (e) => e.isActive('bulletList') },
  'ordered-list': { aplicar: (e) => e.chain().focus().toggleOrderedList().run(), activo: (e) => e.isActive('orderedList') },
  quote: { aplicar: (e) => e.chain().focus().toggleBlockquote().run(), activo: (e) => e.isActive('blockquote') },
};

function montarEditor(campo: HTMLTextAreaElement): void {
  const barra = document.querySelector<HTMLElement>(`[data-barra-de="${campo.id}"]`);
  const etiqueta = document.querySelector<HTMLLabelElement>(`label[for="${campo.id}"]`);
  const contenedor = document.createElement('div');
  contenedor.className = 'editor-visual';
  campo.after(contenedor);

  const editor = new Editor({
    element: contenedor,
    // La política de contenido no admite estilos en línea: los estilos del editor están en la hoja.
    injectCSS: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: false,
        underline: false,
        horizontalRule: false,
        dropcursor: false,
        gapcursor: false,
        // Sin el renglón vacío que TipTap agrega al final: un clic debajo del texto dejaba el
        // cursor ahí, y la barra aplicaba el formato a ese renglón invisible y no al texto.
        trailingNode: false,
      }),
      Markdown,
      RenglonesComoParrafos,
    ],
    content: campo.value,
    contentType: 'markdown',
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        ...(etiqueta?.id ? { 'aria-labelledby': etiqueta.id } : {}),
        'aria-describedby': campo.getAttribute('aria-describedby') ?? '',
        ...(campo.getAttribute('aria-invalid') ? { 'aria-invalid': 'true' } : {}),
        class: 'editor-contenido',
        spellcheck: 'true',
      },
    },
  });

  // El campo original queda oculto y lleva el Markdown. Oculto no puede ser obligatorio: el
  // servidor controla que no esté vacío.
  campo.hidden = true;
  campo.required = false;
  const copiar = () => (campo.value = editor.isEmpty ? '' : editor.getMarkdown());
  editor.on('update', copiar);
  campo.form?.addEventListener('submit', copiar);
  etiqueta?.addEventListener('click', (evento) => {
    evento.preventDefault();
    editor.commands.focus();
  });

  if (barra) {
    const botones = [...barra.querySelectorAll<HTMLButtonElement>('button[data-formato]')];
    const marcar = () => {
      for (const boton of botones) {
        boton.setAttribute('aria-pressed', String(ACCIONES[boton.dataset['formato'] ?? '']?.activo(editor) ?? false));
      }
    };
    for (const boton of botones) {
      boton.addEventListener('click', () => {
        ACCIONES[boton.dataset['formato'] ?? '']?.aplicar(editor);
        marcar();
      });
    }
    editor.on('selectionUpdate', marcar);
    editor.on('transaction', marcar);
    barra.hidden = false;
    marcar();
  }
}

for (const campo of document.querySelectorAll<HTMLTextAreaElement>('textarea[data-editor]')) montarEditor(campo);
