// Comprueba, desde el emisor, el canal con la aplicación destino (DI-0006).
import { comprobarCanal } from '../../comun/canal/comprobar';
import { NOMBRE_DE_LA_APLICACION } from '../../comun/canal/material';
import { PUERTO_DEL_PROTOCOLO_EMISOR } from '../configuracion';

await comprobarCanal({
  otro: 'APLICACION',
  puertoPorDefecto: PUERTO_DEL_PROTOCOLO_EMISOR,
  nombreEsperado: NOMBRE_DE_LA_APLICACION,
  descripcion: 'la aplicación destino',
});
