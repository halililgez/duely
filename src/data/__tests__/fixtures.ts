import type { Backup } from '../backup'

/** Her tablodan en az bir kayıt içeren geçerli yedek. */
export function sampleBackup(): Backup {
  return {
    app: 'duely',
    version: 1,
    exportedAt: '2026-12-01T10:00:00.000Z',
    categories: [{ id: 'c1', name: 'Kira', color: '#6366f1', kind: 'expense', sortOrder: 0 }],
    debts: [
      {
        id: 'd1',
        name: 'Konut',
        type: 'bank_loan',
        creditor: null,
        principal: 300000,
        installmentCount: 2,
        installmentAmount: 150050,
        firstDueDate: '2027-01-15',
        paymentDay: 15,
        shiftWeekend: false,
        notes: null,
        isArchived: false,
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ],
    installments: [
      {
        id: 'i1',
        debtId: 'd1',
        seq: 1,
        dueDate: '2027-01-15',
        amount: 150050,
        paidAt: '2027-01-15',
        paidAmount: 150050,
      },
      {
        id: 'i2',
        debtId: 'd1',
        seq: 2,
        dueDate: '2027-02-15',
        amount: 150050,
        paidAt: null,
        paidAmount: null,
      },
    ],
    items: [
      {
        id: 'k1',
        kind: 'expense',
        name: 'Kira',
        amount: 2000000,
        categoryId: 'c1',
        rule: {
          frequency: 'monthly',
          interval: 1,
          startDate: '2026-12-01',
          endDate: null,
          dayOfMonth: 1,
          dayOfWeek: null,
          monthOfYear: null,
        },
        isActive: true,
        notes: null,
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ],
    occurrences: [
      {
        id: 'o1',
        itemId: 'k1',
        originalDate: '2026-12-01',
        amount: null,
        dueDate: null,
        completedAt: '2026-12-01',
        isSkipped: false,
      },
    ],
  }
}
