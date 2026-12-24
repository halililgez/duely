/** Veri katmanı hatası: kullanıcıya gösterilecek Türkçe mesaj + teknik ayrıntı. */
export class DataError extends Error {
  constructor(userMessage: string, cause?: unknown) {
    const detail = describe(cause)
    super(detail ? `${userMessage}: ${detail}` : userMessage, { cause })
    this.name = 'DataError'
  }
}

function describe(cause: unknown): string {
  if (!cause || typeof cause !== 'object') return ''
  if (isQuota(cause) || ('inner' in cause && isQuota(cause.inner))) return 'cihazda yer kalmadı'
  return 'message' in cause ? String(cause.message) : ''
}

function isQuota(e: unknown): boolean {
  return !!e && typeof e === 'object' && 'name' in e && e.name === 'QuotaExceededError'
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Beklenmeyen bir hata oluştu'
}
