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

const familiaSchema = z.object({
  motherName: z.string().optional(),
  fatherName: z.string().optional(),
  motherPhone: z.string().optional(),
  addressCep: z.string().optional(),
  addressStreet: z.string().optional(),
  addressNumber: z.string().optional(),
  addressComplement: z.string().optional(),
  addressNeighborhood: z.string().optional(),
  addressCity: z.string().optional(),
  addressState: z.string().optional(),
})

export type FamiliaForm = z.infer<typeof familiaSchema>

function Opt() {
  return <span className="ml-1 text-[10px] font-normal text-muted-foreground">(opcional)</span>
}

interface FamiliaTabProps {
  student?: Student
  savingFamily: boolean
  onSaveFamilia(data: FamiliaForm): void
}

export function FamiliaTab({
  student,
  savingFamily,
  onSaveFamilia,
}: FamiliaTabProps) {
  const familiaForm = useForm<FamiliaForm>({
    resolver: zodResolver(familiaSchema),
    mode: 'onBlur',
    values: student
      ? {
          motherName: student.motherName ?? '',
          fatherName: student.fatherName ?? '',
          motherPhone: student.motherPhone ? maskPhone(student.motherPhone) : '',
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
  const familyDraft = useDraftForm(familiaForm, `student:${student?.id ?? 'new'}:family`)

  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-primary/20 bg-secondary px-4 py-3 text-sm text-secondary-foreground">
        O vínculo da conta de acesso do responsável com os estudantes é gerenciado em Pessoas → Responsáveis.
      </p>
      <form onSubmit={familiaForm.handleSubmit(async (data) => { await onSaveFamilia(data); familyDraft.clear() })} className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-sm">Dados familiares</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="motherName">Nome da mãe<Opt /></Label>
              <Input id="motherName" {...familiaForm.register('motherName')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="motherPhone">Telefone da mãe<Opt /></Label>
              <MaskedInput id="motherPhone" mask="phone" placeholder="(00) 00000-0000" {...familiaForm.register('motherPhone')} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="fatherName">Nome do pai<Opt /></Label>
              <Input id="fatherName" {...familiaForm.register('fatherName')} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Endereço</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="family-address-cep">CEP<Opt /></Label>
              <MaskedInput id="family-address-cep" mask="cep" placeholder="00000-000" {...familiaForm.register('addressCep')} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="family-address-street">Logradouro<Opt /></Label>
              <Input id="family-address-street" placeholder="Rua, Avenida..." {...familiaForm.register('addressStreet')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="family-address-number">Número<Opt /></Label>
              <Input id="family-address-number" {...familiaForm.register('addressNumber')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="family-address-complement">Complemento<Opt /></Label>
              <Input id="family-address-complement" placeholder="Apto, Bloco..." {...familiaForm.register('addressComplement')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="family-address-neighborhood">Bairro<Opt /></Label>
              <Input id="family-address-neighborhood" {...familiaForm.register('addressNeighborhood')} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="family-address-city">Cidade<Opt /></Label>
              <Input id="family-address-city" {...familiaForm.register('addressCity')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="family-address-state">Estado (UF)<Opt /></Label>
              <Input id="family-address-state" maxLength={2} placeholder="SP" {...familiaForm.register('addressState')} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={savingFamily}>
            {savingFamily ? 'Salvando...' : 'Salvar família & endereço'}
          </Button>
        </div>
      </form>

    </div>
  )
}
