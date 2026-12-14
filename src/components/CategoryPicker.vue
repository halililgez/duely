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
      class="chip"
      :class="model === null ? 'chip-on' : ''"
      @click="model = null"
    >
      Kategorisiz
    </button>
    <button
      v-for="c in options"
      :key="c.id"
      type="button"
      class="chip flex items-center gap-2"
      :class="model === c.id ? 'chip-on' : ''"
      :aria-pressed="model === c.id"
      @click="model = c.id"
    >
      <span class="size-2.5 rounded-full" :style="{ backgroundColor: c.color }" />
      {{ c.name }}
    </button>
    <RouterLink :to="{ name: 'categories' }" class="link px-2 py-2 text-sm">
      {{ options.length ? 'Düzenle' : '+ Kategori ekle' }}
    </RouterLink>
  </div>
</template>
