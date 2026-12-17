// Selector de orden del listado (F-AP-04) y de los resultados de la búsqueda (F-AP-05). Al elegir un criterio, el listado se reordena sin
// botón: se pide la misma página con el nuevo orden y se reemplazan solo la tabla y la
// paginación. El selector conserva el foco y la bajada, que es una región `aria-live`,
// anuncia el criterio nuevo. Sin JavaScript, el formulario funciona con su botón.

const formulario = document.querySelector<HTMLFormElement>('form.orden');
const selector = formulario?.querySelector<HTMLSelectElement>('select[name="orden"]');
const boton = formulario?.querySelector<HTMLButtonElement>('button[type="submit"]');

if (formulario && selector && boton) {
  boton.hidden = true;
  let pedidoEnCurso: AbortController | null = null;

  selector.addEventListener('change', async () => {
    // Conserva la búsqueda y los filtros (los campos ocultos del formulario) y vuelve a la
    // primera página. El servidor lleva la dirección a su forma canónica.
    const url = new URL(formulario.action, location.href);
    url.search = new URLSearchParams(new FormData(formulario) as unknown as Record<string, string>).toString();

    pedidoEnCurso?.abort();
    const pedido = new AbortController();
    pedidoEnCurso = pedido;
    try {
      const respuesta = await fetch(url, { signal: pedido.signal, headers: { Accept: 'text/html' } });
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      const nueva = new DOMParser().parseFromString(await respuesta.text(), 'text/html');
      const contenidoNuevo = nueva.getElementById('ranking');
      const contenidoActual = document.getElementById('ranking');
      const bajadaNueva = nueva.querySelector('.encabezado-pagina .bajada');
      const bajadaActual = document.querySelector('.encabezado-pagina .bajada');
      if (!contenidoNuevo || !contenidoActual || !bajadaNueva || !bajadaActual) throw new Error('estructura');
      if (pedido.signal.aborted) return;
      contenidoActual.replaceWith(contenidoNuevo);
      bajadaActual.textContent = bajadaNueva.textContent;
      document.title = nueva.title;
      history.replaceState(null, '', respuesta.url || url);
    } catch {
      if (pedido.signal.aborted) return;
      // Si algo falla, se navega a la página con el orden elegido, como sin JavaScript.
      location.assign(url);
    }
  });
}
