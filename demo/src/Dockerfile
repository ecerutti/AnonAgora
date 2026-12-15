# Una imagen por servicio (DI-0005): `--target emisor` o `--target aplicacion`. Cada imagen
# lleva solo el código compilado de su servicio y los estáticos que sirve. El build verifica
# tipos y corre los tests que no necesitan base: vacía DATABASE_URL para omitir los que la
# usan aunque el entorno de build la reciba. Los tests del canal del protocolo (DI-0006)
# generan sus certificados con openssl, que solo se instala en esta etapa.
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY . .
RUN npm run tipos && DATABASE_URL= npm test && npm run build && npm prune --omit=dev

# Lo común a las dos imágenes: las dependencias de producción, el chequeo de salud y la
# carpeta de los registros.
FROM node:22-bookworm-slim AS ejecucion
ENV NODE_ENV=production \
    DIRECTORIO_REGISTROS=/app/registros
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist/salud.js ./dist/
COPY --from=build /app/dist/estaticos/comun ./dist/estaticos/comun
# Los logs viven en archivos dentro del contenedor, con purga propia (P-0020, DI-0002).
RUN mkdir -p /app/registros && chown node:node /app/registros
USER node

FROM ejecucion AS emisor
COPY --from=build /app/dist/emisor.js /app/dist/emisor.js.map ./dist/
COPY --from=build /app/dist/comprobar_canal_emisor.js ./dist/comprobar_canal.js
COPY --from=build /app/dist/estaticos/emisor ./dist/estaticos/emisor
CMD ["node", "dist/emisor.js"]

FROM ejecucion AS aplicacion
COPY --from=build /app/dist/aplicacion.js /app/dist/aplicacion.js.map /app/dist/sembrar.js /app/dist/sembrar.js.map ./dist/
COPY --from=build /app/dist/comprobar_canal_aplicacion.js ./dist/comprobar_canal.js
COPY --from=build /app/dist/estaticos/aplicacion ./dist/estaticos/aplicacion
CMD ["node", "dist/aplicacion.js"]
