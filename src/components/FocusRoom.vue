<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Button, Progress, Slider } from '@arco-design/web-vue'
import {
  IconFullscreen,
  IconFullscreenExit,
  IconLeft,
  IconMute,
  IconPause,
  IconPlayArrow,
  IconRefresh,
  IconRotateLeft,
  IconRotateRight,
  IconSettings,
  IconSound,
} from '@arco-design/web-vue/es/icon'
import AmbiencePanel from '@/components/AmbiencePanel.vue'
import BrandLogo from '@/components/BrandLogo.vue'
import { pauseAmbienceAudio, setAmbiencePlayback } from '@/composables/useAmbienceAudio'
import { useFocusScene } from '@/composables/useFocusScene'
import type { FocusStatus } from '@/composables/useFocusTimer'

const VOLUME_KEY = 'carrel.focus.volume'

const props = defineProps<{
  status: FocusStatus
  formattedTime: string
  totalSeconds: number
  remainingSeconds: number
}>()

const emit = defineEmits<{
  toggle: []
  exit: []
}>()

type SliderValue = number | [number, number]

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function loadVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_KEY)
    if (raw !== null) {
      const value = Number(raw)
      if (Number.isFinite(value)) return clamp(Math.round(value), 0, 100)
    }
  } catch {
    // Storage can be blocked; the default level still works.
  }
  return 70
}

function persistVolume(value: number): void {
  try {
    window.localStorage.setItem(VOLUME_KEY, String(value))
  } catch {
    // Persisting the preference is optional.
  }
}

const { currentScene } = useFocusScene()

const roomRef = ref<HTMLElement | null>(null)
const volume = ref(loadVolume())
const muted = ref(false)
const videoRef = ref<HTMLVideoElement | null>(null)
const primaryBtnRef = ref<InstanceType<typeof Button> | null>(null)
const ambienceBtnRef = ref<InstanceType<typeof Button> | null>(null)
const immersiveBtnRef = ref<InstanceType<typeof Button> | null>(null)
const isAmbienceOpen = ref(false)

/* 横屏模式：优先调用系统方向锁定；不支持的设备（如 iOS Safari）用 CSS 旋转模拟。 */
type LandscapeMode = 'none' | 'native' | 'simulated'
const landscapeMode = ref<LandscapeMode>('none')
const isLandscape = computed(() => landscapeMode.value !== 'none')
const isSimulatedLandscape = computed(() => landscapeMode.value === 'simulated')
let enteredLandscapeFullscreen = false

async function enterLandscape(): Promise<void> {
  if (isLandscape.value) return
  let fullscreenEntered = false
  try {
    if (
      !document.fullscreenElement &&
      typeof document.documentElement.requestFullscreen === 'function'
    ) {
      await document.documentElement.requestFullscreen()
      fullscreenEntered = true
    }
  } catch {
    fullscreenEntered = Boolean(document.fullscreenElement)
  }

  try {
    if (typeof screen.orientation?.lock !== 'function') throw new Error('orientation lock')
    await screen.orientation.lock('landscape')
    enteredLandscapeFullscreen = fullscreenEntered
    landscapeMode.value = 'native'
  } catch {
    // 设备不支持方向锁定：退出为锁定而请求的全屏，改用 CSS 旋转模拟横屏。
    if (fullscreenEntered && document.fullscreenElement) {
      try {
        await document.exitFullscreen()
      } catch {
        // 即使退出全屏失败，旋转模拟仍可用。
      }
    }
    landscapeMode.value = 'simulated'
  }
}

function exitLandscape(): void {
  if (landscapeMode.value === 'none') return
  const mode = landscapeMode.value
  landscapeMode.value = 'none'
  document.documentElement.classList.remove('carrel-sim-landscape')
  if (mode === 'native') {
    try {
      screen.orientation?.unlock?.()
    } catch {
      // 方向解锁失败不影响后续退出流程。
    }
    if (enteredLandscapeFullscreen && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {})
    }
    enteredLandscapeFullscreen = false
  }
}

