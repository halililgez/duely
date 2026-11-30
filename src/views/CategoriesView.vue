<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Check, Plus } from 'lucide-vue-next'
import BottomSheet from '@/components/BottomSheet.vue'
import HeaderAction from '@/components/HeaderAction.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { CATEGORY_COLORS, useCategoriesStore } from '@/stores/categories'
import { useUiStore } from '@/stores/ui'
import type { Category, CategoryKind } from '@/domain/cashflow'
import { errorMessage } from '@/data/errors'

const store = useCategoriesStore()
const ui = useUiStore()
const error = ref<string | null>(null)

onMounted(async () => {
  try {
    await store.load()
  } catch (e) {
    error.value = errorMessage(e)
  }
})

const KIND_LABELS: Record<CategoryKind, string> = {
  income: 'Gelir',
  expense: 'Gider',
  both: 'İkisi de',
}
const kinds = [
  { value: 'expense', label: 'Gider' },
  { value: 'income', label: 'Gelir' },
  { value: 'both', label: 'İkisi de' },
] as const

const sheetOpen = ref(false)
const saving = ref(false)
const edit = reactive({
  id: undefined as string | undefined,
  name: '',
  color: CATEGORY_COLORS[0]!,
  kind: 'expense' as CategoryKind,
  sortOrder: 0,
})

function open(c?: Category) {
  Object.assign(
    edit,
    c
      ? { ...c }
      : {
          id: undefined,
          name: '',
          color: CATEGORY_COLORS[store.categories.length % CATEGORY_COLORS.length],
          kind: 'expense',
          sortOrder: store.categories.length,
        },
  )
  sheetOpen.value = true
}

const nameError = computed(() => (edit.name.trim() === '' ? 'Bir ad gir.' : null))

async function save() {
  if (nameError.value || saving.value) return
  saving.value = true
  try {
    await store.save({ ...edit })
    sheetOpen.value = false
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!edit.id) return
  if (!window.confirm(`"${edit.name}" silinsin mi? Bu kategorideki kayıtlar kategorisiz kalır.`)) {
    return
  }
  try {
    await store.remove(edit.id)
    sheetOpen.value = false
  } catch (e) {
    ui.toast(errorMessage(e))
  }
}

async function addSuggested() {
  try {
    await store.addSuggested()
  } catch (e) {
    ui.toast(errorMessage(e))
  }
}
</script>

<template>
  <HeaderAction :icon="Plus" label="Kategori ekle" @click="open()" />

  <div v-if="error" class="card text-sm text-red-600 dark:text-red-400">{{ error }}</div>
  <div v-else-if="!store.loaded" class="card h-40 animate-pulse" aria-busy="true" />

  <div v-else class="space-y-4">
    <div v-if="store.categories.length === 0" class="card space-y-3 py-8 text-center">
      <p class="font-medium">Henüz kategori yok</p>
      <button type="button" class="btn-primary" @click="addSuggested">
        Önerilen kategorileri ekle
      </button>
      <button type="button" class="btn-secondary" @click="open()">Kendim ekleyeceğim</button>
    </div>

    <ul v-else class="card divide-y divide-slate-100 !p-0 dark:divide-ink-800">
      <li v-for="c in store.categories" :key="c.id">
        <button
          type="button"
          class="flex w-full items-center gap-3 px-4 py-3 text-left"
          @click="open(c)"
        >
          <span class="size-4 rounded-full" :style="{ backgroundColor: c.color }" />
          <span class="flex-1 text-sm font-medium">{{ c.name }}</span>
          <span class="text-xs text-slate-500 dark:text-slate-400">{{ KIND_LABELS[c.kind] }}</span>
        </button>
      </li>
    </ul>
  </div>

  <BottomSheet v-model:open="sheetOpen" :title="edit.id ? 'Kategoriyi düzenle' : 'Yeni kategori'">
    <form class="space-y-4" novalidate @submit.prevent="save">
      <label class="block">
        <span class="field-label">Ad</span>
        <input v-model="edit.name" class="field" maxlength="50" />
      </label>
      <SegmentedControl v-model="edit.kind" :options="kinds" label="Kullanım" />
      <div>
        <span class="field-label">Renk</span>
        <div class="grid grid-cols-6 gap-2">
          <button
            v-for="color in CATEGORY_COLORS"
            :key="color"
            type="button"
            class="grid aspect-square place-items-center rounded-full text-white"
            :style="{ backgroundColor: color }"
            :aria-label="`Renk ${color}`"
            :aria-pressed="edit.color === color"
            @click="edit.color = color"
          >
            <Check v-if="edit.color === color" class="size-5" :stroke-width="3" />
          </button>
        </div>
      </div>
      <button type="submit" class="btn-primary" :disabled="!!nameError || saving">
        {{ saving ? 'Kaydediliyor…' : 'Kaydet' }}
      </button>
      <button
        v-if="edit.id"
        type="button"
        class="btn-secondary !text-red-600 dark:!text-red-400"
        @click="remove"
      >
        Sil
      </button>
    </form>
  </BottomSheet>
</template>
