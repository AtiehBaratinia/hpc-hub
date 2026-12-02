import { ImageOff } from 'lucide-react'
import { useEffect, useState } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import type { FileData } from '../../types/files'

// the pictures a page showed, kept a while: Split draws the page again with every key, and a page often shows the
// same picture again after a reload
const read = new Map<string, Promise<string>>()

function picture(cluster: string, path: string): Promise<string> {
  const key = `${cluster}:${path}`
  let p = read.get(key)
  if (!p) {
    p = call<FileData>('files.read', { cluster, path }).then((d) => {
      if (d.kind !== 'image' || !d.data) throw new Error(t('code.markdown.notPicture'))
      return `data:${d.mime};base64,${d.data}`
    })
    p.catch(() => read.delete(key))  // a failed read is tried again next time
    read.set(key, p)
    if (read.size > 40) read.delete(read.keys().next().value!)
  }
  return p
}

/** A picture next to the Markdown file, read from the cluster like the Files page's image preview. */
export function RemoteImage({ cluster, path, alt, title }: { cluster: string; path: string; alt: string
  title?: string }) {
  const [shown, setShown] = useState<{ path: string; src?: string; error?: string } | null>(null)
  useEffect(() => {
    let live = true
    picture(cluster, path).then((src) => live && setShown({ path, src }))
      .catch((e: Error) => live && setShown({ path, error: e.message }))
    return () => { live = false }
  }, [cluster, path])

  const now = shown?.path === path ? shown : null
  if (now?.src) return <img src={now.src} alt={alt} title={title || path} className="md-img" />
  return (
    <span className="md-img-missing" title={now?.error ? `${path}: ${now.error}` : path}>
      {now?.error && <ImageOff size={14} />}{alt || path}{!now && '…'}
    </span>
  )
}
