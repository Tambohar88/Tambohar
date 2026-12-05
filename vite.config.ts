import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' agar hasil build bisa dibuka dari folder mana pun (hosting statis)
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
})
