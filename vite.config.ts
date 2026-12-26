import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { bilder } from './server/bilder.ts';
import { traer } from './server/traer.ts';

// Nettleseren knytter de lagrede trærne til adressen. Bytter porten, ser de ut til å være borte. Derfor er den låst.
const server = { host: 'localhost', port: 8000, strictPort: true };

export default defineConfig({
  base: './',
  plugins: [react(), bilder(), traer()],
  server: { ...server, watch: { ignored: ['**/bilder/**', '**/data/**'] } }, // Det som lagres, skal ikke laste siden på nytt.
  preview: server,
  // esnext: light-dark() og color-mix() skal stå urørt, for koden setter dem også inn mens programmet kjører.
  build: { target: 'esnext', chunkSizeWarningLimit: 800 },
  test: { include: ['src/**/*.test.ts'], testTimeout: 30_000 }, // De tilfeldige slektene tar tid når maskinen er opptatt.
});
