// 由 manifest 生成脚本在 Node 中导入，只能使用相对路径且不能依赖扩展 API。
import type { Manifest } from 'webextension-polyfill'

import { CONTENT_SCRIPT_EXCLUDE_MATCHES } from '../constants/contentScript.ts'
import { getSafariExtensionVersion } from './version.ts'

// 只注入 BewlyCat 实际接管的页面。iframe 只注入视频页（供首页沉浸式模式使用）和创作中心的
// 内嵌子页，其余页面不注入 iframe（抽屉、弹窗打开方式因此不可用）。
const SAFARI_VIDEO_PAGE_PATH_MATCHES = [
  '*://www.bilibili.com/video/*',
  '*://www.bilibili.com/list/*',
  '*://www.bilibili.com/bangumi/play/*',
  '*://www.bilibili.com/festival/*',
]

const SAFARI_MAIN_SITE_PATH_MATCHES = [
  '*://www.bilibili.com/',
  // 带参数的首页（如 /?spm_id_from=...）：匹配模式的路径部分包含查询参数。
  '*://www.bilibili.com/?*',
  '*://www.bilibili.com/index.html*',
  '*://www.bilibili.com/watchlater*',
  '*://www.bilibili.com/v/*',
  '*://www.bilibili.com/c/*',
  '*://www.bilibili.com/anime*',
  '*://www.bilibili.com/guochuang*',
  '*://www.bilibili.com/tv*',
  '*://www.bilibili.com/movie*',
  '*://www.bilibili.com/variety*',
  '*://www.bilibili.com/mooc*',
  '*://www.bilibili.com/documentary*',
  '*://www.bilibili.com/opus/*',
  '*://www.bilibili.com/history*',
  '*://www.bilibili.com/account/history*',
  '*://www.bilibili.com/read/*',
  '*://www.bilibili.com/404*',
]

// 主站多语言页面在路径前加语言段（如 /ja/video/...），与 src/utils/bilibiliLocale.ts 的列表保持一致。
const BILIBILI_LOCALE_PATH_SEGMENTS = [
  'en',
  'th',
  'vi',
  'id',
  'ja',
  'zh-hant',
  'zh-hans',
  'ar',
  'pt',
  'es',
  'tr',
  'ru',
  'ms',
]

const MAIN_SITE_ORIGIN_MATCH = '*://www.bilibili.com'

function withLocalePaths(matches: string[]) {
  return matches.flatMap((match) => [
    match,
    ...BILIBILI_LOCALE_PATH_SEGMENTS.map(
      (locale) =>
        `${MAIN_SITE_ORIGIN_MATCH}/${locale}${match.slice(MAIN_SITE_ORIGIN_MATCH.length)}`,
    ),
  ])
}

const SAFARI_CONTENT_SCRIPT_MATCHES = [
  ...withLocalePaths(SAFARI_MAIN_SITE_PATH_MATCHES),
  // 多语言首页的 /ja（不带结尾斜杠）。
  ...BILIBILI_LOCALE_PATH_SEGMENTS.map((locale) => `${MAIN_SITE_ORIGIN_MATCH}/${locale}`),
  '*://search.bilibili.com/*',
  '*://t.bilibili.com/*',
  '*://space.bilibili.com/*',
  '*://message.bilibili.com/*',
  '*://account.bilibili.com/*',
  '*://passport.bilibili.com/login*',
  '*://music.bilibili.com/pc/music-center*',
]

// 上游 v1.8.8 起创作中心不再整页反色，深色样式要注入到每个内嵌子页（数据中心、章节编辑器等）自身，
// 是否生效由上游 isCreativeCenterStyleOnlyIframe() 判断。
const SAFARI_CREATIVE_CENTER_MATCHES = [
  '*://member.bilibili.com/*',
  '*://www.bilibili.com/web/player/index.html*',
]

const SAFARI_FRAME_CONTENT_SCRIPT_MATCHES = [
  ...withLocalePaths(SAFARI_VIDEO_PAGE_PATH_MATCHES),
  ...SAFARI_CREATIVE_CENTER_MATCHES,
]

const SAFARI_CONTENT_SCRIPT_EXCLUDE_MATCHES = [
  ...CONTENT_SCRIPT_EXCLUDE_MATCHES,
  '*://t.bilibili.com/vote*',
  '*://t.bilibili.com/share*',
  '*://t.bilibili.com/pages/nav*',
  // 视频页、空间页内嵌的充电支付弹窗，不属于创作中心界面。
  '*://member.bilibili.com/mall/*',
]

export function applySafariManifest(
  manifest: Manifest.WebExtensionManifest,
  upstreamVersion: string,
) {
  manifest.version = getSafariExtensionVersion(upstreamVersion)

  // Safari 需要带主机权限的变体，请求头规则才会作用于 B 站接口。
  manifest.permissions = manifest.permissions?.map((permission) =>
    permission === 'declarativeNetRequest' ? 'declarativeNetRequestWithHostAccess' : permission,
  )

  // 每个脚本拆成两条：其余页面只注入顶层，视频页和创作中心同时注入 iframe；两组匹配不重叠，避免重复注入。
  manifest.content_scripts = manifest.content_scripts?.flatMap((script) => [
    {
      ...script,
      matches: [...SAFARI_CONTENT_SCRIPT_MATCHES],
      exclude_matches: [...SAFARI_CONTENT_SCRIPT_EXCLUDE_MATCHES],
      all_frames: false,
    },
    {
      ...script,
      matches: [...SAFARI_FRAME_CONTENT_SCRIPT_MATCHES],
      exclude_matches: [...SAFARI_CONTENT_SCRIPT_EXCLUDE_MATCHES],
      all_frames: true,
    },
  ])

  const record = manifest as Record<string, any>
  for (const resource of record.declarative_net_request?.rule_resources ?? []) {
    if (resource.path === 'assets/rules.json') resource.path = 'assets/rules-safari.json'
  }

  record.browser_specific_settings = {
    safari: {
      strict_min_version: '18.4',
    },
  }
}
