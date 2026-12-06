import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { Button } from './button'

interface PaginationProps {
  page: number
  total: number
  limit: number
  onPageChange: (page: number) => void
  itemName?: string
}

export function Pagination({ page, total, limit, onPageChange, itemName = 'registro' }: PaginationProps) {
  const totalPages = Math.ceil(total / limit)
  if (total <= 0) return null

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-3">
      <p className="text-xs text-muted-foreground">
        {total} {total === 1 ? itemName : `${itemName}s`} · Página {page} de {totalPages}
      </p>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={page <= 1}
          onClick={() => onPageChange(1)}
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={page >= totalPages}
          onClick={() => onPageChange(totalPages)}
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
