<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CategoryPicker from '@/components/CategoryPicker.vue'
import MoneyInput from '@/components/MoneyInput.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { useCashflowStore } from '@/stores/cashflow'
import { useCategoriesStore } from '@/stores/categories'
import { useUiStore } from '@/stores/ui'
import type { CashflowKind } from '@/domain/cashflow'
import { dayOfWeek, formatTRDate, parseIso, todayInIstanbul } from '@/domain/dates'
import type { Kurus } from '@/domain/money'
import {
  describeRule,
  MONTH_LABELS,
  nextOccurrences,
  validateRule,
  WEEKDAY_LABELS,
  type Frequency,
  type RecurrenceRule,
} from '@/domain/recurrence'
import { errorMessage } from '@/data/errors'

const props = defineProps<{ id?: string }>()
const store = useCashflowStore()
const categories = useCategoriesStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()
const today = todayInIstanbul()

const isEdit = computed(() => !!props.id)
const loadError = ref<string | null>(null)
const submitted = ref(false)
const saving = ref(false)

const form = reactive({
  kind: (route.query.tur === 'income' ? 'income' : 'expense') as CashflowKind,
  name: '',
  amount: null as Kurus | null,
  categoryId: null as string | null,
  frequency: 'monthly' as Frequency,
  interval: 1 as number | null,
  dayOfMonth: parseIso(today).day as number | null,
  dayOfWeek: dayOfWeek(today),
  monthOfYear: parseIso(today).month,
  startDate: today,
  hasEnd: false,
  endDate: '',
  isActive: true,
  notes: '',
})

// Gün/ay alanları elle değiştirilmediyse başlangıç tarihini izlesin.
const scheduleTouched = ref(false)
watch(
  () => form.startDate,
  (date) => {
    if (scheduleTouched.value || !date) return
    try {
      const p = parseIso(date)
      form.dayOfMonth = p.day
      form.monthOfYear = p.month
      form.dayOfWeek = dayOfWeek(date)
    } catch {
      /* geçersiz tarih */
    }
  },
)

// Tür değişince seçili kategori o türe uymuyorsa temizle.
watch(
  () => form.kind,
  (kind) => {
    const c = form.categoryId ? categories.byId.get(form.categoryId) : null
    if (c && c.kind !== 'both' && c.kind !== kind) form.categoryId = null
  },
)

onMounted(async () => {
  try {
    await Promise.all([store.load(), categories.load()])
    if (!props.id) return
    const item = store.itemById(props.id)
    if (!item) {
      loadError.value = 'Kayıt bulunamadı.'
      return
    }
    const start = parseIso(item.rule.startDate)
    Object.assign(form, {
      kind: item.kind,
      name: item.name,
      amount: item.amount,
      categoryId: item.categoryId,
      frequency: item.rule.frequency,
      interval: item.rule.interval,
      dayOfMonth: item.rule.dayOfMonth ?? start.day,
      dayOfWeek: item.rule.dayOfWeek ?? dayOfWeek(item.rule.startDate),
      monthOfYear: item.rule.monthOfYear ?? start.month,
      startDate: item.rule.startDate,
      hasEnd: item.rule.endDate !== null,
      endDate: item.rule.endDate ?? '',
      isActive: item.isActive,
      notes: item.notes ?? '',
    })
    scheduleTouched.value = true
  } catch (e) {
    loadError.value = errorMessage(e)
  }
})

