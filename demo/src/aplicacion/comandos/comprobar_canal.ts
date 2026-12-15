// Comprueba, desde la aplicación destino, el canal con el emisor (DI-0006).
import { comprobarCanal } from '../../comun/canal/comprobar';
import { NOMBRE_DEL_EMISOR } from '../../comun/canal/material';
import { PUERTO_DEL_PROTOCOLO_APLICACION } from '../configuracion';

await comprobarCanal({
  otro: 'EMISOR',
  puertoPorDefecto: PUERTO_DEL_PROTOCOLO_APLICACION,
  nombreEsperado: NOMBRE_DEL_EMISOR,
  descripcion: 'el emisor',
});
