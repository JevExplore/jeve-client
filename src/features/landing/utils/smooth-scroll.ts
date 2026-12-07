import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)
// 주소창이 접혔다 펴질 때마다 다시 계산하지 않게
ScrollTrigger.config({ ignoreMobileResize: true })

let lenis: Lenis | null = null

/**
 * 랜딩에서만 부드러운 스크롤 (Lenis) — 돌려받은 함수로 끔. 움직임 줄이기 설정이면 켜지 않음
 * ScrollTrigger가 Lenis 스크롤에 맞춰 진행도를 계산하게 이어 줌
 */
export function startSmoothScroll(): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const instance = new Lenis({
    duration: 1.05,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 0.95,
  })
  lenis = instance
  instance.on('scroll', ScrollTrigger.update)
  const tick = (time: number) => instance.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)

  // 창 크기 · 본문 높이가 바뀌면 진행도 구간을 다시 잼
  let timer = 0
  const refresh = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => ScrollTrigger.refresh(), 160)
  }
  window.addEventListener('resize', refresh)
  const observer = new ResizeObserver(refresh)
  observer.observe(document.body)

  return () => {
    window.removeEventListener('resize', refresh)
    window.clearTimeout(timer)
    observer.disconnect()
    gsap.ticker.remove(tick)
    instance.destroy()
    if (lenis === instance) lenis = null
  }
}

/** y 위치로 부드럽게 스크롤 (Lenis가 꺼져 있으면 브라우저 기본) */
export function scrollToY(y: number, duration = 0.85) {
  if (lenis) lenis.scrollTo(y, { duration })
  else window.scrollTo({ top: y, behavior: 'smooth' })
}

/** 화면 전환 중에는 부드러운 스크롤을 멈추고, 전환이 끝나면 다시 켬 */
export function setSmoothScrollPaused(paused: boolean) {
  if (paused) lenis?.stop()
  else lenis?.start()
}

/** el이 화면 맨 위에 닿는 순간부터 바닥이 화면 바닥에 닿을 때까지의 진행도 (0~1) */
export function watchScrollProgress(el: HTMLElement, onProgress: (progress: number) => void) {
  const trigger = ScrollTrigger.create({
    trigger: el,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => onProgress(self.progress),
  })
  return () => trigger.kill()
}
