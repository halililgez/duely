import type { Installment } from '@/domain/debt'
import { formatTRY } from '@/domain/money'

/**
 * Taksitin "ödendi" işareti kaldırılırken, elle girilmiş farklı ödeme tutarı kaybolacaksa kullanıcıya sorar.
 * Kaybolacak bir şey yoksa sormadan true döner.
 */
export function confirmUnpay(debtName: string, inst: Installment): boolean {
  const { paidAt, paidAmount, amount } = inst
  if (!paidAt || paidAmount === null || paidAmount === amount) return true
  return window.confirm(
    `${debtName} için girilen ödeme tutarı (${formatTRY(paidAmount)}) silinecek. İşaret kaldırılsın mı?`,
  )
}
