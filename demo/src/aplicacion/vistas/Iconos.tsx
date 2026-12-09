// Íconos propios de las señales del ranking (DP-0003, Decisión 4), definidos una vez por
// página como símbolos SVG y usados con <use>. Son decorativos: el texto los acompaña siempre.

export function SimbolosDeSenales() {
  return (
    <svg class="sprite" aria-hidden="true" focusable="false" width="0" height="0">
      <symbol id="i-tend" viewBox="0 0 24 24">
        <g transform="translate(0 2)">
          <path
            d="M12 0.8C13.2 4 17.6 7 17.6 13a5.6 5.6 0 0 1-11.2 0c0-3 1.5-5 2.8-6.2 0 1.8.7 3 1.9 3.4C10.5 6.8 11 3.4 12 0.8z"
            fill="currentColor"
          />
          <path d="M12 11.2c1.3 1.3 2.4 2.6 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.6 1.1-3.1 2.4-4.4z" style="fill: var(--ico-luz)" />
        </g>
      </symbol>
      <symbol id="i-emer" viewBox="0 0 24 24">
        <path d="M12 21.5V11.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        <path d="M12 13.2C12 8.9 9.1 6.4 4.2 6.4c0 4.5 3 6.8 7.8 6.8z" style="fill: var(--ico-luz)" />
        <path d="M12 11.4C12 7 14.7 3.6 19.8 3.6c0 4.9-3 7.8-7.8 7.8z" fill="currentColor" />
      </symbol>
    </svg>
  );
}

export function Icono({ senal }: { senal: 'tendencia' | 'emergente' }) {
  const [clase, simbolo] = senal === 'tendencia' ? ['ico-tend', '#i-tend'] : ['ico-emer', '#i-emer'];
  return (
    <svg class={`ico ${clase}`} aria-hidden="true" focusable="false">
      <use href={simbolo} />
    </svg>
  );
}

export function Senal({ senal }: { senal: 'tendencia' | 'emergente' }) {
  return (
    <span class={senal === 'tendencia' ? 'senal senal-t' : 'senal senal-e'}>
      <Icono senal={senal} />
      {senal === 'tendencia' ? 'Tendencia' : 'Emergente'}
    </span>
  );
}
