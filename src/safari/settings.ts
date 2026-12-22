// Safari 只向视频页 iframe 注入脚本（见 manifest.ts），依赖 iframe 的抽屉、弹窗打开方式必须关闭。
// record 是浅拷贝，嵌套对象与设置快照共享（见 useSettingsStorage 的 normalize 说明），只能替换、不能原地修改。
export function applySafariSettingsFixes(record: Record<string, any>) {
  record.openNotificationsPageAsDrawer = false
  if (record.videoCardLinkOpenMode === 'drawer' || record.videoCardLinkOpenMode === 'dialog')
    record.videoCardLinkOpenMode = 'newTab'

  // 旧版 Safari 本地包曾关闭这些功能；迁移一次，恢复为可用的默认值。
  if (Number(record.safariRestoredFeatureProfileVersion ?? 0) < 1) {
    record.enableCommentReplyTreeDisplay = true
    if (Array.isArray(record.dockItemsConfig)) {
      record.dockItemsConfig = record.dockItemsConfig.map((item: any) =>
        item?.page === 'Moments' ? { ...item, useOriginalBiliPage: false } : item,
      )
    }
    record.safariRestoredFeatureProfileVersion = 1
  }

  const isUnavailable = (item: any) =>
    (item?.key === 'openInDrawer' || item?.key === 'openInDialog') && item.visible
  const menuConfig = record.videoCardContextMenuConfig
  if (Array.isArray(menuConfig) && menuConfig.some(isUnavailable)) {
    record.videoCardContextMenuConfig = menuConfig.map((item: any) =>
      isUnavailable(item) ? { ...item, visible: false } : item,
    )
  }
}
