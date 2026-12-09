// Pie de página (guía visual): texto y enlaces a los términos y a "Sobre esta demostración".

export interface EnlaceDelPie {
  texto: string;
  destino: string;
}

export function Pie({ texto, enlaces }: { texto: string; enlaces: EnlaceDelPie[] }) {
  return (
    <footer class="pie">
      <div class="pie-in">
        <p>{texto}</p>
        <ul>
          {enlaces.map((e) => (
            <li>
              <a href={e.destino}>{e.texto}</a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
