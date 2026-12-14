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
import { errorMessage } from '@/data/errors'
import { confirmUnpay } from './confirmUnpay'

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
  const id = row.installment.id
  if (!id || busy.value.has(id)) return
  if (!confirmUnpay(row.debtName, row.installment)) return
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
  if (row.installment.paidAt) return 'check-on'
  if (row.status === 'overdue') return 'check-late'
  return ''
}
</script>

<template>
  <div class="space-y-8">
    <div class="space-y-3">
      <MonthSwitcher v-model="month" />

      <section>
        <p class="hero-label">{{ title }}</p>
        <p class="hero-amount"><MoneyText :kurus="view.total" /></p>
        <p class="mt-2 text-sm text-fg-muted">
          Ödenen <MoneyText :kurus="view.paid" /> · Kalan <MoneyText :kurus="view.remaining" />
        </p>
      </section>
    </div>

    <div v-if="error" class="error-box">
      <p>{{ error }}</p>
      <button type="button" class="btn-secondary" @click="load(true)">Tekrar dene</button>
    </div>

    <div v-else-if="!store.loaded" class="space-y-2" aria-busy="true">
      <div v-for="i in 3" :key="i" class="skeleton h-14" />
    </div>

    <template v-else>
      <section
        v-for="group in [
          { key: 'overdue', rows: view.overdue },
          { key: 'month', rows: view.rows },
        ].filter((g) => g.key === 'month' || g.rows.length)"
        :key="group.key"
        :class="group.key === 'overdue' ? 'space-y-2' : ''"
        :aria-label="group.key === 'overdue' ? 'Gecikmiş taksitler' : 'Bu ayın taksitleri'"
      >
        <p v-if="group.key === 'overdue'" class="notice-danger">
          <AlertTriangle class="size-4 shrink-0" />
          Önceki aylardan gecikmiş · <MoneyText :kurus="view.overdueTotal" />
        </p>

        <p v-if="group.rows.length === 0" class="empty empty-text">Bu ayda taksit yok.</p>

        <ul v-else class="list">
          <li v-for="row in group.rows" :key="row.installment.id" class="list-row">
            <button
              type="button"
              class="check"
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
                <span
                  class="block truncate font-medium"
                  :class="row.installment.paidAt ? 'text-fg-muted' : ''"
                  >{{ row.debtName }}</span
                >
                <span
                  class="block text-[13px]"
                  :class="row.status === 'overdue' ? 'text-danger' : 'text-fg-muted'"
                >
                  {{ statusText(row) }}
                </span>
              </span>
              <span class="font-semibold" :class="row.installment.paidAt ? 'text-fg-muted' : ''">
                <MoneyText :kurus="row.installment.paidAmount ?? row.installment.amount" />
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
