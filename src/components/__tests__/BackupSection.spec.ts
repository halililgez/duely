import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { sampleBackup } from '@/data/__tests__/fixtures'
import { restoreBackup } from '@/data/backup'
import { isBackupStale, LAST_BACKUP_KEY, reloadApp, saveBackupFile } from '@/data/backupFile'
import { db } from '@/data/db'
import { useUiStore } from '@/stores/ui'
import BackupSection from '../BackupSection.vue'

vi.mock('@/data/backupFile', async (original) => ({
  ...(await original<typeof import('@/data/backupFile')>()),
  reloadApp: vi.fn<() => void>(),
}))

const now = new Date('2026-12-31T12:00:00Z')
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString()

let wrapper: ReturnType<typeof mount> | null = null

beforeEach(async () => {
  setActivePinia(createPinia())
  localStorage.clear()
  await Promise.all(db.tables.map((t) => t.clear()))
  vi.stubGlobal(
    'matchMedia',
    vi.fn<() => object>(() => ({
      matches: false,
      addEventListener: vi.fn<() => void>(),
      removeEventListener: vi.fn<() => void>(),
    })),
  )
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.mocked(reloadApp).mockClear()
})

function stubShare(share: () => Promise<void>) {
  vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn<() => Promise<void>>(share) })
}

async function pick(content: string) {
  const input = wrapper!.get<HTMLInputElement>('input[type="file"]')
  Object.defineProperty(input.element, 'files', {
    value: [new File([content], 'yedek.json', { type: 'application/json' })],
    configurable: true,
  })
  await input.trigger('change')
}

describe('isBackupStale', () => {
  it('30 günden eskiyse ya da hiç yoksa eski', () => {
    expect(isBackupStale(null, now)).toBe(true)
    expect(isBackupStale(daysAgo(31), now)).toBe(true)
    expect(isBackupStale(daysAgo(30), now)).toBe(false)
    expect(isBackupStale('bozuk', now)).toBe(true)
  })
})

describe('saveBackupFile', () => {
  it('paylaşım penceresi iptal edilirse tarih yazılmaz', async () => {
    stubShare(() => Promise.reject(new DOMException('iptal', 'AbortError')))
    expect(await saveBackupFile()).toBe(false)
    expect(localStorage.getItem(LAST_BACKUP_KEY)).toBeNull()
  })

  it('paylaşınca json dosyası verir ve tarihi yazar', async () => {
    let shared: File | undefined
    vi.stubGlobal('navigator', {
      canShare: () => true,
      share: async ({ files }: { files: File[] }) => void (shared = files[0]),
    })
    expect(await saveBackupFile()).toBe(true)
    expect(shared!.name).toMatch(/^duely-yedek-\d{4}-\d{2}-\d{2}\.json$/)
    expect(localStorage.getItem(LAST_BACKUP_KEY)).not.toBeNull()
  })

  it('paylaşım desteklenmiyorsa ya da başarısızsa indirir', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = vi.fn<() => string>(() => 'blob:x')
    URL.revokeObjectURL = vi.fn<() => void>()
    vi.stubGlobal('navigator', {})
    expect(await saveBackupFile()).toBe(true)
    stubShare(() => Promise.reject(new DOMException('yasak', 'NotAllowedError')))
    expect(await saveBackupFile()).toBe(true)
    expect(click).toHaveBeenCalledTimes(2)
  })
})

describe('BackupSection', () => {
  it('veri varken ve yedek yokken uyarır; boşken uyarmaz', async () => {
    wrapper = mount(BackupSection)
    await flushPromises()
    expect(wrapper.find('.notice-warn').exists()).toBe(false)
    wrapper.unmount()
    await restoreBackup(sampleBackup())
    wrapper = mount(BackupSection)
    await vi.waitFor(() => expect(wrapper!.find('.notice-warn').exists()).toBe(true))
    expect(wrapper.text()).toContain('Henüz yedek alınmadı')
  })

  it('onay reddedilirse veri değişmez', async () => {
    await restoreBackup(sampleBackup())
    const confirm = vi.fn<() => boolean>(() => false)
    vi.stubGlobal('confirm', confirm)
    wrapper = mount(BackupSection)
    await pick(JSON.stringify({ ...sampleBackup(), occurrences: [], items: [] }))
    await vi.waitFor(() => expect(confirm).toHaveBeenCalled())
    await flushPromises()
    expect(await db.items.count()).toBe(1)
    expect(reloadApp).not.toHaveBeenCalled()
  })

  it('onaylanınca veriyi değiştirip uygulamayı yeniden yükler', async () => {
    vi.stubGlobal(
      'confirm',
      vi.fn<() => boolean>(() => true),
    )
    wrapper = mount(BackupSection)
    await pick(JSON.stringify(sampleBackup()))
    await vi.waitFor(() => expect(reloadApp).toHaveBeenCalled())
    expect(await db.items.count()).toBe(1)
  })

  it('bozuk dosyada mesaj gösterir, veri durur', async () => {
    await restoreBackup(sampleBackup())
    wrapper = mount(BackupSection)
    await pick('{"app":"duely"')
    await vi.waitFor(() =>
      expect(useUiStore().toasts.at(-1)?.message).toContain('geçerli bir Duely yedeği değil'),
    )
    expect(await db.items.count()).toBe(1)
  })
})
