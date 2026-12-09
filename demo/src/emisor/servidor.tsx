// Servidor HTTP del emisor. En esta etapa solo sirve sus estáticos, el chequeo de salud y
// las páginas de estado; el recorrido del registro (F-CI-01) se agrega después.
import { Hono } from 'hono';
import { encabezadosDeSeguridad, estaticos } from '../comun/http';
import { describirError, type Registro } from '../comun/registro';
import { html } from '../comun/vistas/Documento';
import type { EventoEmisor } from './registro';
import { ErrorInternoEmisor, NoEncontradaEmisor } from './vistas/Estados';

export interface DependenciasEmisor {
  registro: Registro<EventoEmisor>;
  urlAplicacion: string;
  debug: boolean;
}

export function crearServidorEmisor(dep: DependenciasEmisor): Hono {
  const app = new Hono();
  const vista = { urlAplicacion: dep.urlAplicacion, debug: dep.debug };

  app.use(encabezadosDeSeguridad());
  app.use('/estaticos/comun/*', estaticos());
  app.use('/estaticos/emisor/*', estaticos());

  app.get('/salud', (c) => c.text('ok'));

  app.notFound((c) => c.html(html(<NoEncontradaEmisor {...vista} />), 404));
  app.onError((error, c) => {
    dep.registro.registrar('error_interno', describirError(error));
    return c.html(html(<ErrorInternoEmisor {...vista} />), 500);
  });

  return app;
}
