export async function resizeImageFile(file, { maxSide = 1600, quality = 0.8 } = {}) {
  if (!file || !file.type?.startsWith('image/')) return file

  const bitmap = await createBitmap(file)
  const { width, height } = bitmap
  const scale = Math.min(1, maxSide / Math.max(width, height))
  if (scale >= 1) return file // small enough

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) return file
  const newName = changeExt(file.name, 'jpg')
  return new File([blob], newName, { type: 'image/jpeg' })
}

function changeExt(name, ext) {
  const i = name.lastIndexOf('.')
  return (i > 0 ? name.slice(0, i) : name) + '.' + ext
}

async function createBitmap(file) {
  if ('createImageBitmap' in window) {
    try {
      // Some browsers support imageOrientation: 'from-image'; ignore if not supported
      return await window.createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch (_) {
      return await window.createImageBitmap(file)
    }
  }
  // Fallback via HTMLImageElement
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = url
    })
    // Draw to canvas to get a Bitmap-like object
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

