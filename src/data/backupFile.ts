import { createBackup } from './backup'
import { db } from './db'
import { todayInIstanbul } from '@/domain/dates'

export const LAST_BACKUP_KEY = 'duely.lastBackupAt'
const STALE_AFTER_MS = 30 * 86_400_000

/** Yedek hiç alınmamışsa ya da 30 günden eskiyse. */
export function isBackupStale(lastIso: string | null, now: Date): boolean {
  return !lastIso || !(now.getTime() - Date.parse(lastIso) <= STALE_AFTER_MS)
}

export async function hasData(): Promise<boolean> {
  const counts = await Promise.all(db.tables.map((t) => t.count()))
  return counts.some((n) => n > 0)
}

/** Yedeği paylaşım penceresiyle ya da indirerek verir. false: kullanıcı vazgeçti. */
export async function saveBackupFile(): Promise<boolean> {
  const backup = await createBackup()
  const file = new File([JSON.stringify(backup)], `duely-yedek-${todayInIstanbul()}.json`, {
    type: 'application/json',
  })
  if (!(await share(file))) return false
  localStorage.setItem(LAST_BACKUP_KEY, backup.exportedAt)
  return true
}

async function share(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if ((e as DOMException | null)?.name === 'AbortError') return false
      // Bazı tarayıcılar json paylaşımını reddeder: indirmeye düş.
    }
  }
  download(file)
  return true
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // Hemen geri alınırsa bazı tarayıcılarda indirme başlamadan iptal olur.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** İçe aktarmadan sonra store'lar yeni veriyle baştan yüklensin. */
export function reloadApp() {
  window.location.reload()
}
