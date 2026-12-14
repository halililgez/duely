<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import MoneyText from '@/components/MoneyText.vue'
import type { FlowMonth } from '@/domain/charts'
import { formatTRMonth, formatTRMonthShort, type YearMonth } from '@/domain/dates'

const props = defineProps<{ months: FlowMonth[]; current: YearMonth }>()

const H = 100
const selected = ref<YearMonth>(props.current)
watch(
  () => props.current,
  (v) => (selected.value = v),
)

const max = computed(() => Math.max(0, ...props.months.flatMap((m) => [m.income, m.outflow])))
const isEmpty = computed(() => max.value === 0)
const height = (v: number) => (max.value === 0 ? 0 : (v / max.value) * H)
const active = computed(() => props.months.find((m) => m.month === selected.value) ?? null)
</script>

<template>
  <section class="space-y-3 border-t border-line pt-5" aria-label="Aylık akış">
    <div class="flex items-center justify-between">
      <h2 class="section-title">Aylık akış</h2>
      <div class="flex gap-3 text-xs text-fg-muted">
        <span class="flex items-center gap-1.5"
          ><span class="size-2 rounded-[2px] bg-primary" />Gelir</span
        >
        <span class="flex items-center gap-1.5"
          ><span class="size-2 rounded-[2px] bg-fg-subtle" />Çıkış</span
        >
      </div>
    </div>

    <p v-if="isEmpty" class="text-sm text-fg-muted">Bu aylarda gelir ya da gider yok.</p>
    <template v-else>
      <div class="grid grid-cols-6 gap-1">
        <button
          v-for="m in months"
          :key="m.month"
          type="button"
          class="flex flex-col items-center gap-1 rounded-field py-1.5"
          :class="m.month === selected ? 'bg-surface-2' : ''"
          :aria-pressed="m.month === selected"
          :aria-label="formatTRMonth(m.month)"
          @click="selected = m.month"
        >
          <svg
            :viewBox="`0 0 24 ${H}`"
            class="h-24 w-6"
            preserveAspectRatio="none"
            role="img"
            :aria-label="`${formatTRMonth(m.month)} gelir ve çıkış`"
          >
            <rect
              x="1"
              :y="H - height(m.income)"
              width="10"
              :height="height(m.income)"
              rx="1.5"
              class="fill-primary"
            />
            <rect
              x="13"
              :y="H - height(m.outflow)"
              width="10"
              :height="height(m.outflow)"
              rx="1.5"
              class="fill-fg-subtle"
            />
          </svg>
          <span
            class="text-xs"
            :class="m.month === current ? 'font-semibold text-fg' : 'text-fg-muted'"
            >{{ formatTRMonthShort(m.month) }}</span
          >
        </button>
      </div>

      <p v-if="active" class="text-sm">
        <span class="font-medium">{{ formatTRMonth(active.month) }}:</span>
        Gelir <MoneyText :kurus="active.income" /> · Çıkış <MoneyText :kurus="active.outflow" /> ·
        Kalan
        <span
          data-test="leftover"
          class="font-semibold"
          :class="active.leftover < 0 ? 'text-red-600' : ''"
          ><MoneyText :kurus="active.leftover"
        /></span>
      </p>
    </template>
  </section>
</template>
