<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Button,
  Col,
  Input,
  Modal,
  Radio,
  RadioGroup,
  Row,
  Slider,
  Switch,
  TabPane,
  Tabs,
  Tooltip,
  Typography,
} from '@arco-design/web-vue'
import { IconCheck, IconSearch, IconSwap } from '@arco-design/web-vue/es/icon'
import { isSceneAvailable, useFocusScene, type SceneId } from '@/composables/useFocusScene'
import { isSoundAvailable } from '@/composables/useAmbienceAudio'
import {
  ambienceState as state,
  CHANNEL_META,
  MUSIC_STYLE_IDS,
  MUSIC_STYLES,
  SOUND_CATEGORY,
  SOUND_GROUPS,
  SOUND_IDS,
  type AmbienceState,
  type MusicStyle,
  type SoundCategory,
  type SoundId,
} from '@/composables/useAmbienceMix'

type SliderValue = number | [number, number]

// 音乐模块暂未接入真实音频，先统一标记为「开发中」并禁用交互。
const isMusicAvailable = false

const emit = defineEmits<{
  close: []
}>()

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function resolveActiveGroup(mix: AmbienceState): SoundCategory {
  const activeId = SOUND_IDS.find((id) => mix.channels[id].enabled)
  return activeId ? SOUND_CATEGORY[activeId] : 'noise'
}

const activeGroup = ref<SoundCategory>(resolveActiveGroup(state.value))
// 已接入音频的声道排在前，开发中的声道置底。
const orderedGroups = SOUND_GROUPS.map((group) => ({
  ...group,
  ids: [
    ...group.ids.filter(isSoundAvailable),
    ...group.ids.filter((id) => !isSoundAvailable(id)),
  ],
}))
const rootRef = ref<HTMLElement | null>(null)
let modalEl: HTMLElement | null = null
const { scenes, currentId, currentScene, setScene } = useFocusScene()

const sceneQuery = ref('')
const filteredScenes = computed(() => {
  // 支持空格分隔多个关键词，全部命中才算匹配。
  const tokens = sceneQuery.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return scenes
  return scenes.filter((scene) => {
    const haystack = [scene.name, scene.meta, ...scene.keywords].join(' ').toLowerCase()
    return tokens.every((token) => haystack.includes(token))
  })
})
// 当前场景只在大卡里展示；下方网格列出其余场景，避免同一背景出现两次。
const showFeature = computed(() => filteredScenes.value.some((scene) => scene.id === currentId.value))
const gridScenes = computed(() => filteredScenes.value.filter((scene) => scene.id !== currentId.value))

function clearSceneQuery(): void {
  sceneQuery.value = ''
}

function selectScene(id: SceneId): void {
  setScene(id)
}

function formatVolume(value: number): string {
  return `${value}%`
}

function readSlider(value: SliderValue): number {
  const raw = Array.isArray(value) ? value[0] : value
  return clamp(Math.round(raw), 0, 100) || 0
}