function toggleLandscape(): void {
  if (isLandscape.value) {
    exitLandscape()
    return
  }
  void enterLandscape()
}

function onFullscreenChange(): void {
  // 用户通过系统手势退出全屏时，同步结束横屏状态。
  if (landscapeMode.value === 'native' && !document.fullscreenElement) {
    try {
      screen.orientation?.unlock?.()
    } catch {
      // Ignore unlock failures.
    }
    landscapeMode.value = 'none'
    enteredLandscapeFullscreen = false
  }
}

watch(landscapeMode, (mode) => {
  document.documentElement.classList.toggle('carrel-sim-landscape', mode === 'simulated')
})

function onViewportResize(): void {
  // 模拟横屏期间若设备已转为真实横屏（如 iOS 上用户手动横置手机），切回原生横屏布局。
  if (landscapeMode.value === 'simulated' && window.innerWidth > window.innerHeight) {
    landscapeMode.value = 'none'
    document.documentElement.classList.remove('carrel-sim-landscape')
  }
}

/* 沉浸模式：隐藏全部界面，只保留场景画面；移动指针或按 Esc 唤回退出按钮。 */
const IMMERSIVE_HINT_MS = 2400
const isImmersive = ref(false)
const immersiveHintVisible = ref(false)
let immersiveHintTimer: number | null = null

function clearImmersiveHintTimer(): void {
  if (immersiveHintTimer !== null) {
    window.clearTimeout(immersiveHintTimer)
    immersiveHintTimer = null
  }
}

function revealImmersiveHint(): void {
  if (!isImmersive.value) return
  immersiveHintVisible.value = true
  clearImmersiveHintTimer()
  immersiveHintTimer = window.setTimeout(() => {
    immersiveHintVisible.value = false
    immersiveHintTimer = null
  }, IMMERSIVE_HINT_MS)
}

function enterImmersive(): void {
  if (isImmersive.value) return
  isImmersive.value = true
  revealImmersiveHint()
  void nextTick(() => {
    roomRef.value?.focus({ preventScroll: true })
  })
}

function exitImmersive(): void {
  if (!isImmersive.value) return
  isImmersive.value = false
  clearImmersiveHintTimer()
  immersiveHintVisible.value = false
  void nextTick(() => focusControl(immersiveBtnRef.value))
}

function onImmersivePointerActivity(): void {
  revealImmersiveHint()
}

const progress = computed(() => {
  if (props.status === 'finished') return 1
  if (props.totalSeconds <= 0) return 0
  const elapsed = props.totalSeconds - props.remainingSeconds
  return clamp(elapsed / props.totalSeconds, 0, 1)
})
const progressPercent = computed(() => Math.round(progress.value * 100))

const isMuted = computed(() => muted.value || volume.value === 0)
const volumeTooltip = (value: number): string => `${value}%`

const primaryLabel = computed(() => {
  switch (props.status) {
    case 'running':
      return '暂停'
    case 'paused':
      return '继续专注'
    case 'finished':
      return '再来一轮'
    default:
      return '开始专注'
  }
})

const primaryIcon = computed<'pause' | 'play' | 'restart'>(() => {
  if (props.status === 'paused') return 'play'
  if (props.status === 'finished') return 'restart'
  return 'pause'
})

function focusControl(target: InstanceType<typeof Button> | null): void {
  const el = target?.$el
  if (el instanceof HTMLElement) el.focus({ preventScroll: true })
}

/* 场景视频只做画面背景，始终静音，不随音量滑杆出声。 */
function syncMedia(): void {
  const video = videoRef.value
  if (!video) return
  video.muted = true
  video.defaultMuted = true

  if (props.status !== 'running') {
    video.pause()
    return
  }
  void video.play().catch(() => {})
}

function nudgeVolume(current: number, event: KeyboardEvent): number | null {
  let next: number
  switch (event.key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      next = current - 1
      break
    case 'ArrowRight':
    case 'ArrowUp':
      next = current + 1
      break
    case 'PageDown':
      next = current - 10
      break
    case 'PageUp':
      next = current + 10
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = 100
      break
    default:
      return null
  }
  event.preventDefault()
  return clamp(next, 0, 100)
}

