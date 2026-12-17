// Buscador de propuestas para mencionar en el editor (F-AP-08, H-12). Busca por texto o por
// número sin salir de la página y agrega el número elegido al campo de vínculos: el borrador
// queda en el navegador, como en todo el editor (H-10). Sin JavaScript, Buscar y Mencionar
// envían el formulario y el servidor devuelve el mismo editor con el borrador.

/** Lee un número de propuesta como `leerIdentificador` del servidor (Crockford Base32, 4 caracteres). */
function leerIdentificador(texto: string): string | null {
  const id = texto.trim().replace(/^#/, '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');
  return /^[0-9A-HJKMNP-TV-Z]{4}$/.test(id) ? id : null;
}

interface Vinculable {
  id: string;
  titulo: string;
  apoyos: number;
}

const contenedor = document.querySelector<HTMLElement>('[data-buscador-vinculos]');
const campoDeBusqueda = contenedor?.querySelector<HTMLInputElement>('input[name="buscar_vinculo"]');
const botonBuscar = contenedor?.querySelector<HTMLButtonElement>('button[value="buscar"]');
const zona = contenedor?.querySelector<HTMLElement>('[data-resultados-vinculos]');
const campoDeVinculos = document.querySelector<HTMLInputElement>('input[name="vinculos"]');

/** Los números que ya figuran en el campo de vínculos. */
function mencionadas(): string[] {
  if (!campoDeVinculos) return [];
  return campoDeVinculos.value
    .split(/[\s,;]+/)
    .map((parte) => leerIdentificador(parte))
    .filter((id): id is string => id !== null);
}

function marcar(boton: HTMLButtonElement, id: string, ya: boolean): void {
  boton.disabled = ya;
  boton.textContent = ya ? 'Mencionada' : 'Mencionar';
  boton.setAttribute('aria-label', `${ya ? 'Mencionada' : 'Mencionar'}: #${id}`);
}

function mencionar(id: string, boton: HTMLButtonElement): void {
  if (!campoDeVinculos) return;
  if (!mencionadas().includes(id)) {
    campoDeVinculos.value = [campoDeVinculos.value.trim(), `#${id}`].filter(Boolean).join(' ');
    campoDeVinculos.dispatchEvent(new Event('input', { bubbles: true }));
  }
  marcar(boton, id, true);
  campoDeBusqueda?.focus();
}

function mostrar(resultados: Vinculable[]): void {
  if (!zona) return;
  zona.replaceChildren();
  if (resultados.length === 0) {
    const vacio = document.createElement('p');
    vacio.className = 'ayuda-filtro';
    vacio.textContent = 'Ninguna propuesta coincide con la búsqueda.';
    zona.append(vacio);
    return;
  }
  const ya = mencionadas();
  const lista = document.createElement('ul');
  lista.className = 'lista-vinculables';
  for (const r of resultados) {
    const item = document.createElement('li');
    const titulo = document.createElement('span');
    titulo.className = 'vinc-tit';
    const numero = document.createElement('span');
    numero.className = 'pid';
    numero.textContent = `#${r.id}`;
    titulo.append(numero, ` ${r.titulo}`);
    const dato = document.createElement('span');
    dato.className = 'vinc-dato';
    dato.textContent = `${r.apoyos} ${r.apoyos === 1 ? 'apoyo' : 'apoyos'}`;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'boton';
    marcar(boton, r.id, ya.includes(r.id));
    boton.addEventListener('click', () => mencionar(r.id, boton));
    item.append(titulo, dato, boton);
    lista.append(item);
  }
  zona.append(lista);
}

if (contenedor && campoDeBusqueda && botonBuscar && zona && campoDeVinculos) {
  let pedidoEnCurso: AbortController | null = null;

  const buscar = async () => {
    const texto = campoDeBusqueda.value.trim();
    if (!texto) {
      zona.replaceChildren();
      return;
    }
    pedidoEnCurso?.abort();
    const pedido = new AbortController();
    pedidoEnCurso = pedido;
    try {
      const respuesta = await fetch(`/propuestas/vinculables?${new URLSearchParams({ q: texto })}`, {
        signal: pedido.signal,
        headers: { Accept: 'application/json' },
      });
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      const { resultados } = (await respuesta.json()) as { resultados: Vinculable[] };
      if (!pedido.signal.aborted) mostrar(resultados);
    } catch {
      if (pedido.signal.aborted) return;
      // Si algo falla (por ejemplo, la sesión venció), se busca como sin JavaScript.
      botonBuscar.form?.requestSubmit(botonBuscar);
    }
  };

  botonBuscar.addEventListener('click', (evento) => {
    evento.preventDefault();
    void buscar();
  });
  // Enter en el buscador busca, en lugar de revisar la propuesta.
  campoDeBusqueda.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Enter') return;
    evento.preventDefault();
    void buscar();
  });
  // Los resultados que llegaron del servidor (sin JavaScript) también agregan sin recargar.
  for (const boton of zona.querySelectorAll<HTMLButtonElement>('button[name="agregar"]')) {
    const id = boton.value;
    boton.type = 'button';
    boton.addEventListener('click', () => mencionar(id, boton));
  }
}
