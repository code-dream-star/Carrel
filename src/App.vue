<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import { Button } from '@arco-design/web-vue'
import { IconFullscreen, IconPlayArrow, IconRefresh } from '@arco-design/web-vue/es/icon'
import BrandLogo from '@/components/BrandLogo.vue'
import DurationDialog from '@/components/DurationDialog.vue'
import FocusRoom from '@/components/FocusRoom.vue'
import SnowfallLayer from '@/components/SnowfallLayer.vue'
import { useFocusTimer, type FocusStatus } from '@/composables/useFocusTimer'
import { playCompleteChime, unlockCompleteChime } from '@/composables/useCompleteChime'
import snowMountain from '@/assets/images/scenes/snow-mountain.webp'
import snowMountainVideo from '@/assets/video/雪山景色.mp4'

const { totalSeconds, remainingSeconds, status, formattedTime, isRunning, toggle, setDuration } =
  useFocusTimer()

// 版本号统一展示完整格式，例如 v0.1.0。
const appVersion = __APP_VERSION__

const STATUS_TEXT: Record<FocusStatus, string> = {
  idle: '准备开始',
  running: '专注中',
  paused: '已暂停',
  finished: '已完成',
}

const PRIMARY_LABELS: Record<FocusStatus, string> = {
  idle: '开始专注',
  running: '回到专注',
  paused: '继续专注',
  finished: '再来一轮',
}

const titleText = computed(() =>
  status.value === 'finished' ? '这一轮，专注完成' : '属于你的专注小屋',
)
const hintText = computed(() => STATUS_TEXT[status.value])
const primaryLabel = computed(() => PRIMARY_LABELS[status.value])
const buttonIcon = computed<'enter' | 'play' | 'restart' | null>(() => {
  if (status.value === 'running') return 'enter'
  if (status.value === 'paused') return 'play'
  if (status.value === 'finished') return 'restart'
  return null
})

const timerAriaLabel = computed(() =>
  isRunning.value
    ? `专注进行中，剩余 ${formattedTime.value}`
    : `当前倒计时 ${formattedTime.value}，点击调整时长`,
)

/* A short chime marks the moment the countdown reaches zero. */
watch(status, (next, previous) => {
  if (next === 'finished' && previous !== 'finished') playCompleteChime()
})

/* Keep the browser tab in sync with the session. */
watchEffect(() => {
  if (status.value === 'running') {
    document.title = `${formattedTime.value} 专注中 · 知座`
  } else if (status.value === 'paused') {
    document.title = `${formattedTime.value} 已暂停 · 知座`
  } else if (status.value === 'finished') {
    document.title = '专注完成 · 知座'
  } else {
    document.title = '知座 Carrel · 属于你的专注小屋'
  }
})

/* Duration dialog. */
const isDialogOpen = ref(false)
const timerPanelRef = ref<HTMLButtonElement | null>(null)
const initialMinutes = computed(() => Math.round(totalSeconds.value / 60))

function openDurationDialog(): void {
  if (isRunning.value) return
  isDialogOpen.value = true
}

function restoreTimerFocus(): void {
  if (!document.activeElement || document.activeElement === document.body) {
    timerPanelRef.value?.focus()
  }
}

function closeDurationDialog(): void {
  isDialogOpen.value = false
  void nextTick(() => {
    restoreTimerFocus()
    window.requestAnimationFrame(restoreTimerFocus)
    // Overlay close animations can blur the trigger after the dialog unmounts.
    window.setTimeout(restoreTimerFocus, 350)
  })
}

function applyDuration(minutes: number): void {
  setDuration(minutes)
  closeDurationDialog()
}

/* Focus room view. */
const isRoomOpen = ref(false)
const primaryBtnRef = ref<InstanceType<typeof Button> | null>(null)
let exitFocusTimer: number | null = null

function focusPrimaryButton(): void {
  const el = primaryBtnRef.value?.$el
  if (el instanceof HTMLElement) el.focus({ preventScroll: true })
}

function handlePrimaryAction(): void {
  // 从专注页返回首页后，计时仍在进行，主按钮用于重新进入专注空间。
  if (status.value === 'running') {
    isRoomOpen.value = true
    return
  }
  unlockCompleteChime()
  toggle()
  if (isRunning.value) isRoomOpen.value = true
}

function exitRoom(): void {
  isRoomOpen.value = false
  if (exitFocusTimer !== null) window.clearTimeout(exitFocusTimer)
  // Wait for the home view to re-enter before handing focus back to its primary button.
  exitFocusTimer = window.setTimeout(() => {
    exitFocusTimer = null
    focusPrimaryButton()
  }, 480)
}

onBeforeUnmount(() => {
  if (exitFocusTimer !== null) window.clearTimeout(exitFocusTimer)
})
</script>

