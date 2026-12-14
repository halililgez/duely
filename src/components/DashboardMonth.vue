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
  <div class="space-y-9">
    <div class="space-y-3">
      <MonthSwitcher v-model="month" />

      <section class="space-y-5">
        <div>
          <p class="hero-label">
            {{ isPast ? 'Ay sonunda kalan' : 'Ay sonunda kalacak' }}
          </p>
          <p class="hero-amount" :class="balance.leftover < 0 ? 'text-danger' : ''">
            <MoneyText :kurus="balance.leftover" />
          </p>
        </div>

        <dl class="stat-strip grid-cols-3">
          <div v-for="line in lines" :key="line.label">
            <dt class="text-[13px] text-fg-muted">{{ line.label }}</dt>
            <dd class="mt-0.5 font-semibold"><MoneyText :kurus="line.totals.expected" /></dd>
            <dd class="mt-0.5 text-xs text-fg-subtle">
              {{ line.done }} <MoneyText :kurus="line.totals.done" />
            </dd>
          </div>
        </dl>

        <p v-if="balance.overdueBefore > 0" class="notice-danger">
          <AlertTriangle class="size-4 shrink-0" />
          Önceki aylardan ödenmemiş <MoneyText :kurus="balance.overdueBefore" />
        </p>
      </section>
    </div>

    <PaydayCard v-if="isCurrent" :entries="calendar" :today="today" :salary-ids="salaryIds" />

    <section v-if="isCurrent" class="space-y-2" aria-label="Yaklaşan ödemeler">
      <h2 class="section-title">
        Yaklaşan ödemeler
        <span class="font-normal text-fg-muted">({{ UPCOMING_DAYS }} gün)</span>
      </h2>
      <p v-if="upcoming.length === 0" class="empty empty-text">
        Önümüzdeki {{ UPCOMING_DAYS }} günde ödeme yok.
      </p>
      <ul v-else class="list">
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
