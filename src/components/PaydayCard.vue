<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ChevronDown } from 'lucide-vue-next'
import MoneyText from '@/components/MoneyText.vue'
import PaymentRow from '@/components/PaymentRow.vue'
import { dueBefore, nextPayday, type CalendarEntry } from '@/domain/calendar'
import { diffDays, formatTRDate, type IsoDate } from '@/domain/dates'
import { sumKurus } from '@/domain/money'

const props = defineProps<{
  entries: readonly CalendarEntry[]
  today: IsoDate
  salaryIds: ReadonlySet<string>
}>()

const open = ref(false)
// Kartta işaretlenen satırlar listede kalır: yanlış dokunuş yerinde geri alınabilsin.
const touched = ref(new Set<string>())

const payday = computed(() => nextPayday(props.entries, props.today, props.salaryIds))
const items = computed(() =>
  payday.value ? dueBefore(props.entries, payday.value, touched.value) : [],
)
const unpaid = computed(() => items.value.filter((e) => !e.settledAt))
const total = computed(() => sumKurus(unpaid.value.map((e) => e.amount)))
const overdue = computed(() =>
  sumKurus(unpaid.value.filter((e) => e.dueDate < props.today).map((e) => e.amount)),
)
</script>

<template>
  <section class="card space-y-3" aria-label="Maaşa kadar">
    <template v-if="payday">
      <div>
        <p class="text-sm text-slate-500 dark:text-slate-400">
          Maaşa kadar · {{ formatTRDate(payday) }} ({{ diffDays(today, payday) }} gün)
        </p>
        <p class="mt-1 text-2xl font-bold">
          <MoneyText :kurus="total" />
          <span class="text-base font-medium text-slate-500 dark:text-slate-400"> çıkacak</span>
        </p>
        <p v-if="overdue > 0" class="mt-1 text-sm font-medium text-red-600 dark:text-red-400">
          <MoneyText :kurus="overdue" /> gecikmiş
        </p>
      </div>

      <p v-if="items.length === 0" class="text-sm text-slate-500 dark:text-slate-400">
        Maaşa kadar ödeme yok.
      </p>
      <template v-else>
        <button
          type="button"
          class="flex items-center gap-1 text-sm font-medium text-brand-600 dark:text-brand-400"
          :aria-expanded="open"
          @click="open = !open"
        >
          {{ open ? 'Kalemleri gizle' : 'Kalemleri göster' }}
          <ChevronDown class="size-4 transition-transform" :class="open ? 'rotate-180' : ''" />
        </button>
        <ul
          v-if="open"
          class="-mx-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-ink-800 dark:border-ink-800"
        >
          <PaymentRow
            v-for="entry in items"
            :key="entry.key"
            :entry="entry"
            @toggled="touched.add($event)"
          />
        </ul>
      </template>
    </template>

    <p v-else class="text-sm text-slate-500 dark:text-slate-400">
      Maaş günü bilinmiyor — Gelir-Gider'de maaşını
      <RouterLink :to="{ name: 'cashflow' }" class="font-medium text-brand-600 dark:text-brand-400"
        >'Maaş' kategorisiyle ekle</RouterLink
      >.
    </p>
  </section>
</template>
