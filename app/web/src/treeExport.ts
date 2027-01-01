import { treeSvg, type TreePicture } from './treePicture.ts'

const asData = (blob: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(blob) })

/** Draws the whole family tree on this device and saves it as a large picture. Nothing is sent anywhere. `photoOf` gives the address of a photograph. */
export async function downloadTreePng(picture: TreePicture) {
  const photos = new Map<string, string>()
  await Promise.all(picture.layout.nodes.map(async ({ id }) => {
    const src = picture.photoOf?.(id)
    // A photograph that did not load must not take the whole picture with it: the first letters of the name stand there instead.
    const r = src ? await fetch(src).catch(() => null) : null
    if (r?.ok) photos.set(id, await asData(await r.blob()))
  }))
  const svg = treeSvg({ ...picture, photoOf: (id) => photos.get(id) })
  const [, width, height] = svg.match(/width="(\d+)" height="(\d+)"/)!.map(Number)
  const image = new Image()
  image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  await image.decode()
  // Telephones refuse very large canvases.
  const scale = Math.min(2, 8000 / Math.max(width!, height!), Math.sqrt(16_000_000 / (width! * height!)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width! * scale)
  canvas.height = Math.round(height! * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  URL.revokeObjectURL(image.src)
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('The picture was not drawn')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'vestigia-family-tree.png'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 4000)
}
