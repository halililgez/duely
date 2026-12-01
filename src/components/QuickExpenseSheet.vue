<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue'
import BottomSheet from '@/components/BottomSheet.vue'
import CategoryPicker from '@/components/CategoryPicker.vue'
import MoneyInput from '@/components/MoneyInput.vue'
import { errorMessage } from '@/data/errors'
import { todayInIstanbul } from '@/domain/dates'
import { quickExpenseDraft, type QuickExpenseInput } from '@/domain/quickExpense'
import { useCashflowStore } from '@/stores/cashflow'
import { useCategoriesStore } from '@/stores/categories'
import { useUiStore } from '@/stores/ui'

const open = defineModel<boolean>('open', { required: true })

const cashflow = useCashflowStore()
const categories = useCategoriesStore()
const ui = useUiStore()

const form = reactive<QuickExpenseInput>(blank())
const today = ref(todayInIstanbul())
const error = ref<string | null>(null)
const saving = ref(false)

function blank(): QuickExpenseInput {
  return { amount: null, name: '', categoryId: null, date: todayInIstanbul() }
}

watch(open, async (value) => {
  if (!value) return
  Object.assign(form, blank())
  today.value = todayInIstanbul()
  error.value = null
  categories.load().catch(() => {})
  await nextTick()
  document.getElementById('quick-amount')?.focus()
})

async function save() {
  const check = quickExpenseDraft(form, categories.categories, todayInIstanbul())
  if ('error' in check) {
    error.value = check.error
    return
  }
  saving.value = true
  try {
    await cashflow.addQuickExpense({ ...form }, categories.categories)
    ui.toast('Harcama eklendi', 'success')
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    saving.value = false
    // Hata olsa da kapat: kalem kaydedilmiş olabilir, tekrar "Kaydet" çift kayıt üretmesin.
    open.value = false
  }
}
</script>

<template>
  <BottomSheet v-model:open="open" title="Harcama ekle">
    <form class="space-y-4" novalidate @submit.prevent="save">
      <label class="block">
        <span class="field-label">Tutar</span>
        <MoneyInput id="quick-amount" v-model="form.amount" :invalid="error === 'Tutarı gir.'" />
      </label>
      <label class="block">
        <span class="field-label">Ne için?</span>
        <input
          id="quick-name"
          v-model="form.name"
          type="text"
          class="field"
          placeholder="Ne için?"
          autocomplete="off"
        />
      </label>
      <div>
        <span class="field-label">Kategori</span>
        <CategoryPicker v-model="form.categoryId" kind="expense" />
      </div>
      <label class="block">
        <span class="field-label">Tarih</span>
        <input v-model="form.date" type="date" class="field" :max="today" />
      </label>
      <p v-if="error" class="text-sm text-red-600 dark:text-red-400">{{ error }}</p>
      <button type="submit" class="btn-primary w-full" :disabled="saving">Kaydet</button>
    </form>
  </BottomSheet>
</template>
