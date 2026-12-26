import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '../../../../components/ui/button'
import { Input } from '../../../../components/ui/input'
import { MaskedInput } from '../../../../components/ui/masked-input'
import { Label } from '../../../../components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '../../../../components/ui/card'
import { maskCEP, maskPhone } from '../../../../lib/masks'
import { useDraftForm } from '../../../../lib/useDraftForm'
import type { Student } from '@education-gestor/types'

const enderecoSchema = z.object({
  addressCep: z.string().optional(),
  addressStreet: z.string().optional(),
  addressNumber: z.string().optional(),
  addressComplement: z.string().optional(),
  addressNeighborhood: z.string().optional(),
  addressCity: z.string().optional(),
  addressState: z.string().optional(),
})

export type EnderecoForm = z.infer<typeof enderecoSchema>

function Opt() {
  return <span className="ml-1 text-[10px] font-normal text-muted-foreground">(opcional)</span>
}

interface EnderecoTabProps {
  student?: Student
  saving: boolean
  onSave(data: EnderecoForm): void
}

export function EnderecoTab({
  student,
  saving,
  onSave,
}: EnderecoTabProps) {
  const enderecoForm = useForm<EnderecoForm>({
    resolver: zodResolver(enderecoSchema),
    mode: 'onBlur',
    values: student
      ? {
          addressCep: student.addressCep ? maskCEP(student.addressCep) : '',
          addressStreet: student.addressStreet ?? '',
          addressNumber: student.addressNumber ?? '',
          addressComplement: student.addressComplement ?? '',
          addressNeighborhood: student.addressNeighborhood ?? '',
          addressCity: student.addressCity ?? '',
          addressState: student.addressState ?? '',
        }
      : undefined,
  })
  const addressDraft = useDraftForm(enderecoForm, `student:${student?.id ?? 'new'}:address`)

  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-primary/20 bg-secondary px-4 py-3 text-sm text-secondary-foreground">
        Nome e telefone do responsável são cadastrados junto com a conta em Pessoas → Responsáveis.
      </p>
      <form onSubmit={enderecoForm.handleSubmit(async (data) => { await onSave(data); addressDraft.clear() })} className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-sm">Endereço do aluno</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="family-address-cep">CEP<Opt /></Label>
              <MaskedInput id="family-address-cep" mask="cep" placeholder="00000-000" {...enderecoForm.register('addressCep')} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="family-address-street">Logradouro<Opt /></Label>
              <Input id="family-address-street" placeholder="Rua, Avenida..." {...enderecoForm.register('addressStreet')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="family-address-number">Número<Opt /></Label>
              <Input id="family-address-number" {...enderecoForm.register('addressNumber')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="family-address-complement">Complemento<Opt /></Label>
              <Input id="family-address-complement" placeholder="Apto, Bloco..." {...enderecoForm.register('addressComplement')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="family-address-neighborhood">Bairro<Opt /></Label>
              <Input id="family-address-neighborhood" {...enderecoForm.register('addressNeighborhood')} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="family-address-city">Cidade<Opt /></Label>
              <Input id="family-address-city" {...enderecoForm.register('addressCity')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="family-address-state">Estado (UF)<Opt /></Label>
              <Input id="family-address-state" maxLength={2} placeholder="SP" {...enderecoForm.register('addressState')} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar endereço'}
          </Button>
        </div>
      </form>

    </div>
  )
}
