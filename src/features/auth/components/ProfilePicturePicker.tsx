import { useRef, useState, type ChangeEvent, type PointerEvent } from 'react'

interface ProfilePicturePickerProps {
  value: string
  onChange: (value: string) => void
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read this image.'))
    image.src = source
  })
}

export default function ProfilePicturePicker({ value, onChange }: ProfilePicturePickerProps) {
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

  async function applyImage() {
    if (!source) return
    const image = await loadImage(source)
    const maxSize = 1200
    const scale = Math.min(maxSize / image.naturalWidth, maxSize / image.naturalHeight)
    const width = Math.max(1, Math.round(image.naturalWidth * scale))
    const height = Math.max(1, Math.round(image.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return
    context.fillStyle = '#100b0c'
    context.fillRect(0, 0, width, height)
    context.drawImage(image, 0, 0, width, height)
    onChange(canvas.toDataURL('image/jpeg', 0.82))
  }

  return (
    <div className="profile-picture-picker">
      <label className="button button-secondary profile-picture-upload">
        Choose image
        <input type="file" accept="image/*" onChange={selectFile} />
      </label>
      {source ? (
        <>
          <div
            className="profile-picture-preview profile-picture-preview-circle"
            onPointerDown={startDrag}
            onPointerMove={drag}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
          >
            <img
              src={source}
              alt="Profile picture preview"
              style={{ transform: `translate(${pan.x * 0.15}%, ${pan.y * 0.15}%) scale(${zoom / 100})` }}
            />
          </div>
          <label className="profile-picture-zoom">
            <span>Zoom</span>
            <input type="range" min="100" max="250" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
          </label>
          <button type="button" className="button button-secondary" onClick={() => void applyImage()}>
            Apply profile picture
          </button>
        </>
      ) : (
        <p className="profile-picture-empty">No image selected.</p>
      )}
    </div>
  )
}
