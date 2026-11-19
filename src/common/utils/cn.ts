import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** 조건부 클래스 + Tailwind 클래스 충돌 정리 (뒤에 온 클래스가 이김) */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