function onVolumeChange(value: SliderValue): void {
  const raw = Array.isArray(value) ? value[0] : value
  volume.value = clamp(Math.round(raw), 0, 100)
  if (volume.value > 0) muted.value = false
  persistVolume(volume.value)
}

function onVolumeKeydown(event: KeyboardEvent): void {
  const next = nudgeVolume(volume.value, event)
  if (next !== null) onVolumeChange(next)
}

function toggleMute(): void {
  muted.value = !muted.value
  if (!muted.value && volume.value === 0) {
    volume.value = 60
    persistVolume(volume.value)
  }
}

function openAmbience(): void {
  isAmbienceOpen.value = true
}

function closeAmbience(): void {
  isAmbienceOpen.value = false
  void nextTick(() => focusControl(ambienceBtnRef.value))
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  // The ambience panel handles Escape itself while open.
  if (isAmbienceOpen.value) return
  if (isImmersive.value) {
    exitImmersive()
    return
  }
  if (isLandscape.value) {
    exitLandscape()
    return
  }
  emit('exit')
}

function syncAmbience(): void {
  setAmbiencePlayback({
    playing: props.status === 'running',
    masterVolume: volume.value,
    muted: isMuted.value,
  })
}

watch(() => props.status, syncMedia, { flush: 'post' })
watch([volume, muted, () => props.status], syncAmbience, { flush: 'post' })

watch(
  () => props.status,
  (next) => {
    // Finishing the session should immediately reveal the completion state.
    if (next === 'finished' && isImmersive.value) exitImmersive()
  },
  { flush: 'post' },
)

watch(
  () => currentScene.value.id,
  () => {
    void nextTick(syncMedia)
  },
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', onViewportResize)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  syncMedia()
  syncAmbience()
  focusControl(primaryBtnRef.value)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', onViewportResize)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  clearImmersiveHintTimer()
  exitLandscape()
  document.documentElement.classList.remove('carrel-sim-landscape')
  pauseAmbienceAudio()
})
</script>

