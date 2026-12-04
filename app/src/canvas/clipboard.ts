/**
 * The clipboard of this browser can hold an image: it needs `ClipboardItem` and the async clipboard
 * write. A browser without them (Firefox by default, an insecure context) gets the file instead.
 */
export const canCopyImage = (): boolean =>
  typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function'

/** Offers `blob` as a download named `fileName`. */
export const downloadBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  // An anchor in the document downloads in every browser, Safari included.
  document.body.appendChild(link)
  link.click()
  link.remove()
  // The download reads the URL after the click returns, so it is revoked a task later.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export type ImageCopy = 'copied' | 'downloaded'

/**
 * Puts the image on the clipboard. A browser that cannot copy an image, or that refuses the write
 * (no permission, a clipboard another app holds), gets the file as a download instead, so the
 * frame is never lost.
 */
export const copyImage = async (blob: Blob, fileName: string): Promise<ImageCopy> => {
  if (!canCopyImage()) {
    downloadBlob(blob, fileName)
    return 'downloaded'
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })])
    return 'copied'
  } catch {
    downloadBlob(blob, fileName)
    return 'downloaded'
  }
}
