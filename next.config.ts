import type { NextConfig } from 'next';

const config: NextConfig = {
  // Native/WASM engine and zip reader must not be bundled.
  serverExternalPackages: ['@ironcalc/nodejs', 'exceljs', 'jszip'],
  // Hide the dev badge while recording the demo video (DEMO=1).
  ...(process.env.DEMO === '1' ? { devIndicators: false as const } : {}),
};
export default config;
