<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
import MoneyText from '@/components/MoneyText.vue'
import { useDebtsStore } from '@/stores/debts'
import { useCashflowStore } from '@/stores/cashflow'
import { useCategoriesStore } from '@/stores/categories'
import { DEBT_TYPE_LABELS, summarizeDebt } from '@/domain/debt'
import { FREQUENCY_LABELS } from '@/domain/recurrence'
import { foldTR, searchRecords } from '@/domain/search'
import { todayInIstanbul } from '@/domain/dates'
import { errorMessage } from '@/data/errors'

const route = useRoute()
const router = useRouter()
const debts = useDebtsStore()
const cashflow = useCashflowStore()
const categories = useCategoriesStore()
const today = todayInIstanbul()

const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
// Sorgu URL'de tutulur (kayda girip geri gelince kaybolmasın); her harf geçmişe eklenmesin diye replace.
watch(query, (q) => {
  router.replace({ query: { ...route.query, q: q.trim() === '' ? undefined : q } })
})

const error = ref<string | null>(null)
async function load(force = false) {
  error.value = null
  try {
    await Promise.all([debts.load(force), cashflow.load(force), categories.load(force)])
  } catch (e) {
    error.value = errorMessage(e)
  }
}
const input = ref<HTMLInputElement>()
// autofocus SPA içinde gelinen sayfada çalışmaz; elle odaklanır.
onMounted(() => {
  input.value?.focus()
  load()
})

const ready = computed(() => debts.loaded && cashflow.loaded && categories.loaded)

const isEmptyQuery = computed(() => foldTR(query.value) === '')
const results = computed(() =>
  searchRecords(query.value, debts.debts, cashflow.items, categories.categories, today),
)
const hasResults = computed(() => results.value.debts.length + results.value.items.length > 0)
</script>

<template>
  <div class="space-y-6">
    <label class="relative block">
      <span class="sr-only">Ara</span>
      <Search
        class="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-fg-subtle"
        :stroke-width="1.75"
      />
      <input
        ref="input"
        v-model="query"
        type="search"
        class="field pl-11"
        placeholder="Borç ya da kayıt adı"
        autocomplete="off"
        enterkeyhint="search"
      />
    </label>

    <div v-if="error" class="error-box">
      <p>{{ error }}</p>
      <button type="button" class="link" @click="load(true)">Tekrar dene</button>
    </div>

    <p v-else-if="isEmptyQuery" class="text-sm text-fg-muted">Borç ya da kayıt adı yaz</p>
    <p v-else-if="!ready" class="text-sm text-fg-muted">Yükleniyor…</p>
    <p v-else-if="!hasResults" class="text-sm text-fg-muted">Sonuç yok</p>

    <template v-else>
      <section v-if="results.debts.length" class="space-y-2">
        <h2 class="section-title">Borçlar</h2>
        <ul class="list">
          <li v-for="{ debt, closed } in results.debts" :key="debt.id">
            <RouterLink
              :to="{ name: 'debt', params: { id: debt.id } }"
              class="flex items-center justify-between gap-3 py-3.5"
              :class="closed ? 'opacity-60' : ''"
            >
              <span class="min-w-0">
                <span class="block truncate font-medium">{{ debt.name }}</span>
                <span class="block truncate text-[13px] text-fg-muted">
                  {{ DEBT_TYPE_LABELS[debt.type]
                  }}<template v-if="debt.installments.length === 1"> · Tek ödeme</template>
                </span>
              </span>
              <span class="shrink-0 text-right text-sm">
                <template v-if="closed">{{ debt.isArchived ? 'Arşiv' : 'Kapandı' }}</template>
                <template v-else>
                  <MoneyText
                    :kurus="summarizeDebt(debt.installments, today).remaining"
                    class="text-[15px] font-semibold"
                  />
                  <span class="block text-xs text-fg-subtle">kalan</span>
                </template>
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section v-if="results.items.length" class="space-y-2">
        <h2 class="section-title">Gelir-Gider</h2>
        <ul class="list">
          <li v-for="{ item, categoryName } in results.items" :key="item.id">
            <RouterLink
              :to="{ name: 'cashflow-edit', params: { id: item.id } }"
              class="flex items-center justify-between gap-3 py-3.5"
              :class="item.isActive ? '' : 'opacity-60'"
            >
              <span class="min-w-0">
                <span class="block truncate font-medium">{{ item.name }}</span>
                <span class="block truncate text-[13px] text-fg-muted">
                  {{ item.kind === 'income' ? 'Gelir' : 'Gider'
                  }}<template v-if="categoryName"> · {{ categoryName }}</template> ·
                  {{ FREQUENCY_LABELS[item.rule.frequency] }}
                  <template v-if="!item.isActive"> · Pasif</template>
                </span>
              </span>
              <MoneyText :kurus="item.amount" class="shrink-0 font-semibold" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
