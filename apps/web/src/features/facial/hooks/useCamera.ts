import { useCallback, useEffect, useRef, useState } from 'react'

const PRESENCE_SAMPLE_WIDTH = 64
const PRESENCE_SAMPLE_HEIGHT = 48
const PRESENCE_MOTION_THRESHOLD = 4.5
const PRESENCE_HEARTBEAT_MS = 30_000

interface NativeFaceDetector {
  detect(source: CanvasImageSource): Promise<Array<{ boundingBox?: DOMRectReadOnly }>>
}

type NativeFaceDetectorConstructor = new (options?: {
  fastMode?: boolean
  maxDetectedFaces?: number
}) => NativeFaceDetector

interface WindowWithFaceDetector extends Window {
  FaceDetector?: NativeFaceDetectorConstructor
}

export function averageFrameDifference(
  previous: Uint8ClampedArray,
  current: Uint8ClampedArray,
): number {
  const length = Math.min(previous.length, current.length)
  if (length === 0) return 0
  let diff = 0
  let samples = 0
  for (let index = 0; index + 2 < length; index += 16) {
    diff +=
      Math.abs(current[index] - previous[index]) +
      Math.abs(current[index + 1] - previous[index + 1]) +
      Math.abs(current[index + 2] - previous[index + 2])
    samples += 3
  }
  return samples === 0 ? 0 : diff / samples
}

function describeCameraError(error: unknown): string {
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'A câmera exige HTTPS ou localhost e um navegador compatível.'
  }
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return 'Permissão de câmera negada. Autorize o acesso nas configurações do navegador e tente novamente.'
    }
    if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      return 'Nenhuma câmera encontrada neste dispositivo.'
    }
    if (error.name === 'NotReadableError') {
      return 'A câmera está em uso por outro aplicativo ou não pôde ser iniciada.'
    }
  }
  return 'Não foi possível iniciar a câmera.'
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const detectorRef = useRef<NativeFaceDetector | null>(null)
  const lastMotionDataRef = useRef<Uint8ClampedArray | null>(null)
  const lastProbeAtRef = useRef(0)
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resetPresenceState = useCallback(() => {
    lastMotionDataRef.current = null
    lastProbeAtRef.current = 0
  }, [])

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    resetPresenceState()
    setActive(false)
  }, [resetPresenceState])

  const start = useCallback(async () => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('A câmera exige HTTPS ou localhost e um navegador compatível.')
      return false
    }
    try {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      streamRef.current = stream
      resetPresenceState()
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => undefined)
      }
      setActive(true)
      return true
    } catch (err) {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      setActive(false)
      setError(describeCameraError(err))
      return false
    }
  }, [resetPresenceState])

  const capture = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) return null
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) return null
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.9)
    })
  }, [])

  const markProbe = useCallback(() => {
    lastProbeAtRef.current = Date.now()
  }, [])

  const hasPresence = useCallback(async (): Promise<boolean> => {
    const video = videoRef.current
    if (!video || video.readyState < 2 || !video.videoWidth) return false

    const FaceDetector = (window as WindowWithFaceDetector).FaceDetector
    if (FaceDetector) {
      try {
        if (!detectorRef.current) {
          detectorRef.current = new FaceDetector({ fastMode: true, maxDetectedFaces: 3 })
        }
        const faces = await detectorRef.current.detect(video)
        if (faces.length > 0) return true
        return Date.now() - lastProbeAtRef.current >= PRESENCE_HEARTBEAT_MS
      } catch {
        detectorRef.current = null
      }
    }

    const canvas = document.createElement('canvas')
    canvas.width = PRESENCE_SAMPLE_WIDTH
    canvas.height = PRESENCE_SAMPLE_HEIGHT
    const context = canvas.getContext('2d')
    if (!context) return true
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data
    const previous = lastMotionDataRef.current
    lastMotionDataRef.current = data
    if (!previous) return true
    const difference = averageFrameDifference(previous, data)
    return (
      difference > PRESENCE_MOTION_THRESHOLD ||
      Date.now() - lastProbeAtRef.current >= PRESENCE_HEARTBEAT_MS
    )
  }, [])

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  return { videoRef, active, error, start, stop, capture, hasPresence, markProbe }
}
