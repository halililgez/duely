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
  <section class="space-y-3" aria-label="Maaşa kadar">
    <template v-if="payday">
      <div>
        <p class="text-[13px] text-fg-muted">
          Maaşa kadar · {{ formatTRDate(payday) }} ({{ diffDays(today, payday) }} gün)
        </p>
        <p class="mt-1 text-[22px] font-semibold tracking-tight">
          <MoneyText :kurus="total" />
          <span class="text-[15px] font-normal tracking-normal text-fg-muted"> çıkacak</span>
        </p>
        <p v-if="overdue > 0" class="mt-1 text-sm font-medium text-danger">
          <MoneyText :kurus="overdue" /> gecikmiş
        </p>
      </div>

      <p v-if="items.length === 0" class="text-sm text-fg-muted">Maaşa kadar ödeme yok.</p>
      <template v-else>
        <button
          type="button"
          class="link flex items-center gap-1 text-sm"
          :aria-expanded="open"
          @click="open = !open"
        >
          {{ open ? 'Kalemleri gizle' : 'Kalemleri göster' }}
          <ChevronDown class="size-4 transition-transform" :class="open ? 'rotate-180' : ''" />
        </button>
        <ul v-if="open" class="list">
          <PaymentRow
            v-for="entry in items"
            :key="entry.key"
            :entry="entry"
            @toggled="touched.add($event)"
          />
        </ul>
      </template>
    </template>

    <p v-else class="text-sm text-fg-muted">
      Maaş günü bilinmiyor — Gelir-Gider'de maaşını
      <RouterLink :to="{ name: 'cashflow' }" class="link">'Maaş' kategorisiyle ekle</RouterLink>.
    </p>
  </section>
</template>
