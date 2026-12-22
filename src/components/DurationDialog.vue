<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Button, Modal, Radio, RadioGroup, Slider } from '@arco-design/web-vue'
import { MAX_MINUTES, MIN_MINUTES, STEP_MINUTES, clampMinutes } from '@/composables/useFocusTimer'

const props = defineProps<{
  initialMinutes: number
}>()

const emit = defineEmits<{
  close: []
  confirm: [minutes: number]
}>()

const PRESET_MINUTES = [20, 25, 45, 60] as const

const draft = ref(clampMinutes(props.initialMinutes))
const activePreset = computed(() =>
  (PRESET_MINUTES as readonly number[]).includes(draft.value) ? draft.value : null,
)

const contentRef = ref<HTMLElement | null>(null)
let modalEl: HTMLElement | null = null

function selectPreset(value: string | number | boolean): void {
  if (typeof value === 'number') draft.value = clampMinutes(value)
}

function updateDraft(value: number | [number, number]): void {
  if (typeof value === 'number' && Number.isFinite(value)) draft.value = clampMinutes(value)
}

function onSliderKeydown(event: KeyboardEvent): void {
  let next: number
  switch (event.key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      next = draft.value - STEP_MINUTES
      break
    case 'ArrowRight':
    case 'ArrowUp':
      next = draft.value + STEP_MINUTES
      break
    case 'PageDown':
      next = draft.value - STEP_MINUTES * 3
      break
    case 'PageUp':
      next = draft.value + STEP_MINUTES * 3
      break
    case 'Home':
      next = MIN_MINUTES
      break
    case 'End':
      next = MAX_MINUTES
      break
    default:
      return
  }
  event.preventDefault()
  draft.value = clampMinutes(next)
}

const PRESET_NAV_KEYS = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']

function onPresetKeydown(event: KeyboardEvent): void {
  if (!PRESET_NAV_KEYS.includes(event.key)) return

  event.preventDefault()
  const current = (PRESET_MINUTES as readonly number[]).indexOf(draft.value)
  const delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
  const nextIndex =
    current === -1
      ? delta > 0
        ? 0
        : PRESET_MINUTES.length - 1
      : (current + delta + PRESET_MINUTES.length) % PRESET_MINUTES.length

  draft.value = PRESET_MINUTES[nextIndex]!
  void nextTick(() => {
    modalEl
      ?.querySelector<HTMLInputElement>('.arco-radio-button.arco-radio-checked input[type="radio"]')
      ?.focus()
  })
}

function confirm(): void {
  emit('confirm', clampMinutes(draft.value))
}

function focusableElements(): HTMLElement[] {
  if (!modalEl) return []
  const elements = Array.from(
    modalEl.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.offsetParent !== null)
  const radios = elements.filter(
    (element) => element instanceof HTMLInputElement && element.type === 'radio',
  )
  const tabStop = radios.find((radio) => (radio as HTMLInputElement).checked) ?? radios[0]
  return elements.filter((element) => !radios.includes(element) || element === tabStop)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Tab') return

  event.preventDefault()
  const items = focusableElements()
  if (items.length === 0) {
    modalEl?.focus()
    return
  }

  const index = items.indexOf(document.activeElement as HTMLElement)
  let nextIndex: number
  if (index === -1) {
    nextIndex = event.shiftKey ? items.length - 1 : 0
  } else {
    nextIndex = (index + (event.shiftKey ? -1 : 1) + items.length) % items.length
  }
  items[nextIndex]?.focus()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  void nextTick(() => {
    modalEl = contentRef.value?.closest<HTMLElement>('.carrel-duration') ?? null
    if (!modalEl) return

    const title = modalEl.querySelector<HTMLElement>('.arco-modal-title')
    if (title && !title.id) {
      title.id = 'carrel-duration-title'
      modalEl.setAttribute('aria-labelledby', title.id)
    }
    modalEl.setAttribute('role', 'dialog')
    modalEl.setAttribute('aria-modal', 'true')
    modalEl.setAttribute('tabindex', '-1')
    modalEl.focus({ preventScroll: true })
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Modal
    :visible="true"
    title="专注时长"
    width="min(400px, calc(100vw - 24px))"
    align-center
    title-align="start"
    modal-class="carrel-modal carrel-duration"
    @cancel="emit('close')"
  >
    <div ref="contentRef" class="duration-content">
      <div class="preset-control" @keydown="onPresetKeydown">
        <RadioGroup
          :model-value="activePreset ?? undefined"
          type="button"
          size="large"
          class="presets"
          aria-label="常用时长"
          @update:model-value="selectPreset"
        >
          <Radio v-for="minutes in PRESET_MINUTES" :key="minutes" :value="minutes">
            {{ minutes }} 分钟
          </Radio>
        </RadioGroup>
      </div>

      <div class="custom-row">
        <Slider
          class="minutes-slider"
          :model-value="draft"
          :min="MIN_MINUTES"
          :max="MAX_MINUTES"
          :step="STEP_MINUTES"
          :format-tooltip="(value: number) => `${value} 分钟`"
          aria-label="自定义时长（分钟）"
          @update:model-value="updateDraft"
          @keydown="onSliderKeydown"
        />
        <span class="custom-value">{{ draft }} 分钟</span>
      </div>
    </div>

    <template #footer>
      <div class="duration-actions">
        <Button type="secondary" @click="emit('close')">取消</Button>
        <Button type="primary" @click="confirm">保存</Button>
      </div>
    </template>
  </Modal>
</template>

<style scoped>
.duration-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.presets {
  display: flex;
  width: 100%;
}

.presets :deep(.arco-radio-button) {
  flex: 1 1 0;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.presets :deep(.arco-radio-button-content) {
  padding: 0 4px;
  white-space: nowrap;
}

.custom-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.minutes-slider {
  flex: 1 1 auto;
  min-width: 0;
}

.custom-value {
  flex: none;
  min-width: 64px;
  color: var(--text-1);
  font-family: var(--font-sans);
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.duration-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.duration-actions .arco-btn {
  min-width: 80px;
  font-weight: var(--fw-medium);
}

@media (max-width: 480px) {
  .duration-actions {
    width: 100%;
  }

  .duration-actions .arco-btn {
    flex: 1 1 0;
  }
}
</style>
