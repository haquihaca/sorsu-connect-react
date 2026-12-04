import { AppError } from '../utils/authErrors'
import type { Attachment } from '../types'

export interface EvidenceFile {
  blob: Blob
  kind: 'image' | 'video'
  name: string
}

const CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined
const PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined

export async function uploadEvidence(file: EvidenceFile): Promise<Attachment> {
  if (!CLOUD || !PRESET) throw new AppError('Evidence upload is not set up yet. Please contact the administrator.')

  const form = new FormData()
  form.append('file', file.blob, file.name)
  form.append('upload_preset', PRESET)

  let res: Response
  try {
    res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/${file.kind}/upload`, { method: 'POST', body: form })
  } catch {
    throw new AppError('Network problem while uploading the evidence. Please try again.')
  }
  if (!res.ok) {
    console.error(await res.text())
    throw new AppError('The evidence file could not be uploaded. Try a smaller file.')
  }
  const data = (await res.json()) as { secure_url: string }
  return { url: data.secure_url, kind: file.kind, name: file.name }
}