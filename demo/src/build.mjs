// Build de la demo: compila los dos servicios y los comandos de operador a dist/, copia los
// archivos estáticos (hojas de estilo y fuentes) que sirve cada servicio y compila el
// JavaScript que corre en el navegador.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

rmSync('dist', { recursive: true, force: true });

// Cada servicio sirve solo sus propios estáticos más los comunes.
cpSync('comun/estaticos', 'dist/estaticos/comun', { recursive: true });
cpSync('emisor/estaticos', 'dist/estaticos/emisor', { recursive: true });
cpSync('aplicacion/estaticos', 'dist/estaticos/aplicacion', { recursive: true });

// JavaScript del navegador: mínimo y servido desde el propio servidor (DI-0001, DI-0004).
await build({
  entryPoints: {
    orden: 'aplicacion/cliente/orden.ts',
    frase: 'aplicacion/cliente/frase.ts',
    sesion: 'aplicacion/cliente/sesion.ts',
    confirmacion: 'aplicacion/cliente/confirmacion.ts',
    editor: 'aplicacion/cliente/editor.ts',
    espera: 'aplicacion/cliente/espera.ts',
    vincular: 'aplicacion/cliente/vincular.ts',
  },
  outdir: 'dist/estaticos/aplicacion/js',
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  format: 'esm',
  minify: true,
  logLevel: 'info',
});

// Versión de los estáticos: las páginas la agregan a cada dirección, así un despliegue
// nuevo no queda tapado por la copia que el navegador guardó (se guardan por un día).
const hash = createHash('sha256');
const recorrer = (dir) => {
  for (const entrada of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const ruta = join(dir, entrada.name);
    if (entrada.isDirectory()) recorrer(ruta);
    else hash.update(ruta).update(readFileSync(ruta));
  }
};
recorrer('dist/estaticos');

await build({
  entryPoints: {
    emisor: 'emisor/principal.ts',
    aplicacion: 'aplicacion/principal.ts',
    sembrar: 'aplicacion/comandos/sembrar.ts',
    comprobar_canal_emisor: 'emisor/comandos/comprobar_canal.ts',
    comprobar_canal_aplicacion: 'aplicacion/comandos/comprobar_canal.ts',
    salud: 'comun/salud.ts',
  },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
  jsxImportSource: 'hono/jsx',
  define: { VERSION_DE_ESTATICOS: JSON.stringify(hash.digest('hex').slice(0, 12)) },
  sourcemap: true,
  logLevel: 'info',
});
