<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import {
  formatTRMonth,
  shiftYearMonth,
  todayInIstanbul,
  toYearMonth,
  type YearMonth,
} from '@/domain/dates'

const model = defineModel<YearMonth>({ required: true })
const current = toYearMonth(todayInIstanbul())
const isCurrent = computed(() => model.value === current)
</script>

<template>
  <div class="flex items-center justify-between gap-2">
    <button
      type="button"
      class="grid size-10 place-items-center rounded-full hover:bg-slate-200/70 active:scale-95 dark:hover:bg-ink-800"
      aria-label="Önceki ay"
      @click="model = shiftYearMonth(model, -1)"
    >
      <ChevronLeft class="size-5" />
    </button>
    <button
      type="button"
      class="flex flex-col items-center"
      :aria-label="isCurrent ? undefined : 'Bu aya dön'"
      @click="model = current"
    >
      <span class="font-semibold">{{ formatTRMonth(model) }}</span>
      <span v-if="!isCurrent" class="text-xs text-brand-600 dark:text-brand-400">Bu aya dön</span>
    </button>
    <button
      type="button"
      class="grid size-10 place-items-center rounded-full hover:bg-slate-200/70 active:scale-95 dark:hover:bg-ink-800"
      aria-label="Sonraki ay"
      @click="model = shiftYearMonth(model, 1)"
    >
      <ChevronRight class="size-5" />
    </button>
  </div>
</template>
