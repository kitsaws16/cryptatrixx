import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react'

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

  useEffect(() => {
    const stopDragging = () => setDragging(false)
    window.addEventListener('blur', stopDragging)
    return () => window.removeEventListener('blur', stopDragging)
  }, [])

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
    if (event.button !== 0) return
    setDragging(true)
    dragStart.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (!dragging) return
    const sensitivity = 45
    setPan({
      x: Math.max(-2, Math.min(2, dragStart.current.panX + (event.clientX - dragStart.current.x) / sensitivity)),
      y: Math.max(-2, Math.min(2, dragStart.current.panY + (event.clientY - dragStart.current.y) / sensitivity)),
    })
  }

  function stopDrag(event: PointerEvent<HTMLDivElement>) {
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  async function applyImage() {
    if (!source) return
    const image = await loadImage(source)
    const outputSize = 800
    const zoomScale = zoom / 100
    const cropSize = Math.min(image.naturalWidth, image.naturalHeight) / zoomScale
    const centerX = image.naturalWidth / 2 + pan.x * cropSize * 0.35
    const centerY = image.naturalHeight / 2 + pan.y * cropSize * 0.35
    const sourceX = Math.max(0, Math.min(image.naturalWidth - cropSize, centerX - cropSize / 2))
    const sourceY = Math.max(0, Math.min(image.naturalHeight - cropSize, centerY - cropSize / 2))
    const canvas = document.createElement('canvas')
    canvas.width = outputSize
    canvas.height = outputSize
    const context = canvas.getContext('2d')
    if (!context) return
    context.fillStyle = '#100b0c'
    context.fillRect(0, 0, outputSize, outputSize)
    context.drawImage(image, sourceX, sourceY, cropSize, cropSize, 0, 0, outputSize, outputSize)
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
            className={`profile-picture-preview profile-picture-crop-stage${dragging ? ' dragging' : ''}`}
            onPointerDown={startDrag}
            onPointerMove={drag}
            onPointerUp={stopDrag}
            onPointerCancel={stopDrag}
            onLostPointerCapture={() => setDragging(false)}
          >
            <img
              src={source}
              alt="Profile picture preview"
              style={{ transform: `translate(${pan.x * 14}px, ${pan.y * 14}px) scale(${zoom / 100})` }}
            />
            <div className="profile-picture-crop-circle" aria-hidden="true" />
          </div>
          <label className="profile-picture-zoom">
            <span>Zoom</span>
            <input type="range" min="100" max="300" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
          </label>
          <div className="profile-picture-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setZoom(100)
                setPan({ x: 0, y: 0 })
              }}
            >
              Reset
            </button>
            <button type="button" className="button button-primary" onClick={() => void applyImage()}>
              Apply profile picture
            </button>
          </div>
        </>
      ) : (
        <p className="profile-picture-empty">No image selected.</p>
      )}
    </div>
  )
}
