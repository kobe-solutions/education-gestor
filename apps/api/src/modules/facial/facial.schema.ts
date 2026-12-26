import { z } from 'zod'

export const updateFacialSettingsBodySchema = z.object({
  timezone: z.string().trim().min(1).max(64).optional(),
  facialRecognitionEnabled: z.boolean().optional(),
})

export const facialStudentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(120).optional(),
})

export const grantBiometricConsentBodySchema = z.object({
  guardianName: z.string().trim().min(2, 'Informe o nome do responsável/titular').max(200),
  guardianRelation: z.enum(['pai', 'mae', 'responsavel_legal', 'titular_adulto']),
  verificationMethod: z.enum([
    'assinatura_presencial',
    'govbr',
    'certificado_digital',
    'portal_autenticado',
  ]),
  documentRef: z.string().trim().min(2, 'Informe a referência do termo assinado').max(128),
  termsVersion: z.string().trim().min(1).max(32).optional(),
})

export const createFacialDeviceBodySchema = z.object({
  name: z.string().trim().min(2, 'Informe um nome para o dispositivo').max(120),
  location: z.string().trim().max(200).optional(),
})

export const facialCheckinsQuerySchema = z.object({
  date: z.string().date().optional(),
  studentId: z.string().uuid().optional(),
  classId: z.string().uuid().optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
})

const queryBoolean = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

export const facialEnrollmentCaptureQuerySchema = z.object({
  begin: queryBoolean,
  finalize: queryBoolean,
})

export type UpdateFacialSettingsBody = z.infer<typeof updateFacialSettingsBodySchema>
export type GrantBiometricConsentBody = z.infer<typeof grantBiometricConsentBodySchema>
export type CreateFacialDeviceBody = z.infer<typeof createFacialDeviceBodySchema>