function onMusicStyleChange(value: string | number | boolean): void {
  if (!isMusicAvailable) return
  if (typeof value === 'string' && (MUSIC_STYLE_IDS as string[]).includes(value)) {
    state.value.musicStyle = value as MusicStyle
  }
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

function setMusicVolume(value: SliderValue): void {
  if (!isMusicAvailable) return
  state.value.musicVolume = readSlider(value)
}

function onMusicVolumeKeydown(event: KeyboardEvent): void {
  if (!isMusicAvailable) return
  const next = nudgeVolume(state.value.musicVolume, event)
  if (next !== null) setMusicVolume(next)
}

function toggleShuffle(): void {
  if (!isMusicAvailable) return
  state.value.shuffle = !state.value.shuffle
}

function setChannelVolume(id: SoundId, value: SliderValue): void {
  if (!isSoundAvailable(id)) return
  const volume = readSlider(value)
  const channel = state.value.channels[id]
  channel.volume = volume
  channel.enabled = volume > 0
}

function onChannelVolumeKeydown(id: SoundId, event: KeyboardEvent): void {
  const next = nudgeVolume(state.value.channels[id].volume, event)
  if (next !== null) setChannelVolume(id, next)
}

function setChannelEnabled(id: SoundId, value: string | number | boolean): void {
  if (!isSoundAvailable(id)) return
  const channel = state.value.channels[id]
  const next = Boolean(value)
  if (channel.enabled === next) return
  channel.enabled = next
  if (next && channel.volume === 0) channel.volume = CHANNEL_META[id].base
}

function focusableElements(): HTMLElement[] {
  if (!modalEl) return []
  return Array.from(
    modalEl.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.offsetParent !== null)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key !== 'Tab') return

  event.preventDefault()
  const items = focusableElements()
  if (items.length === 0) {
    modalEl?.focus()
    return
  }
  const index = items.indexOf(document.activeElement as HTMLElement)
  const nextIndex =
    index === -1
      ? event.shiftKey
        ? items.length - 1
        : 0
      : (index + (event.shiftKey ? -1 : 1) + items.length) % items.length
  items[nextIndex]?.focus()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  void nextTick(() => {
    modalEl = rootRef.value?.closest<HTMLElement>('.carrel-ambience') ?? null
    if (!modalEl) return

    const title = modalEl.querySelector<HTMLElement>('.arco-modal-title')
    if (title && !title.id) {
      title.id = 'carrel-ambience-title'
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
    title="专注环境"
    width="min(920px, calc(100vw - 24px))"
    align-center
    title-align="start"
    modal-class="carrel-modal carrel-ambience"
    :esc-to-close="false"
    @cancel="emit('close')"
  >
    <div ref="rootRef" class="ambience-content">
      <Row :gutter="[32, 24]">
        <Col :xs="24" :md="10">
          <Typography.Text class="carrel-section-label">背景</Typography.Text>

          <div class="scene-search">
            <Input
              v-model="sceneQuery"
              allow-clear
              placeholder="搜索背景，如 雨夜、窗边、书桌"
              aria-label="搜索背景"
            >
              <template #prefix>
                <IconSearch />
              </template>
            </Input>
          </div>

          <div v-if="showFeature" class="scene-feature">
            <div class="scene-feature-media">
              <Transition name="feature-swap">
                <img
                  :key="currentScene.id"
                  class="scene-feature-img"
                  :src="currentScene.image"
                  alt=""
                  :style="{ objectPosition: currentScene.position }"
                />
              </Transition>
              <div class="scene-feature-info">
                <Typography.Text class="scene-feature-name">
                  {{ currentScene.name }}
                </Typography.Text>
                <IconCheck class="scene-feature-check" aria-hidden="true" />
                <Typography.Text class="scene-feature-meta">
                  {{ currentScene.meta }}
                </Typography.Text>
              </div>
            </div>
          </div>

          <div v-if="gridScenes.length > 0" class="scene-grid">
            <Row :gutter="[16, 16]">
              <Col v-for="scene in gridScenes" :key="scene.id" :span="12">
                <button
                  type="button"
                  class="scene-card"
                  :class="{ 'is-soon': !isSceneAvailable(scene) }"
                  :disabled="!isSceneAvailable(scene)"
                  :aria-label="
                    isSceneAvailable(scene)
                      ? '切换为「' + scene.name + '」背景'
                      : '「' + scene.name + '」背景开发中'
                  "
                  @click="selectScene(scene.id)"
                >
                  <img
                    class="scene-cover"
                    :src="scene.image"
                    :alt="scene.name"
                    :style="{ objectPosition: scene.position }"
                    loading="lazy"
                  />
                  <span class="scene-line">
                    <Typography.Text class="scene-name">{{ scene.name }}</Typography.Text>
                  </span>
                  <span v-if="!isSceneAvailable(scene)" class="scene-soon" aria-hidden="true">
                    <span class="soon-badge">开发中</span>
                  </span>
                </button>
              </Col>
            </Row>
          </div>
          <div v-else-if="filteredScenes.length === 0" class="scene-empty" role="status">
            <Typography.Text class="scene-empty-text">
              没有找到与「{{ sceneQuery.trim() }}」匹配的背景
            </Typography.Text>
            <Button size="small" type="text" @click="clearSceneQuery">清除搜索</Button>
          </div>
        </Col>

        <Col :xs="24" :md="14">
          <Typography.Text class="carrel-section-label">声音</Typography.Text>

          <div class="sound-block">
            <Typography.Text class="row-label">环境音</Typography.Text>

            <Tabs v-model:active-key="activeGroup" size="small" class="sound-tabs">
              <TabPane v-for="group in orderedGroups" :key="group.id" :title="group.label">
                <div class="channel-list">
                  <div
                    v-for="id in group.ids"
                    :key="id"
                    class="channel"
                    :class="{
                      'is-off': !state.channels[id].enabled,
                      'is-soon': !isSoundAvailable(id),
                    }"
                    :aria-disabled="!isSoundAvailable(id) || undefined"
                  >
                    <Tooltip
                      :content="CHANNEL_META[id].desc"
                      position="top"
                      mini
                      :content-style="{ maxWidth: '240px' }"
                    >
                      <span class="channel-name">{{ CHANNEL_META[id].label }}</span>
                    </Tooltip>
                    <Slider
                      :model-value="state.channels[id].volume"
                      :min="0"
                      :max="100"
                      :step="1"
                      :disabled="!isSoundAvailable(id)"
                      :format-tooltip="formatVolume"
                      :aria-label="CHANNEL_META[id].label + '音量'"
                      @update:model-value="setChannelVolume(id, $event)"
                      @keydown="onChannelVolumeKeydown(id, $event)"
                    />
                    <span class="channel-value" aria-hidden="true">
                      {{ state.channels[id].enabled ? state.channels[id].volume + '%' : '关' }}
                    </span>
                    <Switch
                      size="small"
                      :disabled="!isSoundAvailable(id)"
                      :model-value="state.channels[id].enabled"
                      :aria-label="CHANNEL_META[id].label + '开关'"
                      @update:model-value="setChannelEnabled(id, $event)"
                    />
                    <span v-if="!isSoundAvailable(id)" class="channel-soon">
                      <span class="soon-badge">开发中</span>
                    </span>
                  </div>
                </div>
              </TabPane>
            </Tabs>
          </div>

          <div class="sound-block">
            <Typography.Text class="row-label">音乐</Typography.Text>

            <div
              class="music-controls"
              :class="{ 'is-soon': !isMusicAvailable }"
              :aria-disabled="!isMusicAvailable || undefined"
            >
              <RadioGroup
                :model-value="state.musicStyle"
                type="button"
                size="small"
                class="style-group"
                aria-label="音乐风格"
                :disabled="!isMusicAvailable"
                @update:model-value="onMusicStyleChange"
              >
                <Radio v-for="style in MUSIC_STYLES" :key="style.id" :value="style.id">
                  {{ style.label }}
                </Radio>
              </RadioGroup>

              <div class="mix-row">
                <span class="mix-name">音乐音量</span>
                <Slider
                  :model-value="state.musicVolume"
                  :min="0"
                  :max="100"
                  :step="1"
                  :disabled="!isMusicAvailable"
                  :format-tooltip="formatVolume"
                  aria-label="音乐音量"
                  @update:model-value="setMusicVolume"
                  @keydown="onMusicVolumeKeydown"
                />
                <span class="mix-value" aria-hidden="true">{{ state.musicVolume }}%</span>
                <Button
                  shape="circle"
                  size="small"
                  :type="state.shuffle ? 'primary' : 'secondary'"
                  :disabled="!isMusicAvailable"
                  aria-label="随机播放"
                  :aria-pressed="state.shuffle"
                  @click="toggleShuffle"
                >
                  <template #icon>
                    <IconSwap />
                  </template>
                </Button>
              </div>

              <span v-if="!isMusicAvailable" class="music-soon" aria-hidden="true">
                <span class="soon-badge">开发中</span>
              </span>
            </div>
          </div>
        </Col>
      </Row>
    </div>

    <template #footer>
      <Button type="primary" class="ambience-done" @click="emit('close')">完成</Button>
    </template>
  </Modal>
</template>

<style scoped>
.ambience-content {
  min-width: 0;
}

.ambience-content .carrel-section-label {
  margin-bottom: 16px;
}

/* ---------- Current background ---------- */

.scene-search {
  margin-bottom: 16px;
}

.scene-search :deep(.arco-input-wrapper) {
  border-color: var(--line-2);
  background: var(--surface-1);
}

.scene-search :deep(.arco-input-wrapper:hover) {
  border-color: var(--line-3);
  background: var(--surface-1);
}

.scene-search :deep(.arco-input-wrapper.arco-input-focus) {
  border-color: var(--accent);
  background: var(--surface-1);
}

.scene-search :deep(.arco-input-prefix) {
  color: var(--text-3);
}

.scene-feature {
  overflow: hidden;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-sm);
  background: var(--surface-1);
}

.scene-feature-media {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: var(--surface-1);
}

.scene-feature-img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.feature-swap-enter-active,
.feature-swap-leave-active {
  transition: opacity 0.24s ease;
}

.feature-swap-enter-from,
.feature-swap-leave-to {
  opacity: 0;
}

.scene-feature-info {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  padding: 16px;
  background: rgba(18, 20, 24, 0.62);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}

.scene-feature-name {
  flex: none;
  color: var(--text-1);
  font-size: var(--text-sm);
  font-weight: var(--fw-medium);
  line-height: 20px;
}

.scene-feature-check {
  flex: none;
  align-self: center;
  color: var(--accent);
  font-size: var(--text-sm);
}

.scene-feature-meta {
  overflow: hidden;
  color: rgba(255, 255, 255, 0.8);
  font-size: var(--text-xs);
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------- Scene picker ---------- */

.scene-grid {
  margin-top: 16px;
}

.scene-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-sm);
  background: var(--surface-1);
  color: inherit;
  text-align: left;
  transition:
    border-color 0.16s ease,
    transform 0.2s ease;
}

.scene-card:disabled {
  cursor: not-allowed;
}

@media (hover: hover) {
  .scene-card:not(.is-soon):hover {
    border-color: var(--line-3);
    transform: scale(1.02);
  }

  .scene-card:not(.is-soon):hover .scene-cover {
    transform: scale(1.04);
  }
}

.scene-card.is-soon .scene-cover {
  opacity: 0.45;
}

.scene-card.is-soon .scene-name {
  color: var(--text-4);
}

.scene-soon {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 36px;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(24, 26, 29, 0.62);
  cursor: not-allowed;
}

.scene-card:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.scene-cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  pointer-events: none;
  transition: transform 0.24s ease;
}

