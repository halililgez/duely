<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { CashflowKind } from '@/domain/cashflow'
import { useCategoriesStore } from '@/stores/categories'

const model = defineModel<string | null>({ required: true })
const props = defineProps<{ kind: CashflowKind }>()
const store = useCategoriesStore()
const options = computed(() => store.forKind(props.kind))
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <button
      type="button"
      class="rounded-full border px-3 py-1.5 text-sm"
      :class="
        model === null
          ? 'border-slate-500 bg-slate-500/10 font-medium'
          : 'border-slate-300 text-slate-500 dark:border-ink-700 dark:text-slate-400'
      "
      @click="model = null"
    >
      Kategorisiz
    </button>
    <button
      v-for="c in options"
      :key="c.id"
      type="button"
      class="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm"
      :class="model === c.id ? 'font-medium' : 'border-slate-300 dark:border-ink-700'"
      :style="
        model === c.id ? { borderColor: c.color, backgroundColor: `${c.color}1f` } : undefined
      "
      :aria-pressed="model === c.id"
      @click="model = c.id"
    >
      <span class="size-2.5 rounded-full" :style="{ backgroundColor: c.color }" />
      {{ c.name }}
    </button>
    <RouterLink
      :to="{ name: 'categories' }"
      class="rounded-full px-3 py-1.5 text-sm font-medium text-brand-600 dark:text-brand-400"
    >
      {{ options.length ? 'Düzenle' : '+ Kategori ekle' }}
    </RouterLink>
  </div>
</template>
