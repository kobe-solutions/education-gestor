import { useCallback, useEffect, useRef, useState } from 'react'

function describeCameraError(error: unknown): string {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return 'A câmera só funciona em HTTPS ou localhost. Acesse esta página por HTTPS e tente novamente.'
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'A câmera exige HTTPS ou localhost e um navegador compatível. Você ainda pode enviar uma imagem da folha.'
  }
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return 'Permissão de câmera negada. Autorize o acesso à câmera nas configurações do navegador e tente novamente.'
    }
    if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      return 'Nenhuma câmera encontrada neste dispositivo. Você ainda pode enviar uma imagem da folha.'
    }
    if (error.name === 'NotReadableError') {
      return 'A câmera está em uso por outro aplicativo ou não pôde ser iniciada.'
    }
    if (error.name === 'OverconstrainedError') {
      return 'A câmera não suporta a configuração solicitada.'
    }
  }
  return 'Não foi possível iniciar a câmera. Você ainda pode enviar uma imagem da folha.'
}

async function requestCameraStream(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    })
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === 'OverconstrainedError' || error.name === 'NotFoundError')
    ) {
      return navigator.mediaDevices.getUserMedia({ video: true, audio: false })
    }
    throw error
  }
}

export function useOmrCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setActive(false)
  }, [])

  const start = useCallback(async () => {
    setError(null)
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError(describeCameraError(new Error('insecure_context')))
      return false
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(describeCameraError(new Error('unsupported')))
      return false
    }
    try {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      const stream = await requestCameraStream()
      streamRef.current = stream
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
  }, [])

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
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92)
    })
  }, [])

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  return { videoRef, active, error, start, stop, capture }
}