<template>
  <section
    ref="roomRef"
    class="focus-room"
    :class="[
      `is-${status}`,
      {
        'is-immersive': isImmersive,
        'is-landscape': isLandscape,
        'is-simulated-landscape': isSimulatedLandscape,
      },
    ]"
    tabindex="-1"
    aria-label="专注空间"
    @pointermove="onImmersivePointerActivity"
    @pointerdown="onImmersivePointerActivity"
  >
    <div class="room-backdrop" aria-hidden="true">
      <!-- 场景带 video 时播放视频，否则显示静态场景图 -->
      <Transition name="scene-swap">
        <div :key="currentScene.id" class="room-scene">
          <video
            v-if="currentScene.video"
            ref="videoRef"
            class="room-video"
            :src="currentScene.video"
            :poster="currentScene.image"
            autoplay
            muted
            loop
            playsinline
            preload="auto"
          />
          <img
            v-else
            class="room-video room-fallback"
            :src="currentScene.image"
            :style="{ objectPosition: currentScene.position }"
            alt=""
          />
        </div>
      </Transition>
    </div>

    <header
      class="room-header"
      :inert="isImmersive"
      :aria-hidden="isImmersive || undefined"
    >
      <div class="room-header-main">
        <BrandLogo class="room-brand" @click.prevent="emit('exit')" />
        <div class="room-scene-now" :title="`${currentScene.name} · ${currentScene.meta}`">
          <img class="room-scene-thumb" :src="currentScene.image" alt="" />
          <span class="room-scene-name">{{ currentScene.name }}</span>
          <span class="room-scene-meta">{{ currentScene.meta }}</span>
        </div>
      </div>
      <div class="room-header-actions">
        <Button
          size="small"
          type="secondary"
          class="room-landscape"
          :aria-label="isLandscape ? '退出横屏' : '横屏查看'"
          :aria-pressed="isLandscape"
          :title="isLandscape ? '竖屏' : '横屏'"
          @click="toggleLandscape"
        >
          <template #icon>
            <IconRotateLeft v-if="isLandscape" />
            <IconRotateRight v-else />
          </template>
          <span class="room-btn-label">{{ isLandscape ? '竖屏' : '横屏' }}</span>
        </Button>
        <Button
          ref="immersiveBtnRef"
          size="small"
          type="secondary"
          class="room-immersive"
          aria-label="进入沉浸模式"
          @click="enterImmersive"
        >
          <template #icon>
            <IconFullscreen />
          </template>
          <span class="room-btn-label">沉浸</span>
        </Button>
        <Button
          size="small"
          type="secondary"
          class="room-exit"
          aria-label="退出专注页"
          @click="emit('exit')"
        >
          <template #icon>
            <IconLeft />
          </template>
          <span class="room-btn-label">退出</span>
        </Button>
      </div>
    </header>

    <main class="room-stage" :inert="isImmersive" :aria-hidden="isImmersive || undefined">
      <div class="room-timer">
        <p class="room-time" role="timer" aria-live="off">{{ formattedTime }}</p>
        <Progress
          class="room-progress"
          :percent="progress"
          :show-text="false"
          :stroke-width="4"
          status="normal"
          role="progressbar"
          aria-label="专注进度"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="progressPercent"
        />
      </div>
    </main>

    <footer class="room-dock" :inert="isImmersive" :aria-hidden="isImmersive || undefined">
      <div class="sound-control">
        <Button
          shape="circle"
          type="secondary"
          class="dock-icon-btn"
          :aria-label="isMuted ? '取消静音' : '静音'"
          :aria-pressed="isMuted"
          @click="toggleMute"
        >
          <template #icon>
            <IconMute v-if="isMuted" />
            <IconSound v-else />
          </template>
        </Button>
        <Slider
          class="volume-slider"
          :model-value="volume"
          :min="0"
          :max="100"
          :step="1"
          :format-tooltip="volumeTooltip"
          aria-label="环境音量"
          @update:model-value="onVolumeChange"
          @keydown="onVolumeKeydown"
        />
        <span class="volume-value">{{ volume }}%</span>
      </div>

      <Button
        ref="ambienceBtnRef"
        shape="circle"
        type="secondary"
        class="dock-icon-btn ambience-btn"
        aria-label="环境设置"
        aria-haspopup="dialog"
        :aria-expanded="isAmbienceOpen"
        @click="openAmbience"
      >
        <template #icon>
          <IconSettings />
        </template>
      </Button>

      <Button
        ref="primaryBtnRef"
        type="primary"
        size="large"
        class="room-primary"
        @click="emit('toggle')"
      >
        <template #icon>
          <IconPause v-if="primaryIcon === 'pause'" />
          <IconPlayArrow v-else-if="primaryIcon === 'play'" />
          <IconRefresh v-else />
        </template>
        {{ primaryLabel }}
      </Button>
    </footer>

    <Transition name="immersive-hud">
      <div v-if="isImmersive" class="immersive-hud">
        <p class="immersive-time" role="timer" aria-live="off">{{ formattedTime }}</p>
        <Progress
          class="immersive-progress"
          :percent="progress"
          :show-text="false"
          :stroke-width="2"
          status="normal"
          aria-hidden="true"
        />
      </div>
    </Transition>

    <Transition name="immersive-fade">
      <Button
        v-if="isImmersive"
        size="small"
        type="secondary"
        class="immersive-exit"
        :class="{ 'is-revealed': immersiveHintVisible }"
        aria-label="退出沉浸模式"
        @click="exitImmersive"
      >
        <template #icon>
          <IconFullscreenExit />
        </template>
        退出沉浸
      </Button>
    </Transition>

    <Transition name="ambience" appear>
      <AmbiencePanel v-if="isAmbienceOpen" @close="closeAmbience" />
    </Transition>
  </section>
</template>

<style scoped>
.focus-room {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  isolation: isolate;
  color: var(--text-1);
}

.focus-room:focus {
  outline: none;
}

/* ---------- Backdrop ---------- */

.room-backdrop {
  position: absolute;
  inset: 0;
  z-index: -2;
  background: var(--bg);
}

