import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { restoreSession } from '@/api/session'
import App from '@/App'
import '@/styles/globals.css'

// 새로고침하면 메모리의 토큰이 사라지니 refresh 쿠키로 되살림. 화면은 기다리지 않고 바로 그림
void restoreSession()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
