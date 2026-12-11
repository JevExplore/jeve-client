/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      // tsconfig.app.json의 paths(@/*)를 그대로 사용
      tsconfigPaths: true,
    },
    // 단위 테스트(pnpm test). storage, BroadcastChannel을 쓰는 인증 로직이라 jsdom에서 돌림
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.ts'],
    },
    server: {
      // 개발 중 /api 요청을 Spring Boot로 전달 (배포에서는 nginx가 같은 역할)
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET ?? 'http://localhost:8080',
          changeOrigin: true,
          // changeOrigin은 Host만 바꾸고 Origin(localhost:5173)은 그대로 넘김.
          // dev 서버를 target으로 두면 서버 CORS 검사에 걸려 POST가 403이라 Origin을 뺌 (#304)
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
          },
        },
      },
    },
  }
})