.scene-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 16px;
}

.scene-name {
  overflow: hidden;
  color: var(--text-1);
  font-size: var(--text-sm);
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scene-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding: 32px 16px;
  border: 1px dashed var(--line-2);
  border-radius: var(--radius-sm);
  text-align: center;
}

.scene-empty-text {
  color: var(--text-3);
  font-size: var(--text-sm);
  line-height: 20px;
  overflow-wrap: anywhere;
}

/* ---------- Sound ---------- */

.sound-block {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sound-block + .sound-block {
  margin-top: 24px;
}

.row-label {
  color: var(--text-1);
  font-size: var(--text-sm);
  font-weight: var(--fw-medium);
  line-height: 20px;
}

.music-controls {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.music-soon {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  background: rgba(24, 26, 29, 0.62);
  cursor: not-allowed;
}

.style-group {
  display: flex;
  width: 100%;
}

.style-group :deep(.arco-radio-button) {
  flex: 1 1 0;
  min-width: 0;
  text-align: center;
}

.style-group :deep(.arco-radio-button-content) {
  padding: 0 8px;
  white-space: nowrap;
}

.mix-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr) 40px 32px;
  column-gap: 16px;
  align-items: center;
  min-height: 32px;
}

.mix-name {
  overflow: hidden;
  color: var(--text-2);
  font-size: var(--text-sm);
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mix-value {
  color: var(--text-3);
  font-size: var(--text-xs);
  font-variant-numeric: tabular-nums;
  line-height: 1;
  text-align: right;
}

.sound-tabs {
  min-width: 0;
}

.sound-tabs :deep(.arco-tabs-nav) {
  margin-bottom: 0;
}

.sound-tabs :deep(.arco-tabs-content) {
  padding-top: 16px;
}

.channel-list {
  display: flex;
  flex-direction: column;
}

.channel {
  position: relative;
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) 40px 32px;
  column-gap: 16px;
  align-items: center;
  min-height: 32px;
}

