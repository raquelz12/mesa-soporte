import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Evaluación del clasificador con Gemini de verdad: red y cuota.
// No forma parte de npm test; se lanza con npm run eval.
process.loadEnvFile(".env.local");

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // El paquete real lanza un error fuera de Next.js; aquí, un fichero vacío.
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["evals/**/*.eval.ts"],
    // La respuesta real tarda más que la del modelo simulado.
    testTimeout: 30_000,
    // La tabla de resultados tiene que verse también cuando todo pasa
    // (en algunos entornos Vitest oculta la salida de los tests que pasan).
    silent: false,
  },
});
