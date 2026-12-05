const DRAFT_KEY_PREFIX = 'education-gestor:draft:'

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null

  try {
    return window.localStorage
  } catch {
    return null
  }
}

function getStorageKey(key: string): string {
  return `${DRAFT_KEY_PREFIX}${key}`
}

export function saveDraft<T>(key: string, data: T): boolean {
  const storage = getStorage()
  if (!storage) return false

  try {
    storage.setItem(getStorageKey(key), JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

export function loadDraft<T>(key: string): T | null {
  const storage = getStorage()
  if (!storage) return null

  try {
    const value = storage.getItem(getStorageKey(key))
    return value === null ? null : (JSON.parse(value) as T)
  } catch {
    return null
  }
}

export function clearDraft(key: string): boolean {
  const storage = getStorage()
  if (!storage) return false

  try {
    storage.removeItem(getStorageKey(key))
    return true
  } catch {
    return false
  }
}
