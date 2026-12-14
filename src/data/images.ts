/**
 * Photo helpers. Everything runs on the device; nothing is uploaded.
 */

/** Reads "date taken" (EXIF DateTimeOriginal) from a JPEG. Returns YYYY-MM-DD or null. */
export async function readExifDate(file: Blob): Promise<string | null> {
  if (!/jpe?g/i.test(file.type) && file.type !== '') return null
  try {
    const buf = new DataView(await file.slice(0, 256 * 1024).arrayBuffer())
    if (buf.getUint16(0) !== 0xffd8) return null
    let off = 2
    while (off + 4 < buf.byteLength) {
      const marker = buf.getUint16(off)
      const size = buf.getUint16(off + 2)
      if (marker === 0xffe1 && buf.getUint32(off + 4) === 0x45786966) { // "Exif"
        const tiff = off + 10
        const little = buf.getUint16(tiff) === 0x4949
        const u16 = (o: number) => buf.getUint16(o, little)
        const u32 = (o: number) => buf.getUint32(o, little)
        const readIfd = (ifd: number, want: number[]) => {
          const found: Record<number, number> = {}
          const n = u16(ifd)
          for (let i = 0; i < n; i++) {
            const e = ifd + 2 + i * 12
            const tag = u16(e)
            if (want.includes(tag)) found[tag] = u32(e + 8)
          }
          return found
        }
        const ifd0 = readIfd(tiff + u32(tiff + 4), [0x8769, 0x0132])
        let strOff: number | undefined
        if (ifd0[0x8769]) strOff = readIfd(tiff + ifd0[0x8769], [0x9003, 0x9004])[0x9003]
        strOff ??= ifd0[0x0132]
        if (!strOff) return null
        let s = ''
        for (let i = 0; i < 10; i++) s += String.fromCharCode(buf.getUint8(tiff + strOff + i))
        const m = s.match(/^(\d{4}):(\d{2}):(\d{2})$/)
        return m && m[1] !== '0000' ? `${m[1]}-${m[2]}-${m[3]}` : null
      }
      if ((marker & 0xff00) !== 0xff00) return null
      off += 2 + size
    }
  } catch { /* unreadable — fine */ }
  return null
}

async function draw(file: Blob, maxSide: number, quality: number): Promise<Blob | null> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/jpeg', quality))
}

export interface PreparedImage { blob: Blob; type: string; thumb?: Blob; date: string | null }

/**
 * Makes a large phone photo storage-friendly: longest side 2048px (good on any screen), plus a small thumbnail
 * for fast lists. Small images, and anything that can't be processed, are kept unchanged.
 */
export async function prepareImage(file: File, keepOriginal: boolean): Promise<PreparedImage> {
  const date = await readExifDate(file)
  if (!file.type.startsWith('image/') || /gif|svg/.test(file.type)) return { blob: file, type: file.type, date }
  try {
    const thumb = await draw(file, 480, 0.8)
    if (keepOriginal) return { blob: file, type: file.type, thumb: thumb ?? undefined, date }
    // Already modest in size (e.g. screenshots, small PNGs): keep exactly as it is.
    const bmp = await createImageBitmap(file)
    const small = Math.max(bmp.width, bmp.height) <= 2048 && file.size <= 1.5 * 1024 * 1024
    bmp.close()
    if (small) return { blob: file, type: file.type, thumb: thumb ?? undefined, date }
    const resized = await draw(file, 2048, 0.86)
    // Keep the original if it was already small, or if resizing didn't help.
    const blob = resized && resized.size < file.size ? resized : file
    return { blob, type: blob === file ? file.type : 'image/jpeg', thumb: thumb ?? undefined, date }
  } catch {
    return { blob: file, type: file.type, date }
  }
}
