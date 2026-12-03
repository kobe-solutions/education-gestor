import * as React from 'react'
import { Calendar } from 'lucide-react'
import { Input } from './input'
import { cn } from '@/lib/utils'

function isoToBR(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return ''
  return `${match[3]}/${match[2]}/${match[1]}`
}

function maskDateBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

function brToIso(br: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br)
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return `${match[3]}-${match[2]}-${match[1]}`
}

export interface DateInputProps extends Omit<React.ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> {
  value?: string
  onValueChange: (isoDate: string) => void
}

export function DateInput({
  value = '',
  onValueChange,
  className,
  placeholder = 'dd/mm/aaaa',
  disabled,
  ...props
}: DateInputProps) {
  const [display, setDisplay] = React.useState(() => isoToBR(value))
  const pickerRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    const formatted = isoToBR(value)
    setDisplay((current) => {
      if (!value && current && current.length < 10) return current
      return formatted
    })
  }, [value])

  function handleTextChange(e: React.ChangeEvent<HTMLInputElement>) {
    const masked = maskDateBR(e.target.value)
    setDisplay(masked)

    if (masked.length === 0) {
      onValueChange('')
      return
    }

    if (masked.length === 10) {
      const iso = brToIso(masked)
      if (iso) {
        onValueChange(iso)
      }
    } else if (value) {
      onValueChange('')
    }
  }

  function handleBlur(e: React.FocusEvent<HTMLInputElement>) {
    if (display.length > 0 && display.length < 10) {
      setDisplay('')
      onValueChange('')
    } else if (display.length === 10 && !brToIso(display)) {
      setDisplay('')
      onValueChange('')
    }
    props.onBlur?.(e)
  }

  function openPicker() {
    if (disabled || !pickerRef.current) return
    if (typeof pickerRef.current.showPicker === 'function') {
      pickerRef.current.showPicker()
    } else {
      pickerRef.current.click()
    }
  }

  return (
    <div className="relative">
      <Input
        {...props}
        type="text"
        inputMode="numeric"
        maxLength={10}
        disabled={disabled}
        placeholder={placeholder}
        value={display}
        onChange={handleTextChange}
        onBlur={handleBlur}
        className={cn('pr-9', className)}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        onClick={openPicker}
        aria-label="Abrir calendário"
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
      >
        <Calendar className="h-4 w-4" aria-hidden="true" />
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => {
          const nextIso = e.target.value
          setDisplay(isoToBR(nextIso))
          onValueChange(nextIso)
        }}
        className="sr-only"
      />
    </div>
  )
}
