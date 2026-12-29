import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** Also in vercel.json. A school stays on the device, so there is no other address in it. */
const headers = {
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  // Inlined fonts would need a weaker security policy.
  build: { assetsInlineLimit: 0 },
  preview: { headers },
});
