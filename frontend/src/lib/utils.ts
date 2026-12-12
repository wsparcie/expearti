import {  clsx } from 'clsx'
import type {ClassValue} from 'clsx';
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(
  amount: number | string | null | undefined,
  currency = 'PLN'
) {
  const numberAmount =
    typeof amount === 'string' ? Number.parseFloat(amount) : (amount ?? 0)
  const value = Number.isFinite(numberAmount) ? numberAmount : 0
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(value)
  } catch {
    return `${value.toFixed(2)} ${currency}`
  }
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(date))
}

// Only allow same-origin (absolute path) redirects. Blocks `https://...`,
// `//attacker.com`, `javascript:...` and other non-local values.
export function safeRedirect(value: unknown, fallback = '/dashboard'): string {
  if (typeof value !== 'string' || value === '') {
    return fallback
  }
  if (!value.startsWith('/') || value.startsWith('//')) {
    return fallback
  }
  return value
}