const rule = computed<RecurrenceRule | { error: string }>(() => {
  if (!form.startDate) return { error: 'Başlangıç tarihini seç.' }
  const r: RecurrenceRule = {
    frequency: form.frequency,
    interval: form.frequency === 'once' ? 1 : (form.interval ?? 0),
    startDate: form.startDate,
    endDate: form.frequency !== 'once' && form.hasEnd ? form.endDate || null : null,
    dayOfMonth:
      form.frequency === 'monthly' || form.frequency === 'yearly' ? form.dayOfMonth : null,
    dayOfWeek: form.frequency === 'weekly' ? form.dayOfWeek : null,
    monthOfYear: form.frequency === 'yearly' ? form.monthOfYear : null,
  }
  if (form.frequency !== 'once' && form.hasEnd && !form.endDate) {
    return { error: 'Bitiş tarihini seç.' }
  }
  try {
    validateRule(r)
    return r
  } catch (e) {
    return { error: errorMessage(e) }
  }
})

const preview = computed(() => {
  const r = rule.value
  if ('error' in r) return null
  return {
    text: describeRule(r),
    dates: nextOccurrences(r, r.startDate > today ? r.startDate : today, 4),
  }
})

const errors = computed(() => ({
  name: form.name.trim() === '' ? 'Bir ad gir.' : null,
  amount: !form.amount || form.amount <= 0 ? 'Tutarı gir.' : null,
  rule: 'error' in rule.value ? rule.value.error : null,
}))
const isValid = computed(() => Object.values(errors.value).every((e) => e === null))

async function submit() {
  submitted.value = true
  const r = rule.value
  if (!isValid.value || 'error' in r || saving.value) return
  saving.value = true
  try {
    await store.saveItem({
      id: props.id,
      kind: form.kind,
      name: form.name,
      amount: form.amount!,
      categoryId: form.categoryId,
      rule: r,
      isActive: form.isActive,
      notes: form.notes || null,
    })
    ui.toast(isEdit.value ? 'Kayıt güncellendi' : 'Kayıt eklendi', 'info')
    if (window.history.state?.back) router.back()
    else await router.replace({ name: 'cashflow' })
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!props.id) return
  if (!window.confirm(`"${form.name}" ve tüm geçmiş işaretleri kalıcı olarak silinsin mi?`)) return
  try {
    await store.removeItem(props.id)
    ui.toast('Kayıt silindi', 'info')
    await router.replace({ name: 'cashflow' })
  } catch (e) {
    ui.toast(errorMessage(e))
  }
}

const kinds = [
  { value: 'expense', label: 'Gider' },
  { value: 'income', label: 'Gelir' },
] as const
const frequencies = [
  { value: 'once', label: 'Tek sefer' },
  { value: 'weekly', label: 'Haftalık' },
  { value: 'monthly', label: 'Aylık' },
  { value: 'yearly', label: 'Yıllık' },
] as const
const unit = computed(
  () => ({ once: '', weekly: 'haftada', monthly: 'ayda', yearly: 'yılda' })[form.frequency],
)
</script>

