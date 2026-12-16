// Formularios que esperan al servidor (F-AP-08: revisar y publicar una propuesta). Mientras
// espera, el botón que se pulsó muestra su texto de espera y los botones del formulario quedan
// deshabilitados, para no enviarlo dos veces.

for (const formulario of document.querySelectorAll<HTMLFormElement>('form[data-espera]')) {
  formulario.addEventListener('submit', (evento) => {
    const pulsado = evento.submitter;
    // Después del envío: un botón deshabilitado antes no viajaría en el formulario.
    setTimeout(() => {
      if (pulsado instanceof HTMLButtonElement && pulsado.dataset['espera']) pulsado.textContent = pulsado.dataset['espera'];
      for (const boton of formulario.querySelectorAll('button')) boton.disabled = true;
    });
  });
}
