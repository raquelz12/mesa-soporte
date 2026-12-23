import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests unitarios: sin red ni base de datos.
export default defineConfig({
  resolve: {
    // Igual que "paths" en tsconfig.json: "@/lib/x" es "<raíz>/lib/x".
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
