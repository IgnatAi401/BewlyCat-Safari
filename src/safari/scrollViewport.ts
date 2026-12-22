import { isCreativeCenterStyleOnlyIframe, isInIframe } from '~/utils/main'

// Safari 在系统设置为「始终显示滚动条」（或连接鼠标）时使用占位的传统滚动条，
// 右侧会一直留出滚动条宽度，把整个界面往左挤。Safari 下隐藏这些滚动条并取消预留宽度，
// 滚轮、触控板和键盘滚动不受影响。

// 上游 v1.8.5 起首页也改为由文档自身滚动，与播放页等页面一样：隐藏页面右侧滚动条。
const PAGE_SCROLLBAR_STYLE_ID = 'bewly-safari-hide-page-scrollbar'
const PAGE_SCROLLBAR_CSS =
  'html{scrollbar-width:none!important;scrollbar-gutter:auto!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}'

// 创作中心的内嵌子页和 /platform 以外的独立页只同步样式、不由 BewlyCat 接管，保留原有滚动条。
function isCreativeCenterStyleOnlyPage(): boolean {
  if (isInIframe()) return isCreativeCenterStyleOnlyIframe()
  return location.hostname === 'member.bilibili.com' && !location.pathname.startsWith('/platform')
}

export function hideSafariPageScrollbar() {
  if (isCreativeCenterStyleOnlyPage() || document.getElementById(PAGE_SCROLLBAR_STYLE_ID)) return

  const style = document.createElement('style')
  style.id = PAGE_SCROLLBAR_STYLE_ID
  style.textContent = PAGE_SCROLLBAR_CSS
  document.documentElement.appendChild(style)
}
