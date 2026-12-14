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
  <div class="flex items-center gap-1">
    <button
      type="button"
      class="mr-auto flex min-h-10 flex-col items-start justify-center"
      :aria-label="isCurrent ? undefined : 'Bu aya dön'"
      @click="model = current"
    >
      <span class="text-[17px] font-semibold">{{ formatTRMonth(model) }}</span>
      <span v-if="!isCurrent" class="text-xs font-medium text-primary">Bu aya dön</span>
    </button>
    <button
      type="button"
      class="icon-btn text-fg"
      aria-label="Önceki ay"
      @click="model = shiftYearMonth(model, -1)"
    >
      <ChevronLeft class="size-5" :stroke-width="1.75" />
    </button>
    <button
      type="button"
      class="icon-btn text-fg"
      aria-label="Sonraki ay"
      @click="model = shiftYearMonth(model, 1)"
    >
      <ChevronRight class="size-5" :stroke-width="1.75" />
    </button>
  </div>
</template>
