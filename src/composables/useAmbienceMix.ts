import { ref, watch } from 'vue'

/**
 * 环境音混音状态：环境设置面板与音频播放器共用同一份状态，
 * 面板关闭后声道开关与音量仍持续作用于正在播放的环境音。
 */
export type SoundId =
  | 'whiteNoise'
  | 'pinkNoise'
  | 'brownNoise'
  | 'greyNoise'
  | 'lightRain'
  | 'heavyRain'
  | 'thunder'
  | 'breeze'
  | 'mountainWind'
  | 'forestWind'
  | 'waves'
  | 'stream'
  | 'waterfall'
  | 'underwater'
  | 'forest'
  | 'summerNight'
  | 'snowfield'
  | 'waterDrop'
  | 'campfire'
  | 'fireplace'
  | 'train'
  | 'cafe'
  | 'library'
  | 'aircon'
  | 'fan'
  | 'writing'
  | 'pageTurn'
  | 'typing'
  | 'catPurr'
export type SoundCategory = 'noise' | 'nature' | 'life'
export type MusicStyle = 'quiet' | 'piano' | 'lofi' | 'strings' | 'nature'

export interface ChannelState {
  enabled: boolean
  volume: number
}

export interface AmbienceState {
  musicStyle: MusicStyle
  musicVolume: number
  shuffle: boolean
  channels: Record<SoundId, ChannelState>
}

export interface SoundMeta {
  label: string
  desc: string
  base: number
}

const STORAGE_KEY = 'carrel.focus.ambience.v2'

export const CHANNEL_META: Record<SoundId, SoundMeta> = {
  whiteNoise: {
    label: '白噪音',
    desc: '屏蔽说话声、键盘声和突发杂音，适合环境杂乱时使用',
    base: 40,
  },
  pinkNoise: {
    label: '粉噪音',
    desc: '比白噪音柔和，接近均匀细雨，适合长时间自习',
    base: 40,
  },
  brownNoise: {
    label: '棕噪音',
    desc: '低沉、厚重，适合环境嘈杂或需要压住低频干扰时使用',
    base: 38,
  },
  greyNoise: {
    label: '灰噪音',
    desc: '听感更中性、均衡，可作为扩展项',
    base: 36,
  },
  lightRain: {
    label: '小雨',
    desc: '落在窗户、树叶上的细密雨声，安静且有包裹感',
    base: 44,
  },
  heavyRain: {
    label: '大雨',
    desc: '更密集的雨声，适合掩盖外界声音，但音量不宜过高',
    base: 38,
  },
  thunder: {
    label: '雷声',
    desc: '只保留远处低沉的滚动声，避免突然炸响',
    base: 28,
  },
  breeze: {
    label: '微风',
    desc: '轻柔的气流声，适合搭配清晨窗边场景',
    base: 36,
  },
  mountainWind: {
    label: '山风',
    desc: '干净、空旷的冷风感，适合雪山或高海拔场景',
    base: 36,
  },
  forestWind: {
    label: '林间风',
    desc: '风吹树叶的沙沙声，比普通风声更自然',
    base: 38,
  },
  waves: {
    label: '海浪',
    desc: '缓慢、规律的岸边浪涌',
    base: 36,
  },
  stream: {
    label: '溪流',
    desc: '清澈细碎的流水声，比海浪更轻巧',
    base: 38,
  },
  waterfall: {
    label: '瀑布',
    desc: '持续开阔的落水声，遮噪能力较强',
    base: 34,
  },
  underwater: {
    label: '水下环境',
    desc: '闷化、朦胧的声音，适合作为低存在感背景',
    base: 30,
  },
  forest: {
    label: '森林',
    desc: '树叶摩擦、远处鸟鸣和林间空气声',
    base: 40,
  },
  summerNight: {
    label: '夏夜',
    desc: '虫鸣与晚风，适合晚上学习',
    base: 36,
  },
  snowfield: {
    label: '空旷雪原',
    desc: '稀疏风声与开阔空间感，适合安静放空',
    base: 34,
  },
  waterDrop: {
    label: '水滴',
    desc: '少量、间隔自然的滴水声，只作点缀',
    base: 22,
  },
  campfire: {
    label: '篝火',
    desc: '轻微的柴火噼啪声',
    base: 42,
  },
  fireplace: {
    label: '壁炉',
    desc: '比篝火更柔和、稳定',
    base: 46,
  },
  train: {
    label: '火车行进',
    desc: '规律的轨道声，适合需要持续节奏时使用',
    base: 36,
  },
  cafe: {
    label: '咖啡馆',
    desc: '杯碟声与低沉环境底，不保留清晰对话',
    base: 38,
  },
  library: {
    label: '图书馆',
    desc: '极轻的空间底与远处翻书声',
    base: 30,
  },
  aircon: {
    label: '空调',
    desc: '稳定低频的制冷送风声，可替代部分遮噪需求',
    base: 38,
  },
  fan: {
    label: '风扇',
    desc: '柔和持续的风叶声，比空调更轻、更有空气感',
    base: 38,
  },
  writing: {
    label: '写字',
    desc: '笔尖摩擦纸张的细微沙沙声',
    base: 26,
  },
  pageTurn: {
    label: '翻书',
    desc: '偶尔出现的纸张翻动声',
    base: 24,
  },
  typing: {
    label: '打字',
    desc: '低音量键盘声，适合编程或文字工作场景',
    base: 24,
  },
  catPurr: {
    label: '猫呼噜',
    desc: '近距离、低音量的安抚声',
    base: 30,
  },
}

