import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from './ui/button'
import { cn } from '../lib/utils'

interface BackButtonProps {
  fallback?: string
  label?: string
  className?: string
  role?: string
}

function historyIndex() {
  const state = window.history.state as { idx?: unknown } | null
  return typeof state?.idx === 'number' ? state.idx : 0
}

function resolveFallback(pathname: string, role?: string) {
  if (pathname === '/') return '/'
  if (pathname.startsWith('/professor')) return pathname === '/professor' ? '/' : '/professor'

  if (pathname === '/students') return '/people'
  if (pathname.startsWith('/students')) return '/students'
  if (pathname === '/teachers') return '/people'
  if (pathname.startsWith('/teachers')) return '/teachers'
  if (pathname === '/people') return '/'

  if (pathname === '/classes') return '/structure/classes'
  if (pathname.startsWith('/classes')) return '/structure/classes'
  if (pathname === '/structure/classes') return '/academic'

  if (pathname === '/education-levels') return '/academic'
  if (pathname.startsWith('/education-levels')) return '/education-levels'
  if (pathname === '/series') return '/education-levels'

  if (pathname === '/academic') return '/'
  if (pathname === '/academic-years' || pathname === '/class-periods' || pathname === '/subjects') return '/academic'
  if (pathname === '/scheduling') return '/academic'
  if (pathname.startsWith('/scheduling')) return '/scheduling'
  if (pathname === '/grades' || pathname === '/attendance') return '/academic'
  if (pathname === '/lesson-records') return role === 'professor' ? '/professor' : '/academic'
  if (pathname === '/pedagogical') return role === 'professor' ? '/professor' : '/'
  if (pathname === '/questions' || pathname === '/activities' || pathname === '/exams') return '/pedagogical'
  if (pathname.startsWith('/questions')) return '/questions'
  if (pathname.startsWith('/activities')) return '/activities'
  if (pathname.startsWith('/exams')) return '/exams'
  if (pathname === '/school-events') return '/'
  if (pathname.startsWith('/dashboard')) return '/'

  if (pathname === '/financial') return '/'
  if (pathname.startsWith('/financial')) return '/financial'

  if (pathname === '/admin') return '/'
  if (pathname === '/admin/activity' || pathname === '/secretarias') return '/admin'
  if (pathname === '/schools') return role === 'admin' ? '/admin' : '/schools-hub'
  if (pathname === '/my-schools') return '/schools-hub'
  if (pathname === '/schools-hub') return '/'
  if (pathname === '/profile') return '/'

  return '/'
}

export function BackButton({ fallback, label = 'Voltar', className, role }: BackButtonProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const canGoBack = historyIndex() > 0
  const isRoot = location.pathname === '/' || location.pathname === '/professor'
  const target = fallback ?? resolveFallback(location.pathname, role)

  if (!canGoBack && isRoot) return null

  return (
    <Button
      variant="ghost"
      size="icon"
      data-leaves-page
      aria-label={label}
      title={label}
      className={cn('size-10 shrink-0', className)}
      onClick={() => {
        if (canGoBack) navigate(-1)
        else navigate(target)
      }}
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
    </Button>
  )
}
