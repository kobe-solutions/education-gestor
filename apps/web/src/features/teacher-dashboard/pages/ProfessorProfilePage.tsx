import { useState, useRef } from 'react'
import { Camera } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAuth } from '../../../contexts/AuthContext'
import { useTeacher, useUpdateMyProfile, useChangeMyPassword, useUploadMyPhoto } from '../../teachers/hooks/useTeachers'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card'
import { Input } from '../../../components/ui/input'
import { PasswordInput } from '../../../components/ui/password-input'
import { MaskedInput } from '../../../components/ui/masked-input'
import { maskPhone } from '../../../lib/masks'
import { Button } from '../../../components/ui/button'
import { Label } from '../../../components/ui/label'
import { Separator } from '../../../components/ui/separator'
import { Avatar } from '../../../components/Avatar'
import { PhotoCropDialog } from '../../../components/PhotoCropDialog'
import { useDraftForm } from '../../../lib/useDraftForm'

const profileSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  email: z.string().email('E-mail inválido'),
  phone: z.string().optional(),
})

const passwordSchema = z.object({
  password: z.string().min(8, 'Mínimo de 8 caracteres'),
  confirmPassword: z.string().min(1, 'Confirme a senha'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Senhas não conferem',
  path: ['confirmPassword'],
})

type ProfileValues = z.infer<typeof profileSchema>
type PasswordValues = z.infer<typeof passwordSchema>

export function ProfessorProfilePage() {
  const { payload } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [cropFileName, setCropFileName] = useState('photo.jpg')

  const teacherId = payload?.userId ?? ''
  const { data: teacher, isLoading } = useTeacher(teacherId)
  const updateProfile = useUpdateMyProfile()
  const changePassword = useChangeMyPassword()
  const uploadPhoto = useUploadMyPhoto()

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: {
      name: teacher?.name ?? '',
      email: teacher?.email ?? '',
      phone: teacher?.phone ? maskPhone(teacher.phone) : '',
    },
  })
  const {
    register: regProfile,
    handleSubmit: handleProfileSubmit,
    formState: { errors: profileErrors },
  } = profileForm
  const profileDraft = useDraftForm(profileForm, `professor:${teacherId}:profile`, !isLoading)

  const {
    register: regPassword,
    handleSubmit: handlePasswordSubmit,
    formState: { errors: passwordErrors },
    reset: resetPassword,
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  async function onProfileSubmit(data: ProfileValues) {
    await updateProfile.mutateAsync(data, {
      onSuccess: () => toast.success('Perfil atualizado com sucesso'),
      onError: () => toast.error('Erro ao atualizar perfil'),
    })
    profileDraft.clear()
  }

  async function onPasswordSubmit(data: PasswordValues) {
    await changePassword.mutateAsync(data.password, {
      onSuccess: () => {
        toast.success('Senha alterada com sucesso')
        resetPassword()
      },
      onError: () => toast.error('Erro ao alterar senha'),
    })
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (e.target) e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Formato inválido. Use JPEG, PNG ou WebP.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Arquivo muito grande. Máximo 10MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setCropFileName(file.name || 'photo.jpg')
      setCropSrc(typeof reader.result === 'string' ? reader.result : null)
    }
    reader.onerror = () => toast.error('Não foi possível carregar a imagem.')
    reader.readAsDataURL(file)
  }

  async function handleCropped(file: File) {
    setUploading(true)
    setUploadProgress(0)
    try {
      await uploadPhoto.mutateAsync({ file, onProgress: setUploadProgress }, {
        onSuccess: () => toast.success('Foto atualizada com sucesso'),
        onError: () => toast.error('Erro ao enviar foto'),
      })
    } finally {
      setUploading(false)
      setUploadProgress(0)
      setCropSrc(null)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8 py-6">
      <div>
        <h1 className="text-2xl font-bold">Meu Perfil</h1>
        <p className="text-muted-foreground">Gerencie suas informações pessoais</p>
      </div>

      {/* Photo */}
      <Card>
        <CardHeader>
          <CardTitle>Foto</CardTitle>
          <CardDescription>Sua foto será exibida no painel e nas turmas</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-6">
          <div className="relative group">
            <Avatar
              name={teacher?.name ?? ''}
              photoUrl={teacher?.photoUrl}
              size={96}
              className="rounded-full"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer disabled:opacity-50"
            >
              <Camera className="h-6 w-6 text-white" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
          <div className="text-sm text-muted-foreground">
            <p>JPEG, PNG ou WebP</p>
            <p>Máximo 10MB</p>
            {uploading && (
              <div className="mt-2 w-48 space-y-1" aria-live="polite">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="text-[11px]">Enviando foto... {uploadProgress}%</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profile form */}
      <Card>
        <CardHeader>
          <CardTitle>Informações Pessoais</CardTitle>
          <CardDescription>Atualize seu nome, e-mail e telefone</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleProfileSubmit(onProfileSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="name">Nome completo</Label>
              <Input id="name" {...regProfile('name')} />
              {profileErrors.name && (
                <p className="text-sm text-red-500">{profileErrors.name.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" {...regProfile('email')} />
              {profileErrors.email && (
                <p className="text-sm text-red-500">{profileErrors.email.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="phone">Telefone</Label>
              <MaskedInput id="phone" mask="phone" placeholder="(11) 99999-9999" {...regProfile('phone')} />
              {profileErrors.phone && (
                <p className="text-sm text-red-500">{profileErrors.phone.message}</p>
              )}
            </div>
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? 'Salvando...' : 'Salvar alterações'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Separator />

      {/* Password */}
      <Card>
        <CardHeader>
          <CardTitle>Alterar Senha</CardTitle>
          <CardDescription>Defina uma nova senha para sua conta</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSubmit(onPasswordSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="password">Nova senha *</Label>
              <PasswordInput id="password" placeholder="Mínimo 8 caracteres" autoComplete="new-password" {...regPassword('password')} />
              {passwordErrors.password && (
                <p className="text-sm text-red-500">{passwordErrors.password.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="confirmPassword">Confirmar senha *</Label>
              <PasswordInput id="confirmPassword" placeholder="Repita a nova senha" autoComplete="new-password" {...regPassword('confirmPassword')} />
              {passwordErrors.confirmPassword && (
                <p className="text-sm text-red-500">{passwordErrors.confirmPassword.message}</p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Campos marcados com * são obrigatórios.</p>
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending ? 'Alterando...' : 'Alterar senha'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <PhotoCropDialog
        open={!!cropSrc}
        onOpenChange={(value) => { if (!value) setCropSrc(null) }}
        imageSrc={cropSrc}
        fileName={cropFileName}
        onCrop={handleCropped}
        busy={uploading}
      />
    </div>
  )
}
