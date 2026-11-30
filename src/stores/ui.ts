import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

export type ThemePreference = 'system' | 'light' | 'dark'

const THEME_KEY = 'duely.theme'
const HIDE_KEY = 'duely.hideAmounts'

function readTheme(): ThemePreference {
  const value = localStorage.getItem(THEME_KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

export interface Toast {
  id: number
  message: string
  kind: 'error' | 'info'
}

export const useUiStore = defineStore('ui', () => {
  const theme = ref<ThemePreference>(readTheme())
  const hideAmounts = ref(localStorage.getItem(HIDE_KEY) === '1')
  /** Sayfanın dinamik başlığı (ör. borç adı); yoksa route meta başlığı kullanılır. */
  const pageTitle = ref<string | null>(null)
  const toasts = ref<Toast[]>([])

  const media = window.matchMedia('(prefers-color-scheme: dark)')

  function applyTheme() {
    const dark = theme.value === 'dark' || (theme.value === 'system' && media.matches)
    document.documentElement.classList.toggle('dark', dark)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? '#0b0f17' : '#f8fafc')
  }

  media.addEventListener('change', applyTheme)
  watch(
    theme,
    (value) => {
      localStorage.setItem(THEME_KEY, value)
      applyTheme()
    },
    { immediate: true },
  )
  watch(hideAmounts, (value) => localStorage.setItem(HIDE_KEY, value ? '1' : '0'))

  function toggleHideAmounts() {
    hideAmounts.value = !hideAmounts.value
  }

  let nextToastId = 1
  function toast(message: string, kind: Toast['kind'] = 'error') {
    const id = nextToastId++
    toasts.value.push({ id, message, kind })
    setTimeout(() => dismissToast(id), kind === 'error' ? 6000 : 3000)
  }

  function dismissToast(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  return {
    theme,
    hideAmounts,
    toggleHideAmounts,
    pageTitle,
    toasts,
    toast,
    dismissToast,
  }
})
