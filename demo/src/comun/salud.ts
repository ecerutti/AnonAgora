// Chequeo de salud del contenedor: termina con 0 si el servicio responde en /salud.
const puerto = process.env.PORT ?? '3000';
fetch(`http://127.0.0.1:${puerto}/salud`).then(
  (r) => process.exit(r.ok ? 0 : 1),
  () => process.exit(1),
);
