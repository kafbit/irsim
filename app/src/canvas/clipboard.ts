/**
 * The clipboard of this browser can hold an image: it needs `ClipboardItem` and the async clipboard
 * write. A browser without them, or an insecure context, gets the file instead.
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

// A page served over plain HTTP from another host has no `navigator.clipboard`, and a permissions
// policy can refuse the write where it exists. Both use a hidden field and the `copy` command.
export const copyPlainText = async (text: string): Promise<void> => {
  if (navigator.clipboard?.writeText) {
    const written = await navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    )
    if (written) return
  }
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.top = '0'
  field.style.left = '0'
  field.style.opacity = '0'
  const focused = document.activeElement as HTMLElement | null
  // A modal menu or dialog traps the focus and a non-modal menu closes on focus outside, so the field goes inside.
  const host = focused?.closest('[role="menu"], [role="dialog"]') ?? document.body
  host.appendChild(field)
  try {
    field.select()
    // iOS Safari selects nothing in a read-only field with `select()` alone.
    field.setSelectionRange(0, text.length)
    if (!document.execCommand('copy')) throw new Error('the browser did not copy the text')
  } finally {
    field.remove()
    focused?.focus({ preventScroll: true })
  }
}
