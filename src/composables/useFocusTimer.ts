import { computed, onBeforeUnmount, ref } from 'vue'

export type FocusStatus = 'idle' | 'running' | 'paused' | 'finished'

export const DEFAULT_MINUTES = 20
export const MIN_MINUTES = 5
export const MAX_MINUTES = 90
export const STEP_MINUTES = 5

const STORAGE_KEY = 'carrel.focus.duration'

export function clampMinutes(minutes: number): number {
  const stepped = Math.round(minutes / STEP_MINUTES) * STEP_MINUTES
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, stepped))
}

function loadStoredMinutes(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return DEFAULT_MINUTES

    const minutes = Number(raw)
    if (Number.isFinite(minutes) && minutes >= MIN_MINUTES && minutes <= MAX_MINUTES) {
      return clampMinutes(minutes)
    }
  } catch {
    // Private browsing or blocked storage: fall back to the default session length.
  }
  return DEFAULT_MINUTES
}

function persistMinutes(minutes: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(minutes))
  } catch {
    // Persisting the preference is a convenience, never a requirement.
  }
}

function formatSeconds(total: number): string {
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function useFocusTimer() {
  const totalSeconds = ref(loadStoredMinutes() * 60)
  const remainingSeconds = ref(totalSeconds.value)
  const status = ref<FocusStatus>('idle')

  let endsAt = 0
  let ticker: number | null = null

  const formattedTime = computed(() => formatSeconds(remainingSeconds.value))
  const isRunning = computed(() => status.value === 'running')
  const isFinished = computed(() => status.value === 'finished')

  function stopTicker(): void {
    if (ticker !== null) {
      window.clearInterval(ticker)
      ticker = null
    }
  }

  function secondsLeft(): number {
    return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
  }

  function finish(): void {
    stopTicker()
    remainingSeconds.value = 0
    status.value = 'finished'
  }

  function tick(): void {
    if (status.value !== 'running') return
    const next = secondsLeft()
    if (next <= 0) {
      finish()
      return
    }
    remainingSeconds.value = next
  }

  function start(): void {
    if (status.value === 'running') return
    if (remainingSeconds.value <= 0) remainingSeconds.value = totalSeconds.value

    status.value = 'running'
    endsAt = Date.now() + remainingSeconds.value * 1000
    stopTicker()
    ticker = window.setInterval(tick, 250)
  }

  function pause(): void {
    if (status.value !== 'running') return
    const next = secondsLeft()
    stopTicker()
    if (next <= 0) {
      finish()
      return
    }
    remainingSeconds.value = next
    status.value = 'paused'
  }

  function restart(): void {
    remainingSeconds.value = totalSeconds.value
    start()
  }

  function toggle(): void {
    switch (status.value) {
      case 'running':
        pause()
        break
      case 'paused':
        start()
        break
      case 'finished':
        restart()
        break
      default:
        start()
    }
  }

  function setDuration(minutes: number): void {
    const normalized = clampMinutes(minutes)
    stopTicker()
    totalSeconds.value = normalized * 60
    remainingSeconds.value = totalSeconds.value
    status.value = 'idle'
    persistMinutes(normalized)
  }

  onBeforeUnmount(stopTicker)

  return {
    totalSeconds,
    remainingSeconds,
    status,
    formattedTime,
    isRunning,
    isFinished,
    toggle,
    setDuration,
  }
}
