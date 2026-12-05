import { useEffect, useRef, useState } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { clearDraft, loadDraft, saveDraft } from './draftStorage'
import { useSchoolKey } from './useSchoolKey'
import { useAuth } from '../contexts/AuthContext'

export function useDraftState<T>(
  value: T,
  setValue: (value: T) => void,
  draftName: string,
  enabled = true,
  emptyValue?: T,
  shouldSave?: (value: T) => boolean,
) {
  const { schoolKey } = useSchoolKey()
  const { payload } = useAuth()
  const key = schoolKey && payload?.userId ? `${schoolKey}:${payload.userId}:${draftName}` : null
  const [ready, setReady] = useState(false)
  const [hasDraft, setHasDraft] = useState(false)
  const loadedKey = useRef<string | null>(null)
  const clearedValue = useRef<string | null>(null)

  useEffect(() => {
    loadedKey.current = null
    setReady(false)
    if (!enabled || !key) return
    const saved = loadDraft<T>(key)
    setHasDraft(saved !== null)
    if (saved !== null) setValue(saved)
    else if (emptyValue !== undefined) setValue(emptyValue)
    loadedKey.current = key
    setReady(true)
    return () => {
      if (loadedKey.current === key) loadedKey.current = null
      setReady(false)
    }
  }, [enabled, emptyValue, key, setValue])

  useEffect(() => {
    if (!ready || !enabled || !key || loadedKey.current !== key) return
    const serialized = JSON.stringify(value)
    if (clearedValue.current === serialized) return
    clearedValue.current = null
    if (shouldSave && !shouldSave(value)) return
    saveDraft(key, value)
  }, [enabled, key, ready, shouldSave, value])

  return {
    ready,
    hasDraft,
    clear: () => {
      if (key) clearDraft(key)
      clearedValue.current = JSON.stringify(value)
      setHasDraft(false)
    },
  }
}

export function useDraftForm<T extends FieldValues>(
  form: Pick<UseFormReturn<T>, 'watch' | 'reset' | 'getValues'>,
  draftName: string,
  enabled = true,
  omittedFields: string[] = [],
) {
  const { schoolKey } = useSchoolKey()
  const { payload } = useAuth()
  const key = schoolKey && payload?.userId ? `${schoolKey}:${payload.userId}:${draftName}` : null
  const { watch, reset, getValues } = form
  const omittedKey = omittedFields.join('|')

  useEffect(() => {
    if (!enabled || !key) return

    const saved = loadDraft<Partial<T>>(key)
    if (saved) reset({ ...getValues(), ...saved })

    const subscription = watch((values) => {
      const draft = { ...values }
      for (const field of omittedKey.split('|').filter(Boolean)) delete (draft as Record<string, unknown>)[field]
      saveDraft(key, draft)
    })

    return () => subscription.unsubscribe()
  }, [enabled, getValues, key, omittedKey, reset, watch])

  return {
    clear: () => {
      if (key) clearDraft(key)
    },
  }
}
