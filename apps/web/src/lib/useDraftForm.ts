import { useEffect, useState } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { clearDraft, loadDraft, saveDraft } from './draftStorage'
import { useSchoolKey } from './useSchoolKey'
import { useAuth } from '../contexts/AuthContext'

export function useDraftState<T>(
  value: T,
  setValue: (value: T) => void,
  draftName: string,
  enabled = true,
) {
  const { schoolKey } = useSchoolKey()
  const { payload } = useAuth()
  const key = schoolKey && payload?.userId ? `${schoolKey}:${payload.userId}:${draftName}` : null
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setReady(false)
    if (!enabled || !key) return
    const saved = loadDraft<T>(key)
    if (saved !== null) setValue(saved)
    setReady(true)
    return () => setReady(false)
  }, [enabled, key, setValue])

  useEffect(() => {
    if (ready && enabled && key) saveDraft(key, value)
  }, [enabled, key, ready, value])

  return { clear: () => { if (key) clearDraft(key) } }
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
