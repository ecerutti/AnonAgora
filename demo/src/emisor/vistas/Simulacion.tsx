// Pantallas simuladas de la verificación de identidad (DP-0001,
// `demo/design/capa_de_identidad/simulacion_autenticar.md`): el selector de proveedor que en
// producción muestra AUTENTICAR y la pantalla de ingreso de cada proveedor. El único campo es
// el CUIL, que solo admite valores ficticios; no hay campo de clave.
import { conVersion } from '../../comun/vistas/Documento';
import type { ContextoEmisor } from './Registro';
import { PaginaEmisor } from './Pagina';

export const PROVEEDORES = {
  anses: {
    nombre: 'ANSES',
    logo: '/estaticos/emisor/logos/anses.svg',
    ancho: 250,
    alto: 65,
    titulo: 'Ingresar con ANSES',
    servicio: 'mi ANSES',
    campo: 'CUIL',
    boton: 'Ingresar',
  },
  arca: {
    nombre: 'ARCA',
    logo: '/estaticos/emisor/logos/arca.png',
    ancho: 590,
    alto: 60,
    titulo: 'Ingresar con ARCA',
    servicio: 'Clave Fiscal',
    campo: 'CUIT/CUIL',
    boton: 'Siguiente',
  },
} as const;

export type Proveedor = keyof typeof PROVEEDORES;
export const esProveedor = (valor: string): valor is Proveedor => Object.hasOwn(PROVEEDORES, valor);

/** Selector de proveedor: los dos que el emisor acepta (P-0013). */
export function PaginaSelector({ contexto }: { contexto: ContextoEmisor }) {
  return (
    <PaginaEmisor titulo="Verificá tu identidad" urlAplicacion={contexto.urlAplicacion} debug={contexto.debug} simulacion>
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Verificá tu identidad</h1>
        <p>Elegí con qué organismo querés verificar que sos una persona real.</p>
        <ul class="proveedores">
          {(Object.keys(PROVEEDORES) as Proveedor[]).map((clave) => {
            const proveedor = PROVEEDORES[clave];
            return (
              <li>
                <a class={`proveedor proveedor-${clave}`} href={`/verificacion/${clave}`}>
                  <img src={conVersion(proveedor.logo)} alt="" width={proveedor.ancho} height={proveedor.alto} />
                  <span>{proveedor.titulo}</span>
                </a>
              </li>
            );
          })}
        </ul>
        <p class="bajada">
          En el sistema real, este paso lo hace AUTENTICAR, la plataforma de autenticación del Estado. El emisor recibe
          solo tu número de CUIT o CUIL.
        </p>
      </section>
    </PaginaEmisor>
  );
}

/** Pantalla de ingreso simulada de un proveedor, con el CUIL ficticio precargado. */
export function PaginaProveedor(props: { contexto: ContextoEmisor; proveedor: Proveedor; cuil: string; error: boolean }) {
  const proveedor = PROVEEDORES[props.proveedor];
  return (
    <PaginaEmisor
      titulo={proveedor.titulo}
      urlAplicacion={props.contexto.urlAplicacion}
      debug={props.contexto.debug}
      simulacion
    >
      <section class={`panel paso simulada simulada-${props.proveedor}`} aria-labelledby="t-paso">
        <img class="simulada-logo" src={conVersion(proveedor.logo)} alt={proveedor.nombre} width={proveedor.ancho} height={proveedor.alto} />
        <h1 id="t-paso">{proveedor.servicio}</h1>
        <form class="campos" action={`/verificacion/${props.proveedor}`} method="post">
          <div class="campo">
            <label for="cuil">{proveedor.campo}</label>
            <input
              id="cuil"
              name="cuil"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              required
              value={props.cuil}
              aria-invalid={props.error ? 'true' : undefined}
              aria-describedby={props.error ? 'cuil-ayuda cuil-error' : 'cuil-ayuda'}
            />
            {props.error ? (
              <p id="cuil-error" class="campo-error" role="alert">
                En esta demostración solo se aceptan CUIL ficticios: 11 dígitos que empiezan con 99.
              </p>
            ) : null}
            <p id="cuil-ayuda" class="bajada">
              Es un CUIL ficticio, generado al azar. Podés reemplazarlo por otro ficticio que ya hayas usado. No hay
              campo de clave: en esta demostración no se ingresa ninguna.
            </p>
          </div>
          <div class="paso-acciones">
            <button type="submit" class="boton boton-primario">
              {proveedor.boton}
            </button>
            <a href="/verificacion">Elegir otro organismo</a>
          </div>
        </form>
      </section>
    </PaginaEmisor>
  );
}
