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
  const message = 'message' in cause ? String(cause.message) : ''
  if (/fetch|network/i.test(message)) return 'sunucuya ulaşılamadı'
  if (/JWT|session/i.test(message)) return 'oturum süresi doldu, tekrar giriş yap'
  return message
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Beklenmeyen bir hata oluştu'
}
