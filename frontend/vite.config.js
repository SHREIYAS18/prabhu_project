import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_NETLIFY_DEV': JSON.stringify(process.env.NETLIFY_DEV === 'true'),
  },
});
