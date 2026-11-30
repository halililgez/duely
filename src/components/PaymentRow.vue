<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { Check } from 'lucide-vue-next'
import MoneyText from '@/components/MoneyText.vue'
import { useDebtsStore } from '@/stores/debts'
import { useCashflowStore } from '@/stores/cashflow'
import { useUiStore } from '@/stores/ui'
import type { CalendarEntry } from '@/domain/calendar'
import { formatTRDate, todayInIstanbul, toYearMonth } from '@/domain/dates'
import { errorMessage } from '@/data/errors'
import { confirmUnpay } from './confirmUnpay'

const props = defineProps<{ entry: CalendarEntry }>()
/** İşaret değiştirilmeden hemen önce, satırın anahtarıyla */
const emit = defineEmits<{ toggled: [key: string] }>()

const debts = useDebtsStore()
const cashflow = useCashflowStore()
const ui = useUiStore()
const today = todayInIstanbul()
const busy = ref(false)

const settled = computed(() => !!props.entry.settledAt)
const overdue = computed(() => !settled.value && props.entry.dueDate < today)

const target = computed<RouteLocationRaw>(() =>
  props.entry.debtId
    ? { name: 'debt', params: { id: props.entry.debtId } }
    : { name: 'cashflow', query: { ay: toYearMonth(props.entry.dueDate) } },
)

async function toggle() {
  if (busy.value) return
  const { installment, occurrence } = props.entry
  if (installment && !confirmUnpay(props.entry.title, installment)) return
  if (!installment?.id && !occurrence) return
  // İşaret, store'u hemen günceller ve satır listeden düşebilir; önce haber ver ki liste satırı tutsun.
  emit('toggled', props.entry.key)
  busy.value = true
  try {
    if (installment?.id) {
      if (installment.paidAt) await debts.markUnpaid(installment.id)
      else await debts.markPaid(installment.id)
    } else if (occurrence) {
      await cashflow.toggleCompleted(occurrence)
    }
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <li class="flex items-center gap-3 px-4 py-3">
    <button
      type="button"
      class="grid size-8 shrink-0 place-items-center rounded-full border-2 transition-colors disabled:opacity-40"
      :class="
        settled
          ? 'border-brand-500 bg-brand-500 text-white'
          : overdue
            ? 'border-red-400'
            : 'border-slate-300 dark:border-ink-700'
      "
      :aria-label="settled ? `${entry.title}: işareti geri al` : `${entry.title}: ödendi işaretle`"
      :aria-pressed="settled"
      :disabled="busy"
      @click="toggle"
    >
      <Check v-if="settled" class="size-4" :stroke-width="3" />
    </button>
    <RouterLink :to="target" class="flex min-w-0 flex-1 items-center gap-3">
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-medium">{{ entry.title }}</span>
        <span
          class="block text-xs"
          :class="overdue ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'"
        >
          {{ formatTRDate(entry.dueDate) }}{{ entry.dueDate === today ? ' · bugün' : '' }}
          <template v-if="entry.source === 'installment'"> · taksit</template>
        </span>
      </span>
      <span class="text-sm font-semibold"><MoneyText :kurus="entry.amount" /></span>
    </RouterLink>
  </li>
</template>
