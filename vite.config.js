import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' lets the game run from any web address, including play.mindontrial.org
export default defineConfig({
  plugins: [react()],
  base: './',
})
