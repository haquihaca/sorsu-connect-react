import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import Modal from './Modal'
import { useToast } from '../context/ToastContext'
import type { EvidenceFile } from '../services/evidence'

const MAX_SECONDS = 15
const MAX_IMAGE_MB = 10
const MAX_VIDEO_MB = 25
const CONSENT_KEY = 'scms_file_ok'

const hasConsent = () => {
  try {
    return sessionStorage.getItem(CONSENT_KEY) === '1'
  } catch {
    return false
  }
}
const rememberConsent = () => {
  try {
    sessionStorage.setItem(CONSENT_KEY, '1')
  } catch {
  }
}

const getVideoDuration = (file: File) =>
  new Promise<number>((resolve, reject) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve(video.duration)
    }
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('unreadable'))
    }
    video.src = url
  })

const compressImage = (file: File, maxSide = 1280, quality = 0.8) =>
  new Promise<Blob>((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('compress'))), 'image/jpeg', quality)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('unreadable'))
    }
    img.src = url
  })

interface Props {
  onChange: (file: EvidenceFile | null) => void
}

export default function EvidenceField({ onChange }: Props) {
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const urlRef = useRef<string | null>(null)
  const [preview, setPreview] = useState<{ url: string; kind: 'image' | 'video' } | null>(null)
  const [error, setError] = useState('')
  const [consentOpen, setConsentOpen] = useState(false)

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
  }, [])

  const clear = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    setPreview(null)
    if (inputRef.current) inputRef.current.value = ''
    onChange(null)
  }

  const reject = (message: string) => {
    clear()
    setError(message)
    toast(message, 'error')
  }

  const onPick = async () => {
    const file = inputRef.current?.files?.[0]
    if (!file) {
      clear()
      return
    }
    setError('')

    const isImage = file.type.startsWith('image/')
    const isVideo = file.type.startsWith('video/')
    if (!isImage && !isVideo) return reject('Please choose a photo or a short video clip.')
    if (isImage && file.size > MAX_IMAGE_MB * 1024 * 1024) return reject(`Photos must be under ${MAX_IMAGE_MB} MB.`)
    if (isVideo && file.size > MAX_VIDEO_MB * 1024 * 1024) return reject(`Videos must be under ${MAX_VIDEO_MB} MB.`)

    try {
      let blob: Blob = file
      if (isVideo) {
        const seconds = await getVideoDuration(file)
        if (!Number.isFinite(seconds)) return reject('This video could not be read. Try another file.')
        if (seconds > MAX_SECONDS + 0.5) {
          return reject(`That video is ${Math.round(seconds)} seconds long. The limit is ${MAX_SECONDS} seconds.`)
        }
      } else {
        blob = await compressImage(file)
      }

      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      const url = URL.createObjectURL(blob)
      urlRef.current = url
      const kind = isVideo ? 'video' : 'image'
      setPreview({ url, kind })
      onChange({ blob, kind, name: file.name })
    } catch {
      reject('This file could not be read. Try a different photo or video.')
    }
  }

  return (
    <div className="field">
      <label htmlFor="evidence">Evidence (optional)</label>
      <input
        ref={inputRef}
        type="file"
        id="evidence"
        accept="image/*,video/*"
        aria-invalid={error ? true : undefined}
        onClick={(e) => {
          if (!hasConsent()) {
            e.preventDefault()
            setConsentOpen(true)
          }
        }}
        onChange={() => void onPick()}
      />
      <p className="field-hint">Attach one photo or a video clip of up to {MAX_SECONDS} seconds.</p>

      {preview && (
        <div className="evidence-preview">
          <div>
            {preview.kind === 'video' ? (
              <video src={preview.url} controls preload="metadata" />
            ) : (
              <img src={preview.url} alt="Preview of the selected evidence photo" />
            )}
          </div>
          <button type="button" className="btn btn-light btn-sm" onClick={clear}>Remove file</button>
        </div>
      )}
      {error && <p className="field-error">{error}</p>}

      <Modal open={consentOpen} onClose={() => setConsentOpen(false)} labelledBy="consent-title">
        <div className="modal-head" style={{ alignItems: 'center' }}>
          <h2 id="consent-title" style={{ fontSize: '1.2rem' }}>Allow access to your files?</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close"
            onClick={() => setConsentOpen(false)}
            style={{ width: 36, height: 36, background: '#e4e4e4' }}
          >
            <X className="icon" />
          </button>
        </div>
        <p className="muted">
          SorSU Connect would like to open your device's file picker so you can attach a photo or a short video
          (up to {MAX_SECONDS} seconds) as evidence. Only the file you choose will be used.
        </p>
        <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-light" onClick={() => setConsentOpen(false)}>Don't allow</button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              rememberConsent()
              setConsentOpen(false)
              inputRef.current?.click()
            }}
          >
            Allow
          </button>
        </div>
      </Modal>
    </div>
  )
}