import { Label } from '../../../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'

const ALL = 'all'

interface FilterSelectProps {
  id: string
  label: string
  allLabel: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
  disabled?: boolean
}

export function FilterSelect({ id, label, allLabel, value, options, onChange, disabled }: FilterSelectProps) {
  const items = [{ value: ALL, label: allLabel }, ...options]
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value || ALL}
        onValueChange={(next) => onChange(!next || next === ALL ? '' : next)}
        items={items}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}
