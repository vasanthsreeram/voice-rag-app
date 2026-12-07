import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    host: true,
    watch: {
      ignored: [
        '**/node_modules/**',
        '**/.venv/**',
        '**/site-packages/**',
        '**/__pycache__/**',
        '**/*.pyc',
        '**/.git/**'
      ]
    }
  },
  define: {
    'process.env.GEMINI_API_KEY': JSON.stringify(process.env.GEMINI_API_KEY),
    'process.env.OPENAI_API_KEY': JSON.stringify(process.env.OPENAI_API_KEY)
  },
  build: {
    target: 'esnext',
    outDir: 'dist'
  }
}); 