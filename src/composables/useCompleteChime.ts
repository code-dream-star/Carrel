/**
 * 专注结束提示音：用 Web Audio 合成的四音上行铃音（C5–E5–G5–C6），
 * 不依赖音频素材；即使环境音静音，也作为会话结束的独立反馈播放。
 */
let context: AudioContext | null = null

const NOTES = [
  { frequency: 523.25, offset: 0, duration: 1.3, level: 0.12 },
  { frequency: 659.25, offset: 0.16, duration: 1.3, level: 0.12 },
  { frequency: 783.99, offset: 0.32, duration: 1.4, level: 0.13 },
  { frequency: 1046.5, offset: 0.52, duration: 1.9, level: 0.15 },
]

function getContext(): AudioContext | null {
  if (context) return context
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  context = new Ctor()
  return context
}

/** 在用户手势内调用，避免浏览器的自动播放策略拦截结束提示音。 */
export function unlockCompleteChime(): void {
  try {
    const ctx = getContext()
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => {})
  } catch {
    // Audio is a progressive enhancement; ignore unsupported environments.
  }
}

export function playCompleteChime(): void {
  try {
    const ctx = getContext()
    if (!ctx) return
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})

    const now = ctx.currentTime + 0.02
    for (const note of NOTES) {
      const start = now + note.offset
      const end = start + note.duration

      const tone = ctx.createOscillator()
      tone.type = 'sine'
      tone.frequency.value = note.frequency

      // A quiet octave overtone gives the bell-like tail some sparkle.
      const overtone = ctx.createOscillator()
      overtone.type = 'sine'
      overtone.frequency.value = note.frequency * 2

      const overtoneGain = ctx.createGain()
      overtoneGain.gain.value = 0.16

      const envelope = ctx.createGain()
      envelope.gain.setValueAtTime(0.0001, start)
      envelope.gain.exponentialRampToValueAtTime(note.level, start + 0.018)
      envelope.gain.exponentialRampToValueAtTime(0.0001, end)

      tone.connect(envelope)
      overtone.connect(overtoneGain)
      overtoneGain.connect(envelope)
      envelope.connect(ctx.destination)

      tone.start(start)
      overtone.start(start)
      tone.stop(end + 0.02)
      overtone.stop(end + 0.02)
    }
  } catch {
    // Ignore audio failures so the finished state still renders normally.
  }
}
