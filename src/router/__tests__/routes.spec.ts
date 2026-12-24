import { describe, expect, it } from 'vitest'
import router from '../index'

describe('router', () => {
  it('/kartlar rotası tanımlı değil', () => {
    expect(router.getRoutes().some((r) => r.path === '/kartlar')).toBe(false)
    expect(router.hasRoute('cards')).toBe(false)
  })

  it('giriş sayfası yok; /giris ana sayfaya gider', async () => {
    expect(router.hasRoute('login')).toBe(false)
    await router.push('/giris')
    expect(router.currentRoute.value.path).toBe('/')
  })
})
