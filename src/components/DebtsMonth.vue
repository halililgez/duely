<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { AlertTriangle, Check } from 'lucide-vue-next'
import MoneyText from '@/components/MoneyText.vue'
import MonthSwitcher from '@/components/MonthSwitcher.vue'
import { useDebtsStore } from '@/stores/debts'
import { useUiStore } from '@/stores/ui'
import { monthDebtView, type MonthInstallmentRow } from '@/domain/debt'
import {
  formatTRDate,
  formatTRMonth,
  todayInIstanbul,
  toYearMonth,
  type YearMonth,
} from '@/domain/dates'
import { formatTRY } from '@/domain/money'
import { errorMessage } from '@/data/errors'

const month = defineModel<YearMonth>('month', { required: true })

const store = useDebtsStore()
const ui = useUiStore()
const today = todayInIstanbul()
const error = ref<string | null>(null)
const busy = ref(new Set<string>())

async function load(force = false) {
  error.value = null
  try {
    await store.load(force)
  } catch (e) {
    error.value = errorMessage(e)
  }
}
onMounted(() => load())

const view = computed(() => monthDebtView(store.debts, month.value, today))
const title = computed(() =>
  month.value === toYearMonth(today)
    ? 'Bu ayki taksitler'
    : `${formatTRMonth(month.value)} taksitleri`,
)

async function toggle(row: MonthInstallmentRow) {
  const { id, paidAt, paidAmount, amount } = row.installment
  if (!id || busy.value.has(id)) return
  // Detayda elle girilmiş farklı tutar, işaret kaldırılınca kaybolur: önce sor.
  if (
    paidAt &&
    paidAmount !== null &&
    paidAmount !== amount &&
    !window.confirm(
      `${row.debtName} için girilen ödeme tutarı (${formatTRY(paidAmount)}) silinecek. İşaret kaldırılsın mı?`,
    )
  ) {
    return
  }
  busy.value.add(id)
  try {
    if (row.installment.paidAt) await store.markUnpaid(id)
    else await store.markPaid(id)
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    busy.value.delete(id)
  }
}

function statusText(row: MonthInstallmentRow) {
  const date = formatTRDate(row.installment.dueDate)
  if (row.status === 'paid') return `${date} · ödendi`
  if (row.status === 'overdue') return `${date} · gecikmiş`
  if (row.status === 'due_today') return `${date} · bugün`
  return date
}

function circleClass(row: MonthInstallmentRow) {
  if (row.installment.paidAt) return 'border-brand-500 bg-brand-500 text-white'
  if (row.status === 'overdue') return 'border-red-400'
  return 'border-slate-300 dark:border-ink-700'
}
</script>

<template>
  <div class="space-y-4">
    <MonthSwitcher v-model="month" />

    <section class="card">
      <p class="text-sm text-slate-500 dark:text-slate-400">{{ title }}</p>
      <p class="mt-1 text-3xl font-bold"><MoneyText :kurus="view.total" /></p>
      <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">
        Ödenen <MoneyText :kurus="view.paid" /> · Kalan <MoneyText :kurus="view.remaining" />
      </p>
    </section>

    <div v-if="error" class="card space-y-3 text-sm">
      <p class="text-red-600 dark:text-red-400">{{ error }}</p>
      <button type="button" class="btn-secondary" @click="load(true)">Tekrar dene</button>
    </div>

    <div v-else-if="!store.loaded" class="space-y-2" aria-busy="true">
      <div v-for="i in 3" :key="i" class="card h-16 animate-pulse" />
    </div>

    <template v-else>
      <section
        v-for="group in [
          { key: 'overdue', rows: view.overdue },
          { key: 'month', rows: view.rows },
        ].filter((g) => g.key === 'month' || g.rows.length)"
        :key="group.key"
        :class="
          group.key === 'overdue'
            ? 'space-y-2 rounded-2xl border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/40'
            : ''
        "
        :aria-label="group.key === 'overdue' ? 'Gecikmiş taksitler' : 'Bu ayın taksitleri'"
      >
        <p
          v-if="group.key === 'overdue'"
          class="flex items-center gap-2 px-1 text-sm font-semibold text-red-700 dark:text-red-300"
        >
          <AlertTriangle class="size-4 shrink-0" />
          Önceki aylardan gecikmiş · <MoneyText :kurus="view.overdueTotal" />
        </p>

        <p v-if="group.rows.length === 0" class="card py-8 text-center text-sm text-slate-500">
          Bu ayda taksit yok.
        </p>

        <ul v-else class="card divide-y divide-slate-100 !p-0 dark:divide-ink-800">
          <li
            v-for="row in group.rows"
            :key="row.installment.id"
            class="flex items-center gap-3 px-4 py-3"
          >
            <button
              type="button"
              class="grid size-8 shrink-0 place-items-center rounded-full border-2 transition-colors disabled:opacity-40"
              :class="circleClass(row)"
              :aria-label="
                row.installment.paidAt
                  ? `${row.debtName}: işareti geri al`
                  : `${row.debtName}: ödendi işaretle`
              "
              :aria-pressed="!!row.installment.paidAt"
              :disabled="busy.has(row.installment.id ?? '')"
              @click="toggle(row)"
            >
              <Check v-if="row.installment.paidAt" class="size-4" :stroke-width="3" />
            </button>
            <RouterLink
              :to="{ name: 'debt', params: { id: row.debtId } }"
              class="flex min-w-0 flex-1 items-center gap-3"
            >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">{{ row.debtName }}</span>
                <span
                  class="block text-xs"
                  :class="
                    row.status === 'overdue'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-slate-500 dark:text-slate-400'
                  "
                >
                  {{ statusText(row) }}
                </span>
              </span>
              <span class="text-sm font-semibold">
                <MoneyText :kurus="row.installment.paidAmount ?? row.installment.amount" />
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
