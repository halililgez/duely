<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle } from 'lucide-vue-next'
import MoneyText from '@/components/MoneyText.vue'
import { useDebtsStore } from '@/stores/debts'
import { useCashflowStore } from '@/stores/cashflow'
import { buildCalendar } from '@/domain/calendar'
import { summarizeDebt } from '@/domain/debt'
import {
  addDays,
  formatTRDate,
  monthRange,
  shiftYearMonth,
  todayInIstanbul,
  toYearMonth,
} from '@/domain/dates'
import { sumKurus } from '@/domain/money'

const OVERDUE_LOOKBACK_MONTHS = 12

const debts = useDebtsStore()
const cashflow = useCashflowStore()
const today = todayInIstanbul()

const activeSummaries = computed(() =>
  debts.debts
    .filter((d) => !d.isArchived)
    .map((d) => summarizeDebt(d.installments, today))
    .filter((s) => !s.isClosed),
)

const debtFreeDate = computed(() =>
  activeSummaries.value.reduce<string | null>(
    (max, s) => (s.endDate && (!max || s.endDate > max) ? s.endDate : max),
    null,
  ),
)

const overdueTotal = computed(() => {
  const from = monthRange(shiftYearMonth(toYearMonth(today), -OVERDUE_LOOKBACK_MONTHS)).from
  const entries = buildCalendar(
    debts.debts,
    cashflow.items,
    cashflow.records,
    from,
    addDays(today, -1),
  )
  return sumKurus(entries.filter((e) => e.direction === 'out' && !e.settledAt).map((e) => e.amount))
})
</script>

<template>
  <section class="card space-y-3">
    <div>
      <p class="text-sm text-slate-500 dark:text-slate-400">Toplam kalan borç</p>
      <p class="mt-1 text-3xl font-bold"><MoneyText :kurus="debts.totalRemaining" /></p>
    </div>
    <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
      <span>{{ activeSummaries.length }} aktif borç</span>
      <span v-if="debtFreeDate">Borçsuz: {{ formatTRDate(debtFreeDate) }}</span>
    </div>
    <p
      v-if="overdueTotal > 0"
      class="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
    >
      <AlertTriangle class="size-4 shrink-0" />
      Gecikmiş ödemeler <MoneyText :kurus="overdueTotal" />
    </p>
  </section>
</template>
