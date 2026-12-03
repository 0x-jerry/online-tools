export type SpriteFormat = 'image/png' | 'image/webp' | 'image/jpeg'

export interface SpriteSize {
  width: number
  height: number
}

export interface SpriteSource extends SpriteSize {
  image: CanvasImageSource
}

export interface CoverRect {
  dx: number
  dy: number
  dw: number
  dh: number
}

const MAX_CANVAS_SIDE = 16384

/** Both images are laid out on the larger of each dimension, so neither gets cropped. */
export function compareSize(a: SpriteSize, b: SpriteSize): SpriteSize {
  return {
    width: Math.max(a.width, b.width),
    height: Math.max(a.height, b.height),
  }
}

/** Scale `size` to cover `canvas` without distortion, centered (overflow is cropped). */
export function coverRect(size: SpriteSize, canvas: SpriteSize): CoverRect {
  const scale = Math.max(canvas.width / size.width, canvas.height / size.height)
  const dw = size.width * scale
  const dh = size.height * scale

  return {
    dx: (canvas.width - dw) / 2,
    dy: (canvas.height - dh) / 2,
    dw,
    dh,
  }
}

export async function loadImage(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Some browsers refuse SVG blobs (and older ones lack createImageBitmap options).
    return await loadImageElement(file)
  }
}

export function imageSize(image: ImageBitmap | HTMLImageElement): SpriteSize {
  return image instanceof HTMLImageElement
    ? { width: image.naturalWidth, height: image.naturalHeight }
    : { width: image.width, height: image.height }
}

/**
 * Overlays both images on one canvas: everything left of the divider through the center
 * comes from `a`, everything right of it from `b`. `angle` is in degrees, 0 = vertical divider.
 */
export function drawCompare(
  a: SpriteSource,
  b: SpriteSource,
  angle: number,
  format: SpriteFormat,
): HTMLCanvasElement {
  const size = compareSize(a, b)

  if (size.width > MAX_CANVAS_SIDE || size.height > MAX_CANVAS_SIDE) {
    // Browsers cap canvas sides (and iOS caps total area); toBlob's null covers the rest.
    throw new Error(
      `Image is too large (${size.width}×${size.height}). Keep each side under ${MAX_CANVAS_SIDE}px.`,
    )
  }

  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available in this browser.')

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size.width, size.height)
  }

  const draw = (source: SpriteSource) => {
    const rect = coverRect(source, size)
    ctx.drawImage(source.image, rect.dx, rect.dy, rect.dw, rect.dh)
  }

  draw(a)

  clipHalf(ctx, size, angle)
  draw(b)
  ctx.restore()

  return canvas
}

export function encodeSprite(
  canvas: HTMLCanvasElement,
  format: SpriteFormat,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Failed to encode the image — it may be too large for this browser.'))
      },
      format,
      format === 'image/png' ? undefined : quality,
    )
  })
}

function clipHalf(ctx: CanvasRenderingContext2D, size: SpriteSize, angle: number) {
  const reach = Math.hypot(size.width, size.height)

  ctx.save()
  ctx.translate(size.width / 2, size.height / 2)
  ctx.rotate((angle * Math.PI) / 180)
  ctx.beginPath()
  ctx.rect(0, -reach, reach, reach * 2)
  ctx.clip()

  // The clip is already in device space, so draw in canvas coordinates from here on.
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()

    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Unsupported image format.'))
    }

    img.src = url
  })
}