<template>
  <Transition name="view" mode="out-in">
    <div v-if="!isRoomOpen" key="home" class="site" :class="`is-${status}`">
      <div class="backdrop" aria-hidden="true">
        <video
          class="backdrop-image"
          :src="snowMountainVideo"
          :poster="snowMountain"
          autoplay
          muted
          loop
          playsinline
          preload="auto"
        ></video>
      </div>

      <SnowfallLayer />

      <header class="site-header">
        <BrandLogo />
      </header>

      <main class="focus-stage">
        <section class="focus-card" aria-label="知座专注计时器">
          <h1 class="card-title">{{ titleText }}</h1>

          <button
            ref="timerPanelRef"
            type="button"
            class="timer-panel"
            :class="{ 'is-locked': isRunning }"
            :disabled="isRunning"
            :aria-label="timerAriaLabel"
            @click="openDurationDialog"
          >
            <span class="timer-value" role="timer" aria-live="off">{{ formattedTime }}</span>
            <span class="timer-hint">{{ hintText }}</span>
          </button>

          <Button
            ref="primaryBtnRef"
            type="primary"
            size="large"
            long
            class="start-btn"
            @click="handlePrimaryAction"
          >
            <template v-if="buttonIcon" #icon>
              <IconFullscreen v-if="buttonIcon === 'enter'" />
              <IconRefresh v-else-if="buttonIcon === 'restart'" />
              <IconPlayArrow v-else />
            </template>
            {{ primaryLabel }}
          </Button>
        </section>
      </main>

      <footer class="site-footer">
        <span class="site-version">{{ appVersion }}</span>
      </footer>

      <DurationDialog
        v-if="isDialogOpen"
        :initial-minutes="initialMinutes"
        @close="closeDurationDialog"
        @confirm="applyDuration"
      />
    </div>

    <FocusRoom
      v-else
      key="room"
      :status="status"
      :formatted-time="formattedTime"
      :total-seconds="totalSeconds"
      :remaining-seconds="remainingSeconds"
      @toggle="toggle"
      @exit="exitRoom"
    />
  </Transition>
</template>

<style scoped>
.site {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100vh;
  min-height: 100svh;
  padding: 0 24px 48px;
  overflow-x: clip;
}

/* ---------- View transition ---------- */

.view-enter-active {
  transition:
    opacity 0.32s ease,
    transform 0.4s ease;
}

.view-leave-active {
  transition:
    opacity 0.24s ease,
    transform 0.24s ease;
}

.view-enter-from {
  opacity: 0;
  transform: scale(1.01);
}

.view-leave-to {
  opacity: 0;
}

/* ---------- Backdrop ---------- */

.backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  background: var(--bg);
}

.backdrop picture,
.backdrop-image {
  display: block;
  width: 100%;
  height: 100%;
}

.backdrop-image {
  object-fit: cover;
  object-position: center 50%;
}

/* ---------- Layout ---------- */

.site-header {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  width: min(440px, 100%);
  margin-top: 64px;
  animation: logo-in 0.5s ease both;
}

.site-header :deep(.brand) {
  color: #fff;
  filter: drop-shadow(0 1px 2px rgba(10, 12, 16, 0.28))
    drop-shadow(0 2px 14px rgba(10, 12, 16, 0.36));
}

.site-header :deep(.brand-logo) {
  width: clamp(128px, 11vw, 152px);
}

.focus-stage {
  position: relative;
  z-index: 3;
  width: min(440px, 100%);
  margin-top: 32px;
}

/* ---------- Focus card ---------- */

.focus-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 24px;
  padding: 32px;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-lg);
  background: rgba(22, 24, 28, 0.74);
  -webkit-backdrop-filter: blur(20px);
  backdrop-filter: blur(20px);
  animation: card-in 0.5s ease backwards;
}

.card-title {
  color: var(--text-1);
  font-size: var(--text-lg);
  font-weight: var(--fw-medium);
  line-height: 28px;
  text-align: center;
}

.timer-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 16px 0;
  border-radius: var(--radius-md);
  color: var(--text-1);
  text-align: center;
}

.timer-panel:not(:disabled):hover .timer-hint {
  color: var(--text-1);
}

.timer-panel:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
}

.timer-value {
  color: var(--text-1);
  font-family: var(--font-sans);
  font-size: var(--text-display);
  font-variant-numeric: tabular-nums;
  font-weight: var(--fw-semibold);
  letter-spacing: -0.02em;
  line-height: 1;
}

.is-finished .timer-value {
  color: var(--complete);
}

.timer-hint {
  color: var(--text-3);
  font-size: var(--text-xs);
  line-height: 16px;
}

.is-running .timer-hint {
  color: var(--accent);
}

.is-finished .timer-hint {
  color: var(--complete);
}

.start-btn.arco-btn {
  height: 40px;
  font-size: var(--text-sm);
  font-weight: var(--fw-medium);
}

.site-footer {
  position: relative;
  z-index: 3;
  margin-top: 24px;
  color: #fff;
  font-size: var(--text-xs);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  line-height: 16px;
  text-shadow: 0 1px 8px rgba(10, 12, 16, 0.55);
  user-select: none;
}

@media (min-width: 1024px) {
  .site-footer {
    margin-top: auto;
  }
}

/* ---------- Motion ---------- */

@keyframes logo-in {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(16px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ---------- Responsive ---------- */

@media (max-width: 1023px) {
  .site {
    justify-content: center;
    padding: 32px 24px;
  }

  .site-header {
    margin-top: 0;
  }

  .backdrop-image {
    object-position: 50% 50%;
  }
}

@media (max-width: 640px) {
  .site {
    padding: 24px 16px;
  }

  .focus-stage {
    margin-top: 24px;
  }

  .focus-card {
    gap: 16px;
    padding: 24px 16px;
  }
}

@media (max-height: 560px) and (orientation: landscape) {
  .site {
    justify-content: flex-start;
    padding: 16px 24px;
  }

  .focus-stage {
    margin-top: 16px;
  }

  .focus-card {
    gap: 16px;
    padding: 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .view-enter-active,
  .view-leave-active {
    transition: none;
  }

  .site-header,
  .focus-card {
    animation: none;
  }
}
</style>
