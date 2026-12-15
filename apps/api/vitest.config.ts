import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup-env.ts"],
    clearMocks: true,
    fileParallelism: false,
    testTimeout: 10_000,
    hookTimeout: 15_000,
  },
});
