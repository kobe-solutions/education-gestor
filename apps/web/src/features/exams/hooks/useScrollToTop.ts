import { useEffect } from 'react'

/** Quem rola é o `main` do layout, e o React Router não volta ao topo sozinho. */
export function useScrollToTop(key: string | undefined) {
  useEffect(() => {
    const main = document.querySelector('main')
    if (main) main.scrollTop = 0
  }, [key])
}
