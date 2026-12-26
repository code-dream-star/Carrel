import { watch } from 'vue'
import campfireAudio from '@/assets/audio/篝火.mp3'
import fireplaceAudio from '@/assets/audio/壁炉.mp3'
import cafeAudio from '@/assets/audio/咖啡馆.mp3'
import airconAudio from '@/assets/audio/空调.mp3'
import typingAudio from '@/assets/audio/打字.mp3'
import writingAudio from '@/assets/audio/写字.mp3'
import { ambienceState, type SoundId } from '@/composables/useAmbienceMix'

/**
 * 已接入音频文件的环境声道。新增声道时把音频放到 src/assets/audio/ 下，
 * 然后在这里补一条映射即可，开关、音量与总音量会自动生效。
 */
const SOUND_SOURCES: Partial<Record<SoundId, string>> = {
  campfire: campfireAudio,
  fireplace: fireplaceAudio,
  cafe: cafeAudio,
  aircon: airconAudio,
  typing: typingAudio,
  writing: writingAudio,
}

/** 声道是否已经接入真实音频素材；未接入的声道在设置面板中显示为开发中。 */
export function isSoundAvailable(id: SoundId): boolean {
  return id in SOUND_SOURCES
}

interface PlaybackState {
  playing: boolean
  masterVolume: number
  muted: boolean
}

const playback: PlaybackState = {
  playing: false,
  masterVolume: 70,
  muted: false,
}

const players = new Map<SoundId, HTMLAudioElement>()
let unlockBound = false

function bindAutoplayUnlock(): void {
  if (unlockBound) return
  unlockBound = true
  const unlock = (): void => {
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
    unlockBound = false
    sync()
  }
  // 浏览器拦截自动播放时，等下一次用户操作再继续播放。
  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)
}

function getPlayer(id: SoundId, src: string): HTMLAudioElement {
  let audio = players.get(id)
  if (!audio) {
    audio = new Audio(src)
    audio.loop = true
    audio.preload = 'auto'
    players.set(id, audio)
  }
  return audio
}

function sync(): void {
  for (const [id, src] of Object.entries(SOUND_SOURCES) as [SoundId, string][]) {
    const channel = ambienceState.value.channels[id]
    const level = channel.enabled ? channel.volume / 100 : 0
    const active =
      playback.playing &&
      !playback.muted &&
      playback.masterVolume > 0 &&
      level > 0

    if (!active) {
      players.get(id)?.pause()
      continue
    }

    const audio = getPlayer(id, src)
    audio.volume = Math.min(1, Math.max(0, level * (playback.masterVolume / 100)))
    if (audio.paused) {
      void audio.play().catch(bindAutoplayUnlock)
    }
  }
}

/** 由专注页调用：播放状态、总音量与静音统一控制所有环境音声道。 */
export function setAmbiencePlayback(next: Partial<PlaybackState>): void {
  Object.assign(playback, next)
  sync()
}

/** 离开专注页时暂停全部环境音，重新进入后按当前状态恢复。 */
export function pauseAmbienceAudio(): void {
  playback.playing = false
  for (const audio of players.values()) audio.pause()
}

watch(ambienceState, sync, { deep: true })
