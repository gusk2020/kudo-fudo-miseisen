import { defineConfig, devices } from "@playwright/test";
const P = Number(process.env.ARM_PORT);
export default defineConfig({
  testDir: "tests/e2e", timeout: 120000, workers: 1,
  use: { baseURL: `http://localhost:${P}/`, ...devices["Pixel 7"], launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } },
  webServer: { command: `npm run build && npx vite preview --port ${P} --strictPort`, url: `http://localhost:${P}/`, reuseExistingServer: false, timeout: 180000 },
});
