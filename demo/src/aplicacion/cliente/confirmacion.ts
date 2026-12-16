// Confirmación en un diálogo modal (H-8; guía visual, "Diálogo de confirmación"). Un
// formulario con `data-confirmar` no se envía: abre el diálogo que nombra, cuyo formulario
// envía la acción confirmada. Cancelar o Escape cierran el diálogo y el foco vuelve al
// control que lo abrió. Sin JavaScript, el formulario llega sin confirmar y el servidor pide
// la confirmación en una página propia.

for (const formulario of document.querySelectorAll<HTMLFormElement>('form[data-confirmar]')) {
  const dialogo = document.getElementById(formulario.dataset['confirmar'] ?? '');
  if (!(dialogo instanceof HTMLDialogElement)) continue;

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const control = evento.submitter;
    dialogo.addEventListener('close', () => control?.focus(), { once: true });
    dialogo.showModal();
  });

  // Mientras espera al servidor, el botón que confirma queda deshabilitado.
  for (const confirmacion of dialogo.querySelectorAll<HTMLFormElement>('form[method="post"]')) {
    confirmacion.addEventListener('submit', () => {
      for (const boton of confirmacion.querySelectorAll('button')) boton.disabled = true;
    });
  }
}
