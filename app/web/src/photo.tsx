import { useEffect, useRef, useState } from 'react'
import { api, type AboutPhoto, type StoryPhoto } from './api.ts'
import { applyDictated, DictateButton, cancelDictated, intoEmpty, settleDictated, useSought } from './notes.tsx'
import { SaidBy } from './said.tsx'
import { Form, Problem, useAction } from './parts.tsx'
import { hashOf } from './stories.ts'
import type { Text } from './text.ts'

export const MAX_PHOTOS = 5
const MAX_SIDE = 1400
const FALLBACK_SIDE = 1100
const MAX_BYTES = 1_800_000

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'V'
  return parts.slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}

/**
 * Compresses and resizes a photograph in the browser before upload:
 * - Caps the longest side to 1400 px so phone photos drop from 8–12 MB to ~150–300 KB.
 * - Redraws through Canvas, which applies EXIF orientation and strips GPS/camera EXIF metadata.
 */
export async function preparePhoto(file: File): Promise<{ blob: Blob; mime: 'image/jpeg'; width: number; height: number }> {
  if (!file.type.startsWith('image/')) throw new Error('photo_kind')

  let source: CanvasImageSource
  let srcW = 0
  let srcH = 0
  let cleanup = () => {}

  if ('createImageBitmap' in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      source = bmp
      srcW = bmp.width
      srcH = bmp.height
      cleanup = () => bmp.close()
    } catch {
      const loaded = await loadHtmlImage(file)
      source = loaded.img
      srcW = loaded.img.naturalWidth
      srcH = loaded.img.naturalHeight
      cleanup = loaded.cleanup
    }
  } else {
    const loaded = await loadHtmlImage(file)
    source = loaded.img
    srcW = loaded.img.naturalWidth
    srcH = loaded.img.naturalHeight
    cleanup = loaded.cleanup
  }

  try {
    if (!srcW || !srcH) throw new Error('photo_kind')
    const encode = (maxSide: number, quality: number) => new Promise<{ blob: Blob; width: number; height: number }>((resolve, reject) => {
      const scale = Math.min(1, maxSide / Math.max(srcW, srcH))
      const width = Math.max(1, Math.round(srcW * scale))
      const height = Math.max(1, Math.round(srcH * scale))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return reject(new Error('photo_kind'))
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(source, 0, 0, width, height)
      canvas.toBlob((blob) => (blob ? resolve({ blob, width, height }) : reject(new Error('photo_kind'))), 'image/jpeg', quality)
    })

    let out = await encode(MAX_SIDE, 0.82)
    if (out.blob.size > MAX_BYTES) out = await encode(FALLBACK_SIDE, 0.72)
    if (out.blob.size > MAX_BYTES) out = await encode(900, 0.65)
    return { ...out, mime: 'image/jpeg' }
  } finally {
    cleanup()
  }
}

function loadHtmlImage(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve({ img, cleanup: () => URL.revokeObjectURL(url) })
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('photo_kind')) }
    img.src = url
  })
}

/** Round avatar showing the person's main photograph, falling back cleanly to initials. */
export function Avatar({ name, src, size = 'lg' }: { name: string; src?: string | null; size?: 'lg' | 'md' | 'sm' }) {
  const [broken, setBroken] = useState(false)
  useEffect(() => { setBroken(false) }, [src])
  const showImg = Boolean(src && !broken)
  return (
    <div className={`avatar-circle avatar-${size}${showImg ? ' has-photo' : ''}`} aria-hidden={!showImg || undefined}>
      {showImg ? (
        <img src={src!} alt={name} className="avatar-img" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        initialsOf(name)
      )}
    </div>
  )
}

type PendingUpload = {
  blob: Blob
  mime: 'image/jpeg'
  previewUrl: string
  caption: string
  year: string
  main: boolean
}

type PhotoItem = StoryPhoto & { main?: boolean }

