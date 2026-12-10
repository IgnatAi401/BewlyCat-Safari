// 内容脚本中运行。
//
// UnoCSS 的预设规则 `*, ::before, ::after { --un-rotate: 0; … }` 给每个元素和伪元素都写入约
// 50 个自定义属性。未注册的自定义属性默认会继承，于是每个元素都带一份自己的「继承变量表」
// （扩展在根节点上还定义了 500 多个 `--bew-*` 变量，都在这张表里）。WebKit 重算一个元素的样式后
// 要比较新旧样式，变量表不是同一份时只能逐项比对，每个元素都要付这笔账。
//
// 上游 v1.8.5 起把样式拆成 B 站页面用的宿主样式和 #bewly Shadow DOM 用的样式，这条规则只留在
// Shadow DOM 的基础样式（chunks/shadowStyles.js 注册的 `baseCss`）里。Safari 版在挂载前把它从
// `baseCss` 中去掉，改为在主文档里用等价的 `@property` 注册（不继承、初始值相同）：每个元素仍能
// 读到同样的默认值，但不再逐元素写入。`@property` 只在主文档中生效，并作用于整个页面（含 Shadow
// DOM），所以必须写在主文档里。此前实测：整页重算样式时扩展界面部分从约 12 ms 降到约 5 ms。
// UnoCSS 66.13 起写成一条 `*,:before,:after,::backdrop{…}`，旧版本分成两条（`::backdrop` 单独一条）。
const UNO_PREFLIGHT_RULE_PATTERN =
  /(?:\*,::?before,::?after(?:,::backdrop)?|::backdrop)\{((?:--un-[\w-]+:[^;{}]*;?)+)\}/g
const UNO_PREFLIGHT_DECLARATION_PATTERN = /(--un-[\w-]+):([^;{}]*)/g
const UNO_PROPERTIES_STYLE_ATTRIBUTE = 'data-bewly-safari-uno-properties'

interface ShadowStyleRegistryLike {
  baseCss: string
}

const shadowStyleGlobal = globalThis as typeof globalThis & {
  __BEWLYCAT_SHADOW_STYLES__?: ShadowStyleRegistryLike
}

let unoPropertyRegistrations = ''

export function splitUnoPreflight(cssText: string): { css: string; registrations: string } {
  const initialValues = new Map<string, string>()
  const css = cssText.replace(UNO_PREFLIGHT_RULE_PATTERN, (_rule, declarations: string) => {
    for (const [, name, value] of declarations.matchAll(UNO_PREFLIGHT_DECLARATION_PATTERN)) {
      if (!initialValues.has(name)) initialValues.set(name, value.trim())
    }
    return ''
  })
  const registrations = [...initialValues]
    .map(([name, value]) => `@property ${name}{syntax:"*";inherits:false;initial-value:${value};}`)
    .join('')
  return { css, registrations }
}

function ensureUnoPropertyRegistrations() {
  const root = document.documentElement
  if (!unoPropertyRegistrations || !root) return
  if (root.querySelector(`:scope > style[${UNO_PROPERTIES_STYLE_ATTRIBUTE}]`)) return

  const style = document.createElement('style')
  style.setAttribute(UNO_PROPERTIES_STYLE_ATTRIBUTE, '')
  style.textContent = unoPropertyRegistrations
  root.prepend(style)
}

// 在 mountShadowStyles() 之前调用：只处理一次共享的 baseCss，每次挂载都确认主文档里有注册。
export function prepareSafariShadowStyles() {
  const registry = shadowStyleGlobal.__BEWLYCAT_SHADOW_STYLES__
  if (registry?.baseCss) {
    const { css, registrations } = splitUnoPreflight(registry.baseCss)
    if (registrations) {
      registry.baseCss = css
      unoPropertyRegistrations = registrations
    }
  }
  ensureUnoPropertyRegistrations()
}
