import { defineConfig, devices } from '@playwright/test'

const url = process.env.APP_URL ?? 'http://127.0.0.1:4173/'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  outputDir: 'node_modules/.cache/playwright',
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  use: { baseURL: url },
  projects: [
    // Mismo motor que Safari, con el tamaño de pantalla de la app instalada.
    { name: 'iphone', use: { ...devices['iPhone 15'], viewport: { width: 393, height: 852 } } },
    // Usa el Chrome ya instalado, sin descargar otro.
    { name: 'pc', use: { channel: 'chrome', viewport: { width: 1280, height: 800 } } },
  ],
  webServer: process.env.APP_URL ? undefined : {
    command: 'npm run preview -- --port 4173 --strictPort --host 127.0.0.1',
    url,
  },
})
