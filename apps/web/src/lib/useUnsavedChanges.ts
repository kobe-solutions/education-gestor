import { useEffect } from 'react'

const MESSAGE = 'Você tem alterações não salvas. Deseja sair mesmo assim?'

export function useUnsavedChanges(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return

    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ''
    }

    function handleLinkClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const target = e.target as Element | null
      // Botões que saem da página, como o "Voltar" do cabeçalho, usam `data-leaves-page`.
      const anchor = target?.closest('a, [data-leaves-page]')
      if (!anchor) return
      if (anchor.getAttribute('target') === '_blank' || anchor.hasAttribute('download')) return
      const href = anchor.getAttribute('href')
      if (!anchor.hasAttribute('data-leaves-page') && (!href || href.startsWith('#') || href.startsWith('javascript:'))) return
      if (!window.confirm(MESSAGE)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('click', handleLinkClick, true)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('click', handleLinkClick, true)
    }
  }, [isDirty])
}
