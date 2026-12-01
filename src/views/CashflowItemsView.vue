<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { Plus } from 'lucide-vue-next'
import HeaderAction from '@/components/HeaderAction.vue'
import MoneyText from '@/components/MoneyText.vue'
import { useCashflowStore } from '@/stores/cashflow'
import { useCategoriesStore } from '@/stores/categories'
import { describeRule } from '@/domain/recurrence'
import type { CashflowItem } from '@/domain/cashflow'
import { errorMessage } from '@/data/errors'

const store = useCashflowStore()
const categories = useCategoriesStore()
const router = useRouter()
const error = ref<string | null>(null)

onMounted(async () => {
  try {
    await Promise.all([store.load(), categories.load()])
  } catch (e) {
    error.value = errorMessage(e)
  }
})

const groups = computed(() => {
  const sort = (a: CashflowItem, b: CashflowItem) => a.name.localeCompare(b.name, 'tr')
  // Hızlı girilen harcamalar planlı kalemleri boğmasın: tek seferlikler ayrı, en yenisi üstte.
  const planned = store.items.filter((i) => i.rule.frequency !== 'once')
  const once = store.items
    .filter((i) => i.rule.frequency === 'once')
    .sort((a, b) => b.rule.startDate.localeCompare(a.rule.startDate) || sort(a, b))
  return [
    { title: 'Gelirler', items: planned.filter((i) => i.kind === 'income').sort(sort) },
    { title: 'Giderler', items: planned.filter((i) => i.kind === 'expense').sort(sort) },
    { title: 'Tek seferlik', items: once },
  ].filter((g) => g.items.length > 0)
})
</script>

<template>
  <HeaderAction :icon="Plus" label="Kayıt ekle" @click="router.push({ name: 'cashflow-new' })" />

  <div v-if="error" class="card text-sm text-red-600 dark:text-red-400">{{ error }}</div>
  <div v-else-if="!store.loaded" class="card h-40 animate-pulse" aria-busy="true" />
  <p v-else-if="groups.length === 0" class="card py-8 text-center text-sm text-slate-500">
    Henüz kayıt yok.
  </p>

  <div v-else class="space-y-5">
    <section v-for="g in groups" :key="g.title" class="space-y-2">
      <h2 class="section-title">{{ g.title }}</h2>
      <ul class="card divide-y divide-slate-100 !p-0 dark:divide-ink-800">
        <li v-for="item in g.items" :key="item.id">
          <RouterLink
            :to="{ name: 'cashflow-edit', params: { id: item.id } }"
            class="flex items-center gap-3 px-4 py-3"
            :class="item.isActive ? '' : 'opacity-50'"
          >
            <span
              class="size-2.5 shrink-0 rounded-full"
              :style="{
                backgroundColor:
                  (item.categoryId && categories.byId.get(item.categoryId)?.color) || '#94a3b8',
              }"
            />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium">{{ item.name }}</span>
              <span class="block truncate text-xs text-slate-500 dark:text-slate-400">
                {{ describeRule(item.rule) }}<template v-if="!item.isActive"> · pasif</template>
              </span>
            </span>
            <span class="text-sm font-semibold"><MoneyText :kurus="item.amount" /></span>
          </RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>
