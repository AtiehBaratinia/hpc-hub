import { t, tn, type TextKey } from '../../i18n'
import type { Entry } from '../../types/files'
import type { MenuItem } from './ContextMenu'
import { isArchive, isText } from './format'

type MenuActions = {
  open: () => void; edit: () => void; copyPath: () => void; download: () => void; rename: () => void
  zip: () => void; copy: () => void; move: () => void; delete: () => void; newFolder: () => void
  upload: () => void; paste: () => void
  vscode?: () => void  // in the folder (a file: its folder)
  claude?: () => void
  code?: () => void    // the folder (a file: its folder) in the Code page's tree
}

/** VS Code and Claude in the folder. */
function tools(a: MenuActions, labels: [TextKey, TextKey]): MenuItem[] {
  return [...(a.vscode ? [{ label: t(labels[0]), onClick: a.vscode }] : []),
    ...(a.claude ? [{ label: t(labels[1]), onClick: a.claude }] : [])]
}

/** The right-click menu: on the folder (entry null), on one entry, or on several picked ones (count). */
export function menuFor(entry: Entry | null, canPaste: boolean, a: MenuActions, count = 1): MenuItem[][] {
  if (entry && count > 1) {
    return [
      [{ label: tn('code.files.menu.downloadMany', count), onClick: a.download },
        { label: t('code.files.menu.copyThenPaste'), onClick: a.copy },
        { label: t('code.files.menu.moveThenPaste'), onClick: a.move }],
      [{ label: tn('code.files.menu.deleteMany', count), onClick: a.delete, danger: true }],
    ]
  }
  if (!entry) {
    return [
      [{ label: t('code.files.menu.newFolder'), onClick: a.newFolder },
        { label: t('code.files.menu.uploadHere'), onClick: a.upload },
        ...(canPaste ? [{ label: t('code.files.menu.pasteHere'), onClick: a.paste }] : [])],
      [...tools(a, ['code.files.menu.vscodeThisFolder', 'code.files.menu.claudeThisFolder']),
        ...(a.code ? [{ label: t('code.files.menu.codeThisFolder'), onClick: a.code }] : []),
        { label: t('code.files.menu.copyPath'), onClick: a.copyPath }],
    ]
  }
  const dir = entry.kind === 'd'
  return [
    [{ label: t('common.open'), onClick: a.open },
      ...(isText(entry) ? [{ label: t('code.files.menu.editInCode'), onClick: a.edit }] : []),
      ...(dir && a.code ? [{ label: t('code.files.menu.openInCode'), onClick: a.code }] : [])],
    [...tools(a, dir ? ['code.files.menu.vscodeHere', 'code.files.menu.claudeHere']
      : ['code.files.menu.vscodeItsFolder', 'code.files.menu.claudeItsFolder']),
      { label: t('code.files.menu.copyPath'), onClick: a.copyPath }],
    [{ label: t('code.files.menu.download'), onClick: a.download }, { label: t('code.files.menu.rename'), onClick: a.rename },
      { label: isArchive(entry) ? t('code.files.menu.extractHere') : t('code.files.menu.makeZip'), onClick: a.zip },
      { label: t('code.files.menu.copyThenPaste'), onClick: a.copy },
      { label: t('code.files.menu.moveThenPaste'), onClick: a.move }],
    [{ label: t('code.files.menu.delete'), onClick: a.delete, danger: true }],
  ]
}
