<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertTriangle } from 'lucide-vue-next'
import MoneyText from '@/components/MoneyText.vue'
import MonthSwitcher from '@/components/MonthSwitcher.vue'
import PaymentRow from '@/components/PaymentRow.vue'
import PaydayCard from '@/components/PaydayCard.vue'
import { useDebtsStore } from '@/stores/debts'
import { useCashflowStore } from '@/stores/cashflow'
import { useCategoriesStore } from '@/stores/categories'
import { buildCalendar, monthBalance, salaryCategoryIds, upcomingPayments } from '@/domain/calendar'
import {
  addDays,
  monthRange,
  shiftYearMonth,
  todayInIstanbul,
  toYearMonth,
  type YearMonth,
} from '@/domain/dates'

const UPCOMING_DAYS = 7
/** Maaş gününün arandığı en uzak gün sayısı */
const PAYDAY_LOOKAHEAD_DAYS = 60
/** Önceki aylardan ödenmemişleri yakalamak için geriye bakılan ay sayısı */
const OVERDUE_LOOKBACK_MONTHS = 12

const month = defineModel<YearMonth>('month', { required: true })

const debts = useDebtsStore()
const cashflow = useCashflowStore()
const categories = useCategoriesStore()
const today = todayInIstanbul()
const currentMonth = toYearMonth(today)

const calendar = computed(() => {
  const { to } = monthRange(month.value)
  const from = monthRange(shiftYearMonth(month.value, -OVERDUE_LOOKBACK_MONTHS)).from
  const lookahead = addDays(today, PAYDAY_LOOKAHEAD_DAYS)
  return buildCalendar(
    debts.debts,
    cashflow.items,
    cashflow.records,
    from,
    lookahead > to ? lookahead : to,
  )
})

const salaryIds = computed(() => salaryCategoryIds(categories.categories))
const balance = computed(() => monthBalance(calendar.value, month.value, today))
// Bu ekranda işaretlenen satırlar listede kalır: yanlış dokunuş yerinde geri alınabilsin.
const touched = ref(new Set<string>())
const upcoming = computed(() =>
  upcomingPayments(calendar.value, today, UPCOMING_DAYS, touched.value),
)
const isPast = computed(() => month.value < currentMonth)
const isCurrent = computed(() => month.value === currentMonth)

const lines = computed(() => [
  { label: 'Gelir', totals: balance.value.income, done: 'alınan' },
  { label: 'Gider', totals: balance.value.expense, done: 'ödenen' },
  { label: 'Taksit', totals: balance.value.installments, done: 'ödenen' },
])
</script>

<template>
  <div class="space-y-4">
    <MonthSwitcher v-model="month" />

    <section class="card space-y-4">
      <div>
        <p class="text-sm text-slate-500 dark:text-slate-400">
          {{ isPast ? 'Ay sonunda kalan' : 'Ay sonunda kalacak' }}
        </p>
        <p
          class="mt-1 text-3xl font-bold"
          :class="balance.leftover < 0 ? 'text-red-600 dark:text-red-400' : ''"
        >
          <MoneyText :kurus="balance.leftover" />
        </p>
      </div>

      <dl class="space-y-2 border-t border-slate-100 pt-3 text-sm dark:border-ink-800">
        <div v-for="line in lines" :key="line.label" class="flex items-baseline justify-between">
          <dt class="text-slate-500 dark:text-slate-400">{{ line.label }}</dt>
          <dd class="text-right">
            <span class="font-semibold"><MoneyText :kurus="line.totals.expected" /></span>
            <span class="ml-2 text-xs text-slate-500 dark:text-slate-400">
              {{ line.done }} <MoneyText :kurus="line.totals.done" />
            </span>
          </dd>
        </div>
      </dl>

      <p
        v-if="balance.overdueBefore > 0"
        class="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
      >
        <AlertTriangle class="size-4 shrink-0" />
        Önceki aylardan ödenmemiş <MoneyText :kurus="balance.overdueBefore" />
      </p>
    </section>

    <PaydayCard v-if="isCurrent" :entries="calendar" :today="today" :salary-ids="salaryIds" />

    <section v-if="isCurrent" class="space-y-2" aria-label="Yaklaşan ödemeler">
      <h2 class="px-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
        Yaklaşan ödemeler ({{ UPCOMING_DAYS }} gün)
      </h2>
      <p v-if="upcoming.length === 0" class="card py-6 text-center text-sm text-slate-500">
        Önümüzdeki {{ UPCOMING_DAYS }} günde ödeme yok.
      </p>
      <ul v-else class="card divide-y divide-slate-100 !p-0 dark:divide-ink-800">
        <PaymentRow
          v-for="entry in upcoming"
          :key="entry.key"
          :entry="entry"
          @toggled="touched.add($event)"
        />
      </ul>
    </section>
  </div>
</template>
