import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests only for pure domain rules (src/lib/domain).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/lib/domain/**/*.test.ts"],
  },
});
