import { computed, ref, watch } from 'vue'
import snowCabin from '@/assets/images/snow-cabin.webp'
import snowMountain from '@/assets/images/scenes/snow-mountain.webp'
import snowMountainVideo from '@/assets/video/雪山景色.mp4'
import rainWindow from '@/assets/images/scenes/rain-window.webp'
import rainWindowVideo from '@/assets/video/雨夜窗边.mp4'
import forestCreek from '@/assets/images/scenes/forest-creek.webp'
import lighthouse from '@/assets/images/scenes/lighthouse.webp'
import mountainCamp from '@/assets/images/scenes/mountain-camp.webp'
import cafeWindow from '@/assets/images/scenes/cafe-window.webp'
import nightLibrary from '@/assets/images/scenes/night-library.webp'
import nightLibraryVideo from '@/assets/video/深夜书房.mp4'
import mountainCampVideo from '@/assets/video/山野营地.mp4'
import lakeDawn from '@/assets/images/scenes/lake-dawn.webp'
import sunnyLibrary from '@/assets/images/scenes/sunny-library.webp'
import sunnyLibraryVideo from '@/assets/video/阳光图书馆.mp4'

/**
 * 专注空间的可选场景。
 * 新增场景或为场景接入视频时，把图片放到 src/assets/images/scenes/、视频放到 src/assets/video/，
 * 在这里补一条带 video 的配置，并同时补齐 meta 与一组搜索关键词（画面元素、氛围、用途联想词）；
 * 场景选择器、专注页背景与本地记忆会自动生效；
 * 未填 video 的场景仍会列出，但在选择器中标记「开发中」且不可选。
 */
export type SceneId =
  | 'snow-mountain'
  | 'snow-cabin'
  | 'rain-window'
  | 'forest-creek'
  | 'lighthouse'
  | 'mountain-camp'
  | 'cafe-window'
  | 'night-library'
  | 'lake-dawn'
  | 'sunny-library'

export interface FocusScene {
  id: SceneId
  name: string
  /** 预览卡与选择器里的简短氛围描述 */
  meta: string
  image: string
  /** 可选场景视频：填写后专注页全屏背景改用视频，image 作为封面与加载占位 */
  video?: string
  /** 搜索关键词：名称与氛围之外的场景联想词 */
  keywords: string[]
  /** 全屏背景的纵向取景，按每张图的构图微调 */
  position: string
}

export const FOCUS_SCENES: FocusScene[] = [
  {
    id: 'snow-mountain',
    name: '雪山景色',
    meta: '雪山 · 晴窗 · 书桌',
    keywords: ['雪山', '雪景', '晴窗', '窗边', '窗景', '书桌', '阳光', '白天', '山景'],
    image: snowMountain,
    video: snowMountainVideo,
    position: 'center 50%',
  },
  {
    id: 'snow-cabin',
    name: '雪夜木屋',
    meta: '雪夜 · 暖光 · 木屋',
    keywords: ['雪夜', '木屋', '暖光', '炉火', '冬夜', '雪景', '小屋', '林间', '温暖'],
    image: snowCabin,
    position: 'center 47%',
  },
  {
    id: 'rain-window',
    name: '雨夜窗边',
    meta: '夜雨 · 台灯 · 窗景',
    keywords: ['雨夜', '窗边', '书桌', '台灯', '夜雨', '窗景', '雨窗', '城市夜景', '夜晚', '下雨'],
    image: rainWindow,
    video: rainWindowVideo,
    position: 'center 48%',
  },
  {
    id: 'forest-creek',
    name: '林间溪屋',
    meta: '溪流 · 晨雾 · 松林',
    keywords: ['林间', '溪流', '溪屋', '晨雾', '松林', '森林', '木屋', '清晨', '自然'],
    image: forestCreek,
    position: 'center 50%',
  },
  {
    id: 'lighthouse',
    name: '海岸灯塔',
    meta: '月夜 · 灯塔 · 海浪',
    keywords: ['海岸', '灯塔', '月夜', '海浪', '海边', '海景', '夜景', '星空', '夜晚'],
    image: lighthouse,
    position: 'center 54%',
  },
  {
    id: 'mountain-camp',
    name: '山野营地',
    meta: '星空 · 篝火 · 山野',
    keywords: ['山野', '营地', '山野营地', '星空', '篝火', '露营', '帐篷', '夜晚', '户外', '银河', '野外', '山间'],
    image: mountainCamp,
    video: mountainCampVideo,
    position: 'center 58%',
  },
  {
    id: 'cafe-window',
    name: '街角咖啡馆',
    meta: '暖灯 · 咖啡 · 雨窗',
    keywords: ['咖啡馆', '咖啡', '暖灯', '雨窗', '街角', '城市夜景', '城市', '窗边', '下雨', '小店'],
    image: cafeWindow,
    position: 'center 62%',
  },
  {
    id: 'night-library',
    name: '深夜书房',
    meta: '旧书 · 台灯 · 木桌',
    keywords: ['深夜', '书房', '旧书', '台灯', '木桌', '书桌', '阅读', '夜晚', '安静', '学习'],
    image: nightLibrary,
    video: nightLibraryVideo,
    position: 'center 50%',
  },
  {
    id: 'lake-dawn',
    name: '湖畔晨雾',
    meta: '晨雾 · 木栈 · 群山',
    keywords: ['湖畔', '晨雾', '木栈', '群山', '湖景', '清晨', '栈道', '湖面', '日出', '自然'],
    image: lakeDawn,
    position: 'center 50%',
  },
  {
    id: 'sunny-library',
    name: '阳光图书馆',
    meta: '阳光 · 书架 · 阅读',
    keywords: ['图书馆', '阳光', '书架', '看书', '阅读', '自习', '学习', '窗边', '咖啡', '安静', '白天', '书桌', '长桌'],
    image: sunnyLibrary,
    video: sunnyLibraryVideo,
    position: 'center 50%',
  },
]

/** 场景是否已接入视频；未接入的场景在选择器里标记「开发中」且不可选。 */
export function isSceneAvailable(scene: Pick<FocusScene, 'video'>): boolean {
  return Boolean(scene.video)
}

// 仅已接入视频的场景可作为当前背景；其余场景数据保留，补上 video 后自动可选。
const AVAILABLE_SCENES = FOCUS_SCENES.filter(isSceneAvailable)
const STORAGE_KEY = 'carrel.focus.scene'
const SCENE_IDS = AVAILABLE_SCENES.map((scene) => scene.id)
const DEFAULT_SCENE = AVAILABLE_SCENES[0]!

// 选择器中已接入视频的场景排在前，开发中的场景置底。
const ORDERED_SCENES = [
  ...AVAILABLE_SCENES,
  ...FOCUS_SCENES.filter((scene) => !isSceneAvailable(scene)),
]

function loadSceneId(): SceneId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw !== null && (SCENE_IDS as string[]).includes(raw)) return raw as SceneId
  } catch {
    // Storage can be blocked; fall back to the first scene.
  }
  return DEFAULT_SCENE.id
}

const currentId = ref<SceneId>(loadSceneId())
const currentScene = computed<FocusScene>(
  () => AVAILABLE_SCENES.find((scene) => scene.id === currentId.value) ?? DEFAULT_SCENE,
)

watch(currentId, (id) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // Remembering the scene is a convenience, never a requirement.
  }
})

function setScene(id: SceneId): void {
  if (!SCENE_IDS.includes(id)) return
  currentId.value = id
}

export function useFocusScene() {
  return {
    scenes: ORDERED_SCENES,
    currentId,
    currentScene,
    setScene,
  }
}
