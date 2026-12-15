#!/usr/bin/env sh
# Genera la clave privada y el certificado autofirmado con los que un componente se
# identifica en el canal del protocolo de emisión (P-0026, DI-0006).
#
# Uso: herramientas/generar_certificado.sh <emisor|aplicacion> <directorio> [días de validez]
#
# Deja en el directorio dos archivos, legibles solo por quien lo corre:
#   <componente>.clave.pem        la clave privada: no sale del operador del componente
#   <componente>.certificado.pem  el certificado: es público y se entrega al otro componente
#
# Requiere openssl. Se corre en la máquina del operador, no dentro del contenedor.
set -eu

componente="${1:-}"
destino="${2:-}"
dias="${3:-365}"

case "$componente" in
  emisor | aplicacion) ;;
  *)
    echo "Uso: $0 <emisor|aplicacion> <directorio> [días de validez]" >&2
    exit 2
    ;;
esac
if [ -z "$destino" ]; then
  echo "Uso: $0 <emisor|aplicacion> <directorio> [días de validez]" >&2
  exit 2
fi

# El nombre que verifica el otro extremo. No se resuelve en ninguna red.
nombre="$componente.internal"
clave="$destino/$componente.clave.pem"
certificado="$destino/$componente.certificado.pem"

umask 077
mkdir -p "$destino"
if [ -e "$clave" ] || [ -e "$certificado" ]; then
  echo "Ya hay una clave o un certificado de $componente en $destino: no se sobrescriben." >&2
  exit 1
fi

openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -pkeyopt ec_param_enc:named_curve \
  -nodes -sha256 -days "$dias" \
  -subj "/CN=$nombre" \
  -addext "subjectAltName=DNS:$nombre" \
  -addext "basicConstraints=critical,CA:FALSE" \
  -addext "keyUsage=critical,digitalSignature" \
  -addext "extendedKeyUsage=serverAuth,clientAuth" \
  -keyout "$clave" -out "$certificado" 2>/dev/null

# El certificado va a la configuración del propio componente y a la del otro.
if [ "$componente" = "emisor" ]; then
  propio="del emisor"
  receptor="de la aplicación destino"
  variable="CANAL_CERTIFICADOS_EMISOR"
else
  propio="de la aplicación destino"
  receptor="del emisor"
  variable="CANAL_CERTIFICADOS_APLICACION"
fi

cat <<FIN
Clave y certificado de $nombre generados en $destino (válidos por $dias días).

Variables $propio:
  CANAL_CLAVE_PRIVADA   el contenido de $componente.clave.pem (secreto)
  CANAL_CERTIFICADO     el contenido de $componente.certificado.pem

Variable $receptor:
  $variable   el contenido de $componente.certificado.pem

Cada valor va en base64, en una sola línea:
  base64 < archivo | tr -d '\n'
FIN
