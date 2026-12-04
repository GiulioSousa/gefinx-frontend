import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Sem o prefixo VITE_ de propósito: esta variável é só do servidor de desenvolvimento e nunca
  // chega ao bundle.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    server: {
      // Em desenvolvimento, a API passa pelo próprio Vite, como passa pelo nginx em produção. A
      // página e a API ficam na mesma origem, e é só assim que o navegador envia o cookie de
      // renovação, que é SameSite=Strict, sem abrir o CORS a credenciais.
      proxy: {
        '/api': env.API_DESENVOLVIMENTO || 'http://localhost:8080',
      },
    },
  }
})