<template>
  <div v-if="loadError" class="card text-sm text-red-600 dark:text-red-400">{{ loadError }}</div>

  <form v-else class="space-y-5" novalidate @submit.prevent="submit">
    <SegmentedControl v-model="form.kind" :options="kinds" label="Tür" />

    <section class="card space-y-4">
      <label class="block">
        <span class="field-label">Ad</span>
        <input
          v-model="form.name"
          class="field"
          maxlength="100"
          :placeholder="form.kind === 'income' ? 'ör. Maaş, Kira geliri' : 'ör. Elektrik, Netflix'"
          :aria-invalid="submitted && !!errors.name"
        />
        <span v-if="submitted && errors.name" class="mt-1 block text-sm text-red-600">{{
          errors.name
        }}</span>
      </label>
      <label class="block">
        <span class="field-label">Tutar</span>
        <MoneyInput v-model="form.amount" :invalid="submitted && !!errors.amount" />
        <span v-if="submitted && errors.amount" class="mt-1 block text-sm text-red-600">{{
          errors.amount
        }}</span>
      </label>
      <div>
        <span class="field-label">Kategori</span>
        <CategoryPicker v-model="form.categoryId" :kind="form.kind" />
      </div>
    </section>

    <section class="card space-y-4">
      <SegmentedControl v-model="form.frequency" :options="frequencies" label="Tekrar" />

      <label class="block">
        <span class="field-label">{{ form.frequency === 'once' ? 'Tarih' : 'Başlangıç' }}</span>
        <input v-model="form.startDate" type="date" class="field" />
      </label>

      <template v-if="form.frequency !== 'once'">
        <label class="flex items-center gap-2 text-sm">
          <span class="font-medium">Her</span>
          <input
            v-model.number="form.interval"
            type="number"
            inputmode="numeric"
            min="1"
            max="52"
            class="field tabular !w-20 !py-2 text-center"
          />
          <span class="font-medium">{{ unit }} bir</span>
        </label>

        <label v-if="form.frequency === 'weekly'" class="block">
          <span class="field-label">Gün</span>
          <select v-model.number="form.dayOfWeek" class="field" @change="scheduleTouched = true">
            <option v-for="(d, i) in WEEKDAY_LABELS" :key="i" :value="i">{{ d }}</option>
          </select>
        </label>

        <div v-else class="grid grid-cols-2 gap-3">
          <label class="block">
            <span class="field-label">Ayın günü</span>
            <input
              v-model.number="form.dayOfMonth"
              type="number"
              inputmode="numeric"
              min="1"
              max="31"
              class="field tabular"
              @input="scheduleTouched = true"
            />
          </label>
          <label v-if="form.frequency === 'yearly'" class="block">
            <span class="field-label">Ay</span>
            <select
              v-model.number="form.monthOfYear"
              class="field"
              @change="scheduleTouched = true"
            >
              <option v-for="(m, i) in MONTH_LABELS" :key="i" :value="i + 1">{{ m }}</option>
            </select>
          </label>
        </div>

        <label class="flex items-center justify-between">
          <span class="text-sm font-medium">Bitiş tarihi var</span>
          <input v-model="form.hasEnd" type="checkbox" class="size-5 accent-brand-600" />
        </label>
        <label v-if="form.hasEnd" class="block">
          <span class="field-label">Bitiş (son tekrar dahil)</span>
          <input v-model="form.endDate" type="date" class="field" :min="form.startDate" />
        </label>
      </template>

      <div class="rounded-xl bg-slate-100 px-3 py-2.5 text-sm dark:bg-ink-800" aria-live="polite">
        <p v-if="errors.rule" class="text-red-600 dark:text-red-400">{{ errors.rule }}</p>
        <template v-else-if="preview">
          <p class="font-medium">{{ preview.text }}</p>
          <p class="mt-1 text-slate-500 dark:text-slate-400">
            {{
              preview.dates.length
                ? 'Sıradaki: ' + preview.dates.map(formatTRDate).join(' · ')
                : 'İleride tekrar yok'
            }}
          </p>
        </template>
      </div>
    </section>

    <section class="card space-y-4">
      <label v-if="isEdit" class="flex items-center justify-between">
        <span>
          <span class="block text-sm font-medium">Aktif</span>
          <span class="block text-xs text-slate-500 dark:text-slate-400"
            >Kapatırsan yeni tekrar oluşmaz, geçmiş korunur</span
          >
        </span>
        <input v-model="form.isActive" type="checkbox" class="size-5 accent-brand-600" />
      </label>
      <label class="block">
        <span class="field-label">Not <span class="text-slate-400">(isteğe bağlı)</span></span>
        <textarea v-model="form.notes" rows="2" maxlength="1000" class="field" />
      </label>
    </section>

    <button type="submit" class="btn-primary" :disabled="saving">
      {{ saving ? 'Kaydediliyor…' : isEdit ? 'Değişiklikleri kaydet' : 'Kaydet' }}
    </button>
    <button
      v-if="isEdit"
      type="button"
      class="btn-secondary !text-red-600 dark:!text-red-400"
      @click="remove"
    >
      Kaydı sil
    </button>
  </form>
</template>