.room-video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 47%;
}

.room-scene {
  position: absolute;
  inset: 0;
}

.room-fallback {
  filter: saturate(0.95) brightness(1.05);
  transform: scale(1.03);
  animation: room-drift 42s ease-in-out infinite alternate;
  will-change: transform;
}

.scene-swap-enter-active,
.scene-swap-leave-active {
  transition: opacity 0.4s ease;
}

.scene-swap-enter-active {
  z-index: 1;
}

.scene-swap-leave-active {
  z-index: 0;
}

.scene-swap-enter-from,
.scene-swap-leave-to {
  opacity: 0;
}

/* ---------- Header ---------- */

.room-header {
  position: relative;
  z-index: 2;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: calc(24px + env(safe-area-inset-top, 0px)) calc(32px + env(safe-area-inset-right, 0px)) 0
    calc(32px + env(safe-area-inset-left, 0px));
}

.room-header-main {
  display: flex;
  align-items: center;
  gap: 24px;
  min-width: 0;
  padding: 8px 16px;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-sm);
  background: rgba(16, 17, 20, 0.55);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}

.room-brand :deep(.brand-logo) {
  width: clamp(112px, 9.4vw, 144px);
}

.room-scene-now {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--text-1);
  font-size: var(--text-xs);
  line-height: 16px;
}

.room-scene-thumb {
  flex: none;
  width: 32px;
  height: 24px;
  border: 1px solid var(--line-2);
  border-radius: 4px;
  object-fit: cover;
}

.room-scene-name {
  flex: none;
  font-size: var(--text-sm);
  font-weight: var(--fw-medium);
  white-space: nowrap;
}

.room-scene-meta {
  overflow: hidden;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-header-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.room-exit.arco-btn,
.room-immersive.arco-btn,
.room-landscape.arco-btn {
  flex: none;
  border-color: var(--line-2);
  background: rgba(16, 17, 20, 0.55);
  color: var(--text-1);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}

.room-exit.arco-btn:hover,
.room-immersive.arco-btn:hover,
.room-landscape.arco-btn:hover {
  border-color: var(--line-3);
  background: rgba(16, 17, 20, 0.72);
  color: var(--text-1);
}

/* 横屏按钮仅在触屏 / 窄屏设备上出现，桌面端保持原有顶栏。 */
.room-landscape.arco-btn {
  display: none;
}

@media (max-width: 600px), (hover: none) and (pointer: coarse) {
  .room-landscape.arco-btn {
    display: inline-flex;
  }
}

.focus-room.is-landscape .room-landscape.arco-btn {
  display: inline-flex;
}

@media (orientation: landscape) and (max-height: 520px) {
  .focus-room:not(.is-landscape) .room-landscape.arco-btn {
    display: none;
  }
}

/* ---------- Immersive mode ---------- */

.room-header,
.room-stage,
.room-dock {
  transition: opacity 0.3s ease;
}

.is-immersive .room-header,
.is-immersive .room-stage,
.is-immersive .room-dock {
  opacity: 0;
  pointer-events: none;
}

.immersive-exit.arco-btn {
  position: absolute;
  top: calc(24px + env(safe-area-inset-top, 0px));
  right: calc(32px + env(safe-area-inset-right, 0px));
  z-index: 3;
  border-color: var(--line-2);
  background: rgba(16, 17, 20, 0.55);
  color: var(--text-1);
  opacity: 0;
  pointer-events: none;
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  transition:
    opacity 0.25s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.immersive-exit.arco-btn.is-revealed,
.immersive-exit.arco-btn:focus-visible {
  opacity: 1;
  pointer-events: auto;
}

.immersive-exit.arco-btn:hover {
  border-color: var(--line-3);
  background: rgba(16, 17, 20, 0.72);
  color: var(--text-1);
}

.immersive-fade-enter-active,
.immersive-fade-leave-active {
  transition: opacity 0.2s ease;
}

.immersive-fade-enter-from,
.immersive-fade-leave-to {
  opacity: 0;
}

/* Quiet countdown that stays in the corner while the rest of the HUD is hidden. */
.immersive-hud {
  position: absolute;
  right: calc(32px + env(safe-area-inset-right, 0px));
  bottom: calc(32px + env(safe-area-inset-bottom, 0px));
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-md);
  background: rgba(16, 17, 20, 0.42);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  pointer-events: none;
}

.immersive-time {
  color: var(--text-1);
  font-family: var(--font-sans);
  font-size: var(--text-lg);
  font-variant-numeric: tabular-nums;
  font-weight: var(--fw-medium);
  letter-spacing: -0.01em;
  line-height: 1;
}

.is-paused .immersive-time {
  color: var(--text-3);
}

.immersive-progress {
  width: 104px;
}

.immersive-progress :deep(.arco-progress-line) {
  background-color: rgba(255, 255, 255, 0.22);
}

.immersive-hud-enter-active,
.immersive-hud-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}

