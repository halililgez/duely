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
  <section class="card space-y-3" aria-label="Aylık akış">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-semibold text-slate-500 dark:text-slate-400">Aylık akış</h2>
      <div class="flex gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span class="flex items-center gap-1"
          ><span class="size-2 rounded-sm bg-brand-500" />Gelir</span
        >
        <span class="flex items-center gap-1"
          ><span class="size-2 rounded-sm bg-slate-400 dark:bg-slate-500" />Çıkış</span
        >
      </div>
    </div>

    <p v-if="isEmpty" class="text-sm text-slate-500 dark:text-slate-400">
      Bu aylarda gelir ya da gider yok.
    </p>
    <template v-else>
      <div class="grid grid-cols-6 gap-1">
        <button
          v-for="m in months"
          :key="m.month"
          type="button"
          class="flex flex-col items-center gap-1 rounded-lg py-1"
          :class="m.month === selected ? 'bg-slate-100 dark:bg-ink-800' : ''"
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
              class="fill-brand-500"
            />
            <rect
              x="13"
              :y="H - height(m.outflow)"
              width="10"
              :height="height(m.outflow)"
              rx="1.5"
              class="fill-slate-400 dark:fill-slate-500"
            />
          </svg>
          <span
            class="text-xs"
            :class="
              m.month === current
                ? 'font-semibold text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            "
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
          :class="active.leftover < 0 ? 'text-red-600 dark:text-red-400' : ''"
          ><MoneyText :kurus="active.leftover"
        /></span>
      </p>
    </template>
  </section>
</template>
