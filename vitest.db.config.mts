import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests contra el proyecto Supabase dev. Leen las claves de .env.local
// (función de Node; falla con un error claro si el fichero no existe).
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
    include: ["tests/db/**/*.test.ts"],
    // Todos comparten la misma base de datos: un fichero cada vez.
    fileParallelism: false,
  },
});