/** Up to 5 photographs (for profile or for a story) with client-side compression, captions, years, optional main portrait selection, and full-size viewer. */
export function PhotoGallery<T extends PhotoItem = AboutPhoto>({
  t,
  photos,
  urlOf,
  readOnly = false,
  able = false,
  allowMain = true,
  uploadPath = '/me/about/photos',
  title,
  lead,
  privacyHint,
  onChange,
  beside,
}: {
  t: Text
  photos: T[]
  urlOf: (photoId: string) => string
  readOnly?: boolean
  able?: boolean
  allowMain?: boolean
  uploadPath?: string
  title?: string
  lead?: string
  privacyHint?: string
  onChange?: (next: T[]) => void
  /** What the photographs belong to, for the voices of their captions; see said.tsx. */
  beside?: string
}) {
  const [pending, setPending] = useState<PendingUpload | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [localError, setLocalError] = useState('')
  const [editing, setEditing] = useState<{ id: string; caption: string; year: string } | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [viewing, setViewing] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { busy, error, run } = useAction(t)
  // The photographs of a person are on one page whatever the address bar says; those of a story are on the page of the story.
  const where = uploadPath === '/me/about/photos' ? '#/about|' : ''
  useSought(`${where}photo`, ([id]) => {
    const p = photos.find((x) => x.id === id)
    if (p && !readOnly) setEditing({ id: p.id, caption: p.caption, year: p.year })
  }, photos.length > 0)

  useEffect(() => () => {
    if (pending?.previewUrl) URL.revokeObjectURL(pending.previewUrl)
  }, [pending?.previewUrl])

  useEffect(() => {
    if (viewing === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewing(null)
      else if (e.key === 'ArrowRight' && photos.length > 1) setViewing((i) => (i === null ? null : (i + 1) % photos.length))
      else if (e.key === 'ArrowLeft' && photos.length > 1) setViewing((i) => (i === null ? null : (i - 1 + photos.length) % photos.length))
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [viewing, photos.length])

  const cancelPending = () => {
    if (pending?.previewUrl) URL.revokeObjectURL(pending.previewUrl)
    setPending(null)
    setLocalError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  const pickFile = async (file: File | undefined) => {
    if (!file) return
    setLocalError('')
    setPreparing(true)
    try {
      const prepared = await preparePhoto(file)
      if (pending?.previewUrl) URL.revokeObjectURL(pending.previewUrl)
      setPending({
        blob: prepared.blob,
        mime: prepared.mime,
        previewUrl: URL.createObjectURL(prepared.blob),
        caption: '',
        year: '',
        main: photos.length === 0,
      })
    } catch {
      setLocalError(t.errors.photo_kind!)
    } finally {
      setPreparing(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const upload = () => run(async () => {
    if (!pending) return
    const params = new URLSearchParams()
    if (pending.caption.trim()) params.set('caption', pending.caption.trim())
    if (pending.year.trim()) params.set('year', pending.year.trim())
    if (allowMain) params.set('main', pending.main ? 'true' : 'false')
    const sha = await hashOf(await pending.blob.arrayBuffer())
    const reply = await api<{ photo: T; items: T[] }>('POST', `${uploadPath}?${params.toString()}`, pending.blob, {
      'Content-Type': pending.mime,
      'X-Part-SHA256': sha,
    })
    settleDictated((home) => home.replace('photo.new.', `photo.${reply.photo.id}.`))
    onChange?.(reply.items)
    cancelPending()
  })

  const makeMain = (id: string) => run(async () => {
    const reply = await api<{ items: T[] }>('PATCH', `${uploadPath}/${id}`, { main: true })
    onChange?.(reply.items)
  })

  const saveEdit = () => run(async () => {
    if (!editing) return
    const reply = await api<{ items: T[] }>('PATCH', `${uploadPath}/${editing.id}`, {
      caption: editing.caption.trim(),
      year: editing.year.trim(),
    })
    settleDictated()
    onChange?.(reply.items)
    setEditing(null)
  })
  /** The person has left without an answer: only this one field is saved. */
  const accept = (field: 'caption' | 'year', most: number) => async (words?: string) => {
    const { id, [field]: written } = editing!
    const text = intoEmpty(photos.find((p) => p.id === id)?.[field], (words ?? written).trim().slice(0, most))
    onChange?.((await api<{ items: T[] }>('PATCH', `${uploadPath}/${id}`, { [field]: text })).items)
  }

  const remove = (id: string) => run(async () => {
    const reply = await api<{ items: T[] }>('DELETE', `${uploadPath}/${id}`)
    onChange?.(reply.items)
    setRemoving(null)
    setViewing(null)
  })

  if (readOnly && photos.length === 0) return null

  const activePhoto = viewing !== null ? photos[viewing] : null
  const heading = title ?? t.about.photosTitle
  const subtitle = lead ?? t.about.photosLead
  const note = privacyHint ?? t.about.photoPrivacyHint

  return (
    <div className="photo-section">
      <div className="chapter-head">
        <h3>{heading}{photos.length > 0 ? ` · ${photos.length} / ${MAX_PHOTOS}` : ''}</h3>
        {!readOnly && <span className="hint after">{subtitle}</span>}
      </div>

      {photos.length > 0 && (
        <div className="photo-grid">
          {photos.map((p, idx) => (
            <figure key={p.id} className={`photo-card${allowMain && p.main ? ' is-main' : ''}${editing?.id === p.id || removing === p.id ? ' is-open' : ''}`}>
              <button type="button" className="photo-thumb-btn" onClick={() => setViewing(idx)} aria-label={p.caption || t.about.photoOpen}>
                <img src={urlOf(p.id)} alt={p.caption || heading} className="photo-thumb" loading="lazy" />
                {allowMain && p.main && <span className="photo-main-badge">{t.about.photoMain}</span>}
              </button>
              {(p.year || p.caption) && (
                <figcaption className="photo-caption">
                  {p.year && <span className="photo-year">{p.year} <SaidBy t={t} beside={beside} field={`photo.${p.id}.year`} /></span>}
                  {p.caption && <span>{p.caption} <SaidBy t={t} beside={beside} field={`photo.${p.id}.caption`} /></span>}
                </figcaption>
              )}

              {!readOnly && editing?.id === p.id && (
                <div className="editor-box photo-editor">
                  <Form onSubmit={saveEdit}>
                    <label>{t.about.photoCaption}<input maxLength={240} value={editing.caption} placeholder={t.about.photoCaptionPlaceholder} onChange={(e) => setEditing({ ...editing, caption: e.target.value })} /></label>
                    <DictateButton t={t} place={`${where}photo.${p.id}.caption`} home={`${beside}:photo.${p.id}.caption`} accept={accept('caption', 240)} compact able={able} hasText={Boolean(editing.caption.trim())} disabled={busy} onText={(w, m) => setEditing((cur) => (cur ? { ...cur, caption: applyDictated(cur.caption, w, m).slice(0, 240) } : cur))} />
                    <label>{t.about.photoYear}<input maxLength={40} value={editing.year} placeholder={t.about.photoYearPlaceholder} onChange={(e) => setEditing({ ...editing, year: e.target.value })} /></label>
                    <DictateButton t={t} place={`${where}photo.${p.id}.year`} home={`${beside}:photo.${p.id}.year`} accept={accept('year', 40)} compact able={able} hasText={Boolean(editing.year.trim())} disabled={busy} onText={(w, m) => setEditing((cur) => (cur ? { ...cur, year: applyDictated(cur.year, w, m).slice(0, 40) } : cur))} />
                    <p className="row" style={{ marginBottom: 0 }}>
                      <button className="main small-btn" disabled={busy}>{t.profile.save}</button>
                      <button type="button" className="link" onClick={() => { cancelDictated(); setEditing(null) }}>{t.confirm.cancel}</button>
                    </p>
                  </Form>
                </div>
              )}

              {!readOnly && editing?.id !== p.id && (
                removing === p.id ? (
                  <div className="confirm-inline">
                    <p><b>{t.about.photoRemoveConfirm}</b></p>
                    <p className="row">
                      <button type="button" className="danger small-btn" disabled={busy} onClick={() => remove(p.id)}>{t.about.photoRemoveYes}</button>
                      <button type="button" className="quiet small-btn" onClick={() => setRemoving(null)}>{t.confirm.cancel}</button>
                    </p>
                  </div>
                ) : (
                  <div className="photo-actions">
                    {allowMain && !p.main && <button type="button" className="quiet small-btn" disabled={busy} onClick={() => makeMain(p.id)}>{t.about.photoMakeMain}</button>}
                    <button type="button" className="link" disabled={busy} onClick={() => { setEditing({ id: p.id, caption: p.caption, year: p.year }); setRemoving(null) }}>{t.about.photoEdit}</button>
                    <button type="button" className="link" disabled={busy} onClick={() => { setRemoving(p.id); setEditing(null) }}>{t.assistant.drop}</button>
                  </div>
                )
              )}
            </figure>
          ))}
        </div>
      )}

      {!readOnly && pending && (
        <div className="editor-box photo-draft">
          <h3>{t.about.photoPreviewTitle}</h3>
          <img src={pending.previewUrl} alt="" className="photo-draft-img" />
          <p className="hint after" style={{ marginBottom: '0.75rem' }}>
            {t.about.photoReadyHint} ({Math.max(1, Math.round(pending.blob.size / 1024))} KB)
          </p>
          <Form onSubmit={upload}>
            <label>{t.about.photoCaption}<input maxLength={240} value={pending.caption} placeholder={t.about.photoCaptionPlaceholder} onChange={(e) => setPending((cur) => (cur ? { ...cur, caption: e.target.value } : cur))} /></label>
            <DictateButton t={t} place={`${where}photo.new.caption`} home={`${beside}:photo.new.caption`} compact able={able} hasText={Boolean(pending.caption.trim())} disabled={busy} onText={(w, m) => setPending((cur) => (cur ? { ...cur, caption: applyDictated(cur.caption, w, m).slice(0, 240) } : cur))} />
            <label>{t.about.photoYear}<input maxLength={40} value={pending.year} placeholder={t.about.photoYearPlaceholder} onChange={(e) => setPending((cur) => (cur ? { ...cur, year: e.target.value } : cur))} /></label>
            <DictateButton t={t} place={`${where}photo.new.year`} home={`${beside}:photo.new.year`} compact able={able} hasText={Boolean(pending.year.trim())} disabled={busy} onText={(w, m) => setPending((cur) => (cur ? { ...cur, year: applyDictated(cur.year, w, m).slice(0, 40) } : cur))} />
            {allowMain && photos.length > 0 && (
              <label className="tick" style={{ marginBottom: '0.9rem' }}>
                <input type="checkbox" checked={pending.main} onChange={(e) => setPending((cur) => (cur ? { ...cur, main: e.target.checked } : cur))} />
                <span>{t.about.photoSetMain}</span>
              </label>
            )}
            <p className="row" style={{ marginBottom: 0 }}>
              <button className="speak-go" disabled={busy}>{t.about.photoSave}</button>
              <button type="button" className="quiet" disabled={busy} onClick={cancelPending}>{t.confirm.cancel}</button>
            </p>
          </Form>
        </div>
      )}

      {!readOnly && !pending && photos.length < MAX_PHOTOS && (
        <div className="photo-add-row">
          <input ref={inputRef} type="file" accept="image/*" hidden style={{ display: 'none' }} disabled={busy || preparing} onChange={(e) => void pickFile(e.target.files?.[0])} />
          <button type="button" className="speak-go photo-add-btn" disabled={busy || preparing} onClick={() => inputRef.current?.click()}>
            {preparing ? t.about.photoPreparing : t.about.photoAdd}
          </button>
          <p className="hint after" style={{ marginBottom: 0 }}>{note}</p>
        </div>
      )}

      {!readOnly && photos.length >= MAX_PHOTOS && !pending && (
        <p className="hint after" style={{ marginTop: '0.6rem', marginBottom: 0 }}>{t.about.photoLimitReached}</p>
      )}

      <Problem>{localError || error}</Problem>

      {activePhoto && (
        <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label={activePhoto.caption || t.about.photosTitle} onClick={() => setViewing(null)}>
          <div className="photo-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <img src={urlOf(activePhoto.id)} alt={activePhoto.caption || t.about.photosTitle} className="photo-lightbox-img" />
            {(activePhoto.year || activePhoto.caption) && (
              <p className="photo-lightbox-cap">
                {activePhoto.year && <b>{activePhoto.year}</b>}
                {activePhoto.year && activePhoto.caption && ' · '}
                {activePhoto.caption}
              </p>
            )}
            <div className="photo-lightbox-bar">
              {photos.length > 1 && (
                <span className="row tight">
                  <button type="button" className="quiet small-btn" onClick={() => setViewing((viewing! - 1 + photos.length) % photos.length)}>{t.about.photoPrev}</button>
                  <button type="button" className="quiet small-btn" onClick={() => setViewing((viewing! + 1) % photos.length)}>{t.about.photoNext}</button>
                </span>
              )}
              <button type="button" className="main small-btn" onClick={() => setViewing(null)}>{t.tree.close}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
