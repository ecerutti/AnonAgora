# Una sola imagen para los dos servicios de la demo (DI-0002); cada servicio la arranca con
# su propio comando. El build verifica tipos y corre los tests que no necesitan base: vacía
# DATABASE_URL para omitir los que la usan aunque el entorno de build la reciba.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY . .
RUN npm run tipos && DATABASE_URL= npm test && npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    DIRECTORIO_REGISTROS=/app/registros
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Los logs viven en archivos dentro del contenedor, con purga propia (P-0020, DI-0002).
RUN mkdir -p /app/registros && chown node:node /app/registros
USER node
CMD ["node", "dist/aplicacion.js"]