.immersive-hud-enter-from,
.immersive-hud-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

/* ---------- Stage ---------- */

.room-stage {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  min-height: 0;
  padding: 16px 24px clamp(48px, 12vh, 96px);
  text-align: center;
}

.room-timer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  width: min(400px, 100%);
  padding: 32px 24px;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-md);
  background: rgba(16, 17, 20, 0.64);
  -webkit-backdrop-filter: blur(20px) saturate(1.08);
  backdrop-filter: blur(20px) saturate(1.08);
}

.room-time {
  color: var(--text-1);
  font-family: var(--font-sans);
  font-size: var(--text-display);
  font-variant-numeric: tabular-nums;
  font-weight: var(--fw-semibold);
  letter-spacing: -0.02em;
  line-height: 1;
}

.is-paused .room-time {
  color: var(--text-3);
}

.is-finished .room-time {
  color: var(--complete);
}

.room-progress {
  width: 100%;
}

.room-progress :deep(.arco-progress-line) {
  background-color: rgba(255, 255, 255, 0.24);
}

/* ---------- Control dock ---------- */

.room-dock {
  position: relative;
  z-index: 2;
  display: flex;
  flex: none;
  align-items: center;
  gap: 16px;
  width: fit-content;
  max-width: min(600px, calc(100vw - 32px));
  margin: 0 auto 32px;
  padding: 16px;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-md);
  background: rgba(24, 26, 30, 0.78);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
}

