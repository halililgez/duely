<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { parseBackup, restoreBackup } from '@/data/backup'
import {
  hasData,
  isBackupStale,
  LAST_BACKUP_KEY,
  reloadApp,
  saveBackupFile,
} from '@/data/backupFile'
import { errorMessage } from '@/data/errors'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const fileInput = ref<HTMLInputElement>()
const lastBackup = ref(localStorage.getItem(LAST_BACKUP_KEY))
const dataExists = ref(false)
const busy = ref(false)

const lastBackupText = computed(() =>
  lastBackup.value
    ? `Son yedek: ${new Date(lastBackup.value).toLocaleDateString('tr-TR', {
        dateStyle: 'long',
        timeZone: 'Europe/Istanbul',
      })}`
    : 'Henüz yedek alınmadı',
)
const stale = computed(() => dataExists.value && isBackupStale(lastBackup.value, new Date()))

onMounted(async () => {
  try {
    dataExists.value = await hasData()
  } catch (e) {
    ui.toast(errorMessage(e))
  }
})

async function exportData() {
  busy.value = true
  try {
    if (await saveBackupFile()) lastBackup.value = localStorage.getItem(LAST_BACKUP_KEY)
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    busy.value = false
  }
}

async function importData(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  busy.value = true
  try {
    const backup = parseBackup(await file.text())
    if (!window.confirm('Cihazdaki tüm veriler dosyadakiyle değiştirilecek. Devam edilsin mi?')) {
      return
    }
    await restoreBackup(backup)
    reloadApp()
  } catch (e) {
    ui.toast(errorMessage(e))
  } finally {
    // Aynı dosya tekrar seçilebilsin.
    input.value = ''
    busy.value = false
  }
}
</script>

<template>
  <section class="space-y-2">
    <h2 class="section-title">Yedek</h2>
    <div class="space-y-3 border-y border-line py-3.5">
      <p class="text-sm text-fg-muted">
        Veriler yalnızca bu cihazda durur. Ara sıra dışa aktarıp dosyayı başka bir yerde sakla.
      </p>
      <p v-if="stale" class="notice-warn text-sm">{{ lastBackupText }}. Şimdi dışa aktar.</p>
      <p v-else class="text-sm">{{ lastBackupText }}</p>
      <div class="grid grid-cols-2 gap-3">
        <button type="button" class="btn-primary" :disabled="busy" @click="exportData">
          Dışa aktar
        </button>
        <button type="button" class="btn-secondary" :disabled="busy" @click="fileInput?.click()">
          İçe aktar
        </button>
      </div>
      <input
        ref="fileInput"
        type="file"
        accept=".json,application/json,.txt,text/plain"
        class="hidden"
        @change="importData"
      />
    </div>
  </section>
</template>
