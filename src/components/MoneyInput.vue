<script setup lang="ts">
import { ref, watch } from 'vue'
import { parseTRAmount, type Kurus } from '@/domain/money'

/**
 * TL tutar girişi. Değer kuruş (tam sayı) olarak tutulur; kullanıcı "1.234,56" ya da "1234,5" yazabilir.
 * Odaktan çıkınca tr-TR biçimine getirilir.
 */
const model = defineModel<Kurus | null>({ required: true })
defineProps<{ id?: string; placeholder?: string; invalid?: boolean }>()

const text = ref(format(model.value))
let lastEmitted: Kurus | null = model.value

function format(value: Kurus | null): string {
  if (value === null) return ''
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value / 100)
}

function onInput() {
  const parsed = text.value.trim() === '' ? null : parseTRAmount(text.value)
  lastEmitted = parsed
  model.value = parsed
}

function onBlur() {
  if (model.value !== null) text.value = format(model.value)
}

// Dışarıdan değer değişirse (ör. form ön-doldurma) metni güncelle.
watch(model, (value) => {
  if (value !== lastEmitted) {
    lastEmitted = value
    text.value = format(value)
  }
})
</script>

<template>
  <div class="relative">
    <span
      class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
      >₺</span
    >
    <input
      :id="id"
      v-model="text"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      :placeholder="placeholder ?? '0,00'"
      :aria-invalid="invalid || (text.trim() !== '' && model === null)"
      class="field tabular pl-9"
      @input="onInput"
      @blur="onBlur"
    />
  </div>
</template>
