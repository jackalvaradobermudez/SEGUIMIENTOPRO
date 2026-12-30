'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { CameraOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createScanGate, normalizeCode } from '@/lib/barcodes'

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'] as const
const PAUSE_MS = 90

/** Safari no trae lector propio: se usa el mismo en todos los navegadores, servido desde la app. */
async function loadDetector() {
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
  const wasm = new URL('zxing-wasm/reader/zxing_reader.wasm', import.meta.url).toString()
  prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasm : prefix + path) } })
  return new BarcodeDetector({ formats: [...FORMATS] })
}

function cameraError(error: unknown) {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError') return 'No diste permiso para usar la cámara. Actívalo en los ajustes del navegador o escribe el código.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No encontramos una cámara. Escribe el código del empaque.'
  return 'No se pudo abrir la cámara. Escribe el código del empaque.'
}

/** Cámara y campo para escribir el código; también recibe los lectores USB, que escriben y dan Enter. */
export function BarcodeScanner({ onCode, paused = false }: { onCode: (code: string) => void; paused?: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [typed, setTyped] = useState('')

  const handleRead = useEffectEvent((code: string) => {
    if (paused) return
    navigator.vibrate?.(60)
    onCode(code)
  })

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined

    async function start() {
      try {
        if (!navigator.mediaDevices) throw new Error('sin cámara')
        const opened = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        })
        // Si se cerró mientras pedía permiso, la cámara no puede quedar encendida.
        if (stopped) return opened.getTracks().forEach((t) => t.stop())
        stream = opened
        const element = video.current!
        element.srcObject = stream
        await element.play()
        const detector = await loadDetector()
        const accept = createScanGate()

        const read = async () => {
          if (stopped) return
          if (element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            const [found] = await detector.detect(element)
            const code = found && normalizeCode(found.rawValue)
            if (!stopped && code && accept(code, performance.now())) handleRead(code)
          }
          if (!stopped) timer = setTimeout(() => void read().catch(fail), PAUSE_MS)
        }
        await read()
        if (!stopped) setReady(true)
      } catch (e) {
        fail(e)
      }
    }
    function fail(e: unknown) {
      if (stopped) return
      stream?.getTracks().forEach((t) => t.stop())
      setError(cameraError(e))
    }
    void start()

    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className="flex items-center gap-3 rounded-xl bg-slate-100 p-4 text-sm">
          <CameraOff size={24} className="shrink-0 text-slate-500" aria-hidden />
          {error}
        </p>
      ) : (
        <div className="relative aspect-[4/3] max-h-[38dvh] w-full overflow-hidden rounded-xl bg-slate-900" data-ready={ready} id="scanner-view">
          <video ref={video} muted playsInline className="h-full w-full object-cover" aria-label="Imagen de la cámara" />
          <div className="pointer-events-none absolute inset-x-[12%] inset-y-[28%] rounded-lg border-2 border-white/90" aria-hidden />
          <p className="absolute inset-x-0 bottom-2 text-center text-sm font-medium text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
            {ready ? 'Pon el código dentro del recuadro' : 'Abriendo la cámara…'}
          </p>
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const code = normalizeCode(typed)
          if (!code) return
          setTyped('')
          onCode(code)
        }}
      >
        <Input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="O escribe el código"
          aria-label="Código del empaque"
          autoComplete="off"
          id="typed-code"
          className="h-10 flex-1 text-base"
        />
        <Button type="submit" variant="outline" className="h-10 px-4" disabled={!normalizeCode(typed)}>
          Buscar
        </Button>
      </form>
    </div>
  )
}