.channel.is-soon {
  cursor: not-allowed;
}

.channel.is-soon .channel-name {
  color: var(--text-4);
}

.channel.is-soon :deep(.arco-slider),
.channel.is-soon :deep(.arco-switch) {
  opacity: 0.28;
}

.channel-soon {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 112px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  background: rgba(24, 26, 29, 0.62);
  cursor: not-allowed;
}

.soon-badge {
  padding: 0 8px;
  border: 1px solid var(--line-2);
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--text-3);
  font-size: var(--text-xs);
  line-height: 20px;
}

.channel-name {
  overflow: hidden;
  color: var(--text-2);
  font-size: var(--text-sm);
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.channel.is-off .channel-name {
  color: var(--text-3);
}

.channel-value {
  color: var(--text-3);
  font-size: var(--text-xs);
  font-variant-numeric: tabular-nums;
  line-height: 1;
  text-align: right;
}

.channel.is-off .channel-value {
  color: var(--text-4);
}

.channel.is-off :deep(.arco-slider) {
  opacity: 0.45;
}

.ambience-done.arco-btn {
  min-width: 80px;
  font-weight: var(--fw-medium);
}

@media (max-width: 720px) {
  .ambience-content .carrel-section-label {
    margin-bottom: 8px;
  }

  .ambience-done.arco-btn {
    width: 100%;
  }
}

@media (max-width: 360px) {
  .channel {
    grid-template-columns: 80px minmax(0, 1fr) 40px 32px;
    column-gap: 8px;
  }

  .channel-soon {
    left: 88px;
  }

  .mix-row {
    gap: 8px;
  }

  .mix-name {
    flex-basis: 64px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .scene-card,
  .scene-cover,
  .feature-swap-enter-active,
  .feature-swap-leave-active {
    transition: none;
  }

  .scene-card:hover,
  .scene-card:hover .scene-cover {
    transform: none;
  }
}
</style>
