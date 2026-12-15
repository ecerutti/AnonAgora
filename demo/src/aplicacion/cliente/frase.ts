// Formularios con frase secreta: el registro (F-AP-01) y el ingreso (F-AP-02). La frase nunca
// sale del navegador: acá se normaliza y se transforma en un hash (P-0009,
// `protocolo_frase_secreta.md`), y el formulario envía solo ese hash. Los campos de la frase
// no tienen `name`, así que el navegador no los incluye en el envío.
import { hashDeLaFrase, minimoIncumplido, normalizarFrase } from '../dominio/frase';

for (const boton of document.querySelectorAll<HTMLButtonElement>('button[data-mostrar]')) {
  const campo = document.getElementById(boton.dataset['mostrar'] ?? '');
  if (!(campo instanceof HTMLInputElement)) continue;
  boton.addEventListener('click', () => {
    const mostrar = campo.type === 'password';
    campo.type = mostrar ? 'text' : 'password';
    boton.textContent = mostrar ? 'Ocultar' : 'Mostrar';
    boton.setAttribute('aria-pressed', String(mostrar));
  });
}

for (const formulario of document.querySelectorAll<HTMLFormElement>('form[data-frase]')) {
  const campos = [...formulario.querySelectorAll<HTMLInputElement>('input[data-frase-campo]')];
  const destino = formulario.querySelector<HTMLInputElement>('input[name="hash"]');
  const error = formulario.querySelector<HTMLElement>('[data-frase-error]');
  const enviar = formulario.querySelector<HTMLButtonElement>('button[type="submit"]');
  const [frase, repetida] = campos;
  if (!frase || !destino || !error || !enviar) continue;

  const informar = (texto: string, campo: HTMLInputElement) => {
    error.textContent = texto;
    error.hidden = false;
    campo.focus();
  };

  formulario.addEventListener('submit', (evento) => {
    if (destino.value !== '') return; // El hash ya está calculado: este es el envío real.
    evento.preventDefault();
    error.hidden = true;

    if (formulario.dataset['frase'] === 'registro') {
      const palabras = Number(formulario.dataset['minPalabras']);
      const caracteres = Number(formulario.dataset['minCaracteres']);
      const falta = minimoIncumplido(normalizarFrase(frase.value), { palabras, caracteres });
      if (falta === 'palabras') return informar(`Tu frase tiene que tener al menos ${palabras} palabras.`, frase);
      if (falta === 'caracteres') return informar(`Tu frase tiene que tener al menos ${caracteres} caracteres.`, frase);
      if (repetida && normalizarFrase(repetida.value) !== normalizarFrase(frase.value)) {
        return informar('Las frases no coinciden. Revisalas con el botón Mostrar.', repetida);
      }
    }

    enviar.disabled = true;
    hashDeLaFrase(frase.value).then(
      (hash) => {
        destino.value = hash;
        for (const campo of campos) campo.value = '';
        formulario.submit();
      },
      () => {
        enviar.disabled = false;
        informar('No pudimos preparar tu frase secreta en este navegador. Probá con otro navegador.', frase);
      },
    );
  });
}