export const SOUND_GROUPS: { id: SoundCategory; label: string; note: string; ids: SoundId[] }[] = [
  {
    id: 'noise',
    label: '噪音',
    note: '稳定的宽频底噪，用来压住环境里的杂音',
    ids: ['whiteNoise', 'pinkNoise', 'brownNoise', 'greyNoise'],
  },
  {
    id: 'nature',
    label: '自然',
    note: '雨、风、水与林野，给房间开一扇窗',
    ids: [
      'lightRain',
      'heavyRain',
      'thunder',
      'breeze',
      'mountainWind',
      'forestWind',
      'waves',
      'stream',
      'waterfall',
      'underwater',
      'forest',
      'summerNight',
      'snowfield',
      'waterDrop',
    ],
  },
  {
    id: 'life',
    label: '生活',
    note: '空间底噪与动作细响，让安静不那么空',
    ids: [
      'campfire',
      'fireplace',
      'train',
      'cafe',
      'library',
      'aircon',
      'fan',
      'writing',
      'pageTurn',
      'typing',
      'catPurr',
    ],
  },
]

export const SOUND_IDS: SoundId[] = SOUND_GROUPS.flatMap((group) => group.ids)
export const SOUND_CATEGORY: Record<SoundId, SoundCategory> = SOUND_GROUPS.reduce(
  (map, group) => {
    for (const id of group.ids) map[id] = group.id
    return map
  },
  {} as Record<SoundId, SoundCategory>,
)

export const MUSIC_STYLES: { id: MusicStyle; label: string }[] = [
  { id: 'quiet', label: '静谧' },
  { id: 'piano', label: '钢琴' },
  { id: 'lofi', label: '慢拍' },
  { id: 'strings', label: '弦乐' },
  { id: 'nature', label: '自然' },
]

export const MUSIC_STYLE_IDS = MUSIC_STYLES.map((style) => style.id)

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function readVolume(value: unknown, fallback: number): number {
  const next = Number(value)
  return Number.isFinite(next) ? clamp(Math.round(next), 0, 100) : fallback
}

function createDefaultState(): AmbienceState {
  const channels = {} as Record<SoundId, ChannelState>
  for (const id of SOUND_IDS) {
    channels[id] = { enabled: false, volume: CHANNEL_META[id].base }
  }
  return {
    musicStyle: 'piano',
    musicVolume: 38,
    shuffle: false,
    channels,
  }
}

function loadState(): AmbienceState {
  const fallback = createDefaultState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return fallback

    const parsed = JSON.parse(raw) as Partial<AmbienceState>
    const musicStyle =
      typeof parsed.musicStyle === 'string' &&
      (MUSIC_STYLE_IDS as string[]).includes(parsed.musicStyle)
        ? (parsed.musicStyle as MusicStyle)
        : fallback.musicStyle

    const state: AmbienceState = {
      musicStyle,
      musicVolume: readVolume(parsed.musicVolume, fallback.musicVolume),
      shuffle: Boolean(parsed.shuffle),
      channels: fallback.channels,
    }

    if (parsed.channels && typeof parsed.channels === 'object') {
      const rawChannels = parsed.channels as Record<string, unknown>
      for (const id of SOUND_IDS) {
        const entry = rawChannels[id]
        if (!entry || typeof entry !== 'object') continue
        const channel = entry as { enabled?: unknown; volume?: unknown }
        state.channels[id] = {
          enabled: Boolean(channel.enabled),
          volume: readVolume(channel.volume, CHANNEL_META[id].base),
        }
      }
    }

    return state
  } catch {
    // Corrupt or blocked storage: fall back to the default mix.
    return fallback
  }
}

export const ambienceState = ref<AmbienceState>(loadState())

watch(
  ambienceState,
  (value) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    } catch {
      // Persisting the mix is a convenience, never a requirement.
    }
  },
  { deep: true },
)
