import { Navigate, useLocation, useParams } from 'react-router'

/** Endereços antigos, de quando as provas eram montadas dentro da análise. */
export function ActivityRedirect({ to }: { to: 'new' | 'edit' | 'answers' }) {
  const { id } = useParams()
  const { search } = useLocation()
  return <Navigate to={{ pathname: id ? `/activities/${id}/${to}` : `/activities/${to}`, search }} replace />
}