.sound-control {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.dock-icon-btn.arco-btn {
  flex: none;
}

.room-dock .arco-btn,
.room-header .arco-btn,
.immersive-exit.arco-btn {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

.volume-slider {
  flex: 0 1 176px;
  width: 176px;
  min-width: 0;
}

.volume-value {
  flex: none;
  min-width: 40px;
  color: var(--text-3);
  font-family: var(--font-sans);
  font-size: var(--text-xs);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.room-primary.arco-btn {
  flex: none;
  min-width: 128px;
  height: 40px;
  font-size: var(--text-sm);
  font-weight: var(--fw-medium);
}

/* ---------- Motion ---------- */

@keyframes room-drift {
  from {
    transform: scale(1.03) translate3d(0, 0, 0);
  }

  to {
    transform: scale(1.06) translate3d(-0.6%, -0.3%, 0);
  }
}

/* ---------- Responsive ---------- */

@media (max-width: 900px) {
  .room-scene-meta {
    display: none;
  }
}

@media (max-width: 600px) {
  .room-stage {
    padding: 16px 16px 32px;
  }

  .room-timer {
    gap: 16px;
    padding: 24px 16px;
  }

  .room-header {
    gap: 8px;
    padding: calc(16px + env(safe-area-inset-top, 0px)) calc(16px + env(safe-area-inset-right, 0px))
      0 calc(16px + env(safe-area-inset-left, 0px));
  }

  .room-btn-label {
    display: none;
  }

  .room-exit.arco-btn,
  .room-immersive.arco-btn,
  .room-landscape.arco-btn {
    width: 32px;
    height: 32px;
    padding: 0;
    border-radius: 50%;
  }

  /* 手机端隐藏文字后，Arco 图标自带的右侧间距会让图标在圆形按钮里偏左，需要清零。 */
  .room-exit.arco-btn :deep(.arco-btn-icon),
  .room-immersive.arco-btn :deep(.arco-btn-icon),
  .room-landscape.arco-btn :deep(.arco-btn-icon) {
    margin: 0;
  }

  .immersive-exit.arco-btn {
    top: calc(16px + env(safe-area-inset-top, 0px));
    right: calc(16px + env(safe-area-inset-right, 0px));
  }

  .immersive-hud {
    right: calc(16px + env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  }

  .room-header-main {
    gap: 16px;
  }

  .room-scene-thumb {
    display: none;
  }

  .room-brand :deep(.brand-logo) {
    width: 96px;
  }

  .room-dock {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    width: calc(
      100vw - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)
    );
    margin-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    padding: 16px;
  }

  .sound-control {
    grid-column: 1 / -1;
    gap: 8px;
    width: 100%;
  }

  .volume-slider {
    flex: 1 1 auto;
    width: auto;
  }

  .dock-icon-btn.arco-btn {
    width: 40px;
    height: 40px;
  }

  .ambience-btn {
    grid-column: 1;
  }

  .room-primary.arco-btn {
    grid-column: 2;
    width: 100%;
    min-width: 0;
  }
}

@media (max-width: 360px) {
  .room-scene-name {
    display: none;
  }
}

/* ---------- Simulated landscape (fallback when orientation lock is unavailable) ---------- */

.focus-room.is-simulated-landscape {
  inset: auto;
  top: 50%;
  left: 50%;
  width: 100vh;
  width: 100dvh;
  height: 100vw;
  height: 100dvw;
  transform: translate(-50%, -50%) rotate(90deg);
  transform-origin: center;
}

.focus-room.is-simulated-landscape .room-stage {
  padding-bottom: 16px;
}

.focus-room.is-simulated-landscape .room-timer {
  gap: 16px;
  padding: 16px 24px;
}

.focus-room.is-simulated-landscape .room-dock {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  width: min(536px, calc(100vh - 32px));
  width: min(536px, calc(100dvh - 32px));
  max-width: none;
  margin-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  padding: 12px 16px;
}

.focus-room.is-simulated-landscape .sound-control {
  flex: 1 1 auto;
  width: auto;
  min-width: 0;
}

.focus-room.is-simulated-landscape .volume-slider {
  flex: 1 1 auto;
  width: auto;
}

.focus-room.is-simulated-landscape .dock-icon-btn.arco-btn {
  width: 36px;
  height: 36px;
}

.focus-room.is-simulated-landscape .room-primary.arco-btn {
  flex: none;
  width: auto;
  min-width: 112px;
  height: 36px;
}

@media (max-height: 520px) and (orientation: landscape) {
  .room-header {
    padding-top: calc(16px + env(safe-area-inset-top, 0px));
  }

  .room-timer {
    gap: 16px;
    padding: 16px 24px;
  }

  .room-stage {
    padding-bottom: 16px;
  }

  /* 矮横屏优先保持单行控制条，避免两行布局挤压计时卡片 */
  .room-dock {
    display: flex;
    flex-wrap: nowrap;
    gap: 8px;
    width: min(
      536px,
      calc(100vw - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))
    );
    margin-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    padding: 12px 16px;
  }

  .sound-control {
    flex: 1 1 auto;
    width: auto;
    min-width: 0;
  }

  .volume-slider {
    flex: 1 1 auto;
    width: auto;
  }

  .dock-icon-btn.arco-btn {
    width: 36px;
    height: 36px;
  }

  .room-primary.arco-btn {
    flex: none;
    width: auto;
    min-width: 112px;
    height: 36px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .room-fallback {
    animation: none;
  }

  .scene-swap-enter-active,
  .scene-swap-leave-active {
    transition: none;
  }

  .room-header,
  .room-stage,
  .room-dock,
  .immersive-exit.arco-btn,
  .immersive-fade-enter-active,
  .immersive-fade-leave-active,
  .immersive-hud-enter-active,
  .immersive-hud-leave-active {
    transition: none;
  }
}
</style>
