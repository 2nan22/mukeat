import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: { alias: { "server-only": new URL("./src/test/server-only.ts", import.meta.url).pathname } },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // 로컬 DB 시험만 — 로컬 Kong 502 한 번 더 보내기 (162)
    setupFiles: ["src/test/gatewayRetry.ts"],
  },
});
