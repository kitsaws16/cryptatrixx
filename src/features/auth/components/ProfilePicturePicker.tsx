import { useRef, useState, type ChangeEvent, type PointerEvent } from 'react'

export type ProfilePictureShape = 'circle' | 'square' | 'rectangle'

interface ProfilePicturePickerProps {
  value: string
  shape: ProfilePictureShape
  onChange: (value: string, shape: ProfilePictureShape) => void
}

const shapeSizes: Record<ProfilePictureShape, { width: number; height: number }> = {
  circle: { width: 512, height: 512 },
  square: { width: 512, height: 512 },
  rectangle: { width: 640, height: 360 },
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read this image.'))
    image.src = source
  })
}

export default function ProfilePicturePicker({ value, shape, onChange }: ProfilePicturePickerProps) {
  const [source, setSource] = useState(value)
  const [zoom, setZoom] = useState(100)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 })

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      setSource(String(reader.result))
      setZoom(100)
      setPan({ x: 0, y: 0 })
    }
    reader.readAsDataURL(file)
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (shape !== 'circle') return
    setDragging(true)
    dragStart.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (!dragging) return
    setPan({
      x: Math.max(-50, Math.min(50, dragStart.current.panX + (event.clientX - dragStart.current.x) / 3)),
      y: Math.max(-50, Math.min(50, dragStart.current.panY + (event.clientY - dragStart.current.y) / 3)),
    })
  }

  async function cropImage() {
    if (!source) return
    const image = await loadImage(source)
    const { width, height } = shapeSizes[shape]
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return

    context.clearRect(0, 0, width, height)
    if (shape === 'circle') {
      context.save()
      context.beginPath()
      context.arc(width / 2, height / 2, width / 2, 0, Math.PI * 2)
      context.clip()
    }

    if (shape === 'circle') {
      const baseScale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
      const scale = baseScale * (zoom / 100)
      const visibleWidth = width / scale
      const visibleHeight = height / scale
      const sourceWidth = Math.min(image.naturalWidth, visibleWidth)
      const sourceHeight = Math.min(image.naturalHeight, visibleHeight)
      const sourceX = Math.max(0, Math.min(
        image.naturalWidth - sourceWidth,
        (image.naturalWidth - sourceWidth) / 2 - (pan.x / 50) * sourceWidth * 0.35,
      ))
      const sourceY = Math.max(0, Math.min(
        image.naturalHeight - sourceHeight,
        (image.naturalHeight - sourceHeight) / 2 - (pan.y / 50) * sourceHeight * 0.35,
      ))
      context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height)
      context.restore()
    } else {
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight)
      const drawWidth = image.naturalWidth * scale
      const drawHeight = image.naturalHeight * scale
      context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
    }

    onChange(canvas.toDataURL(shape === 'circle' ? 'image/png' : 'image/jpeg', 0.88), shape)
  }

  return (
    <div className="profile-picture-picker">
      <div className="profile-picture-shapes" role="radiogroup" aria-label="Profile picture shape">
        {(['circle', 'square', 'rectangle'] as ProfilePictureShape[]).map((option) => (
          <button
            type="button"
            role="radio"
            aria-checked={shape === option}
            className={shape === option ? 'selected' : ''}
            key={option}
            onClick={() => onChange(value, option)}
          >
            {option}
          </button>
        ))}
      </div>
      <label className="button button-secondary profile-picture-upload">
        Choose image
        <input type="file" accept="image/*" onChange={selectFile} />
      </label>
      {source ? (
        <>
          <div
            className={`profile-picture-preview profile-picture-preview-${shape}`}
            onPointerDown={startDrag}
            onPointerMove={drag}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
          >
            <img
              src={source}
              alt="Profile picture preview"
              style={shape === 'circle'
                ? { transform: `translate(${pan.x * 0.15}%, ${pan.y * 0.15}%) scale(${zoom / 100})` }
                : undefined}
            />
          </div>
          {shape === 'circle' && (
            <label className="profile-picture-zoom">
              <span>Zoom</span>
              <input type="range" min="100" max="250" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
            </label>
          )}
          <button type="button" className="button button-secondary" onClick={() => void cropImage()}>
            Apply profile picture
          </button>
        </>
      ) : (
        <p className="profile-picture-empty">No image selected.</p>
      )}
    </div>
  )
}
