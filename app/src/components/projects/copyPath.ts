export async function copyPath(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {  // quiet: the old way below
    const area = Object.assign(document.createElement('textarea'), { value: text })
    document.body.append(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }
}
