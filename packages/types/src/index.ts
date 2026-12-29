export type UserRole = 'admin' | 'gestor' | 'professor' | 'secretaria' | 'guardian'

export type AdminPayload = {
  userId: string
  name: string
  role: 'admin'
}

export type SecretariaPayload = {
  userId: string
  secretariaId: string
  name: string
  role: 'secretaria'
}

export type TenantPayload = {
  userId: string
  schoolId: string
  name: string
  role: 'gestor' | 'professor'
}

export type GuardianPayload = {
  userId: string
  name: string
  role: 'guardian'
}

export type JwtPayload = AdminPayload | SecretariaPayload | TenantPayload | GuardianPayload

export interface School {
  id: string
  name: string
  slug: string
  email: string
  director: string | null
  coordinator: string | null
  phone: string | null
  address: string | null
  logoUrl: string | null
  showFinancial: boolean
  minPassingGrade: number
  minAttendancePercentage: number
  studentCount?: number
  createdAt: string
}

export interface Subject {
  id: string
  schoolId: string
  name: string
  code: string | null
  weeklyHours: number
  createdAt: string
}

export type EnrollmentStatus = 'active' | 'inactive' | 'transferred' | 'cancelled'
export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-'
export type Sex = 'M' | 'F' | 'outro'
export type DocumentType = 'historico' | 'boletim' | 'identidade' | 'outros'
export type TeacherDocumentType = 'diploma' | 'certificado' | 'registro' | 'outros'

export interface TeacherSubject {
  id: string
  name: string
  code: string | null
}

export interface Student {
  id: string
  schoolId: string
  name: string
  email: string | null
  cpf: string | null
  rg: string | null
  birthDate: string | null
  sex: Sex | null
  bloodType: BloodType | null
  naturalidade: string | null
  photoUrl: string | null
  phone: string | null
  motherName: string | null
  fatherName: string | null
  motherPhone: string | null
  addressCep: string | null
  addressStreet: string | null
  addressNumber: string | null
  addressComplement: string | null
  addressNeighborhood: string | null
  addressCity: string | null
  addressState: string | null
  comorbidities: string | null
  observations: string | null
  enrollmentCode: string
  internalCode: string | null
  enrollmentStatus: EnrollmentStatus
  enrollmentDate: string | null
  createdAt: string
  updatedAt: string
  guardianAccounts?: GuardianAccountSummary[]
}

export interface GuardianAccountSummary {
  id: string
  name: string
  email: string
  phone: string | null
}

export type WarningSeverity = 'leve' | 'suspensao' | 'expulsao'

export interface StudentWarning {
  id: string
  schoolId: string
  studentId: string
  title: string
  description: string
  severity: WarningSeverity
  issuedAt: string
  createdAt: string
}

export interface StudentOccurrence {
  id: string
  schoolId: string
  studentId: string
  title: string
  description: string
  issuedAt: string
  createdAt: string
}

export interface Guardian {
  id: string
  studentId: string
  name: string
  email: string | null
  phone: string | null
  cpf: string | null
  profession: string | null
  relationship: string
  isResponsible: boolean
  isAuthorizedPickup: boolean
  createdAt: string
}

export interface StudentMedical {
  id: string
  studentId: string
  allergies: string | null
  medications: string | null
  foodRestrictions: string | null
  diseases: string | null
  medicalContact: string | null
  additionalNotes: string | null
  createdAt: string
  updatedAt: string
}

export interface StudentDocument {
  id: string
  studentId: string
  name: string
  type: DocumentType
  fileUrl: string
  fileSize: number | null
  mimeType: string | null
  createdAt: string
}

export interface TeacherDocument {
  id: string
  teacherId: string
  name: string
  type: TeacherDocumentType
  fileUrl: string
  fileSize: number | null
  mimeType: string | null
  createdAt: string
}

export type ContractType = 'clt' | 'temporario' | 'horista' | 'efetivo'
export type WorkShift = 'matutino' | 'vespertino' | 'noturno' | 'integral'
export type EmploymentStatus = 'ativo' | 'inativo' | 'licenca'

export interface Teacher {
  id: string
  schoolId: string
  name: string
  email: string
  role: 'professor'
  cpf: string | null
  rg: string | null
  birthDate: string | null
  sex: Sex | null
  nationality: string | null
  maritalStatus: string | null
  photoUrl: string | null
  phone: string | null
  addressCep: string | null
  addressStreet: string | null
  addressNumber: string | null
  addressComplement: string | null
  addressNeighborhood: string | null
  addressCity: string | null
  addressState: string | null
  position: string | null
  contractType: ContractType | null
  workload: string | null
  workShift: WorkShift | null
  availableDays?: string[]
  availableShifts?: string[]
  employmentStatus: EmploymentStatus
  educationLevel: string | null
  degree: string | null
  institution: string | null
  professionalRegistry: string | null
  bank: string | null
  agency: string | null
  accountNumber: string | null
  accountType: string | null
  pixKey: string | null
  createdAt: string
  updatedAt: string
  subjects: TeacherSubject[]
}

export interface SchoolClass {
  id: string
  schoolId: string
  name: string
  shift: string
  serieId: string | null
  academicYearId: string | null
  maxStudents: number
  studentCount?: number
  serie: { id: string; name: string; educationLevel: { id: string; name: string; type: string } | null } | null
  academicYear: { id: string; name: string; year: number } | null
  teachers: { id: string; name: string; email: string; role: string }[]
  subjects?: { id: string; name: string }[]
  students: { id: string; name: string; enrollmentCode: string; studentNumber: number }[]
  createdAt: string
  updatedAt: string
}

export interface AcademicYear {
  id: string
  schoolId: string
  year: number
  name: string
  startDate: string
  endDate: string
  registrationStart: string | null
  registrationEnd: string | null
  status: 'planning' | 'active' | 'closed'
  createdAt: string
  updatedAt: string
}

export type PeriodType = 'bimestre' | 'trimestre' | 'semestre'

export interface AcademicPeriod {
  id: string
  schoolId: string
  academicYearId: string
  name: string
  type: PeriodType
  order: number
  startDate: string
  endDate: string
  gradeClosingDate: string | null
  createdAt: string
  updatedAt: string
}

export type GradeCalculationMethod = 'simple' | 'weighted'

export interface Assessment {
  id: string
  schoolId: string
  classId: string
  subjectId: string
  academicPeriodId: string
  teacherId: string
  name: string
  weight: string
  order: number
  createdAt: string
  updatedAt: string
}

export interface PeriodGradeConfig {
  id: string
  schoolId: string
  classId: string
  subjectId: string
  academicPeriodId: string
  calculationMethod: GradeCalculationMethod
  createdAt: string
  updatedAt: string
}

export interface Grade {
  id: string
  classId: string
  studentId: string
  teacherId: string
  subjectId: string
  academicPeriodId: string
  assessmentId: string | null
  value: string
  subject: { id: string; name: string } | null
  academicPeriod: { id: string; name: string } | null
  assessment?: { id: string; name: string; weight: string } | null
  createdAt: string
}

export interface Attendance {
  id: string
  classId: string
  studentId: string
  date: string
  present: boolean
  createdAt: string
}

export type ReportSituation = 'approved' | 'recovery' | 'failed'

export interface ReportAttendance {
  rate: number | null
  presentCount: number
  totalCount: number
}

export interface SubjectReport {
  subjectId: string
  subjectName: string
  classId: string | null
  className: string | null
  grades: Array<{
    academicPeriodId: string
    academicPeriodName: string
    value: string
  }>
  average: number | null
  status: ReportSituation | null
  attendance: ReportAttendance | null
}

export interface StudentReport {
  studentId: string
  studentName: string
  enrollmentCode: string
  periods: Array<{ id: string; name: string; order: number }>
  subjects: SubjectReport[]
  overall: {
    average: number | null
    status: ReportSituation | null
    attendance: ReportAttendance | null
    approvedSubjects: number
    totalSubjects: number
  }
  approvalRules?: {
    minPassingGrade: number
    minAttendancePercentage: number
  }
  generatedAt: string
}

export interface Tuition {
  id: string
  schoolId: string
  studentId: string
  studentName?: string
  amount: string
  dueDate: string
  paidAt: string | null
  status: 'pending' | 'paid' | 'overdue'
  boletoUrl: string | null
  boletoFileSize: number | null
  receiptUrl: string | null
  receiptFileSize: number | null
  createdAt: string
  updatedAt: string
  classId?: string | null
  className?: string | null
  classIds?: string[]
}

export interface Secretaria {
  id: string
  name: string
  email: string
  phone: string | null
  address: string | null
  responsible: string | null
  logoUrl: string | null
  active: boolean
  showFinancial: boolean
  role: 'secretaria'
  createdAt: string
}

export type FacialAttendanceMode = 'checkin_only' | 'suggest' | 'auto_present'
export type FacialEnrollmentStatus = 'not_enrolled' | 'capture_requested' | 'active' | 'failed' | 'revoked'
export type FacialAgeGroup = 'child' | 'teen' | 'adult'
export type BiometricConsentStatus = 'granted' | 'revoked'
export type GuardianRelation = 'pai' | 'mae' | 'responsavel_legal' | 'titular_adulto'
export type BiometricVerificationMethod =
  | 'assinatura_presencial'
  | 'govbr'
  | 'certificado_digital'
  | 'portal_autenticado'

export interface FacialSettings {
  schoolId: string
  timezone: string
  facialRecognitionEnabled: boolean
  facialAttendanceMode: FacialAttendanceMode
  engineConfigured: boolean
}

export interface BiometricConsent {
  id: string
  schoolId: string
  studentId: string
  status: BiometricConsentStatus
  guardianName: string
  guardianRelation: GuardianRelation
  verificationMethod: BiometricVerificationMethod
  documentRef: string
  termsVersion: string
  grantedAt: string
  revokedAt: string | null
  createdByUserId: string
  createdAt: string
  updatedAt: string
}

export interface FacialEnrollment {
  id: string
  schoolId: string
  studentId: string
  status: FacialEnrollmentStatus
  ageGroup: FacialAgeGroup
  templateCount: number
  engine: string | null
  modelVersion: string | null
  providerPersonId: string | null
  lastEnrolledAt: string | null
  lastSyncedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface FacialStudentOverview {
  studentId: string
  name: string
  enrollmentCode: string
  enrollmentStatus: EnrollmentStatus
  facialEnrollmentStatus: FacialEnrollmentStatus
  templateCount: number
  lastEnrolledAt: string | null
}

export interface FacialStudentsOverviewPage {
  data: FacialStudentOverview[]
  total: number
  page: number
  limit: number
}

export interface FacialStatus {
  studentId: string
  studentName: string
  ageGroup: FacialAgeGroup
  enrollmentStatus: EnrollmentStatus
  schoolEnabled: boolean
  engineConfigured: boolean
  consentActive: boolean
  consent: BiometricConsent | null
  consentHistory: BiometricConsent[]
  enrollment: FacialEnrollment | null
}

export interface FacialEnrollmentCaptureResult {
  enrollment: FacialEnrollment
  templatesCreated: number
  quality: number
  engine: string
}

export interface FacialDevice {
  id: string
  schoolId: string
  name: string
  location: string | null
  status: 'active' | 'revoked'
  lastSeenAt: string | null
  appVersion: string | null
  modelVersion: string | null
  pendingEvents: number
  createdAt: string
  updatedAt: string
}

export interface FacialDeviceWithToken {
  device: FacialDevice
  token: string
}

export interface FacialCheckin {
  id: string
  schoolId: string
  deviceId: string
  deviceName: string | null
  studentId: string
  studentName: string | null
  providerEventId: string
  occurredAt: string
  localDate: string
  distance: number | null
  margin: number | null
  attendanceApplied: boolean
  createdAt: string
}

export interface FacialRecognitionResult {
  result: 'recognized' | 'unknown'
  student?: { id: string; name: string }
  reasonCode: string
  checkinId: string | null
  alreadyRecorded: boolean
  attendanceApplied?: boolean
  localDate?: string
  distance?: number | null
  margin?: number | null
}

export type OmrAnswerState = 'marcada' | 'branco' | 'multipla' | 'duvidosa'

export interface OmrAnswer {
  question: number
  state: OmrAnswerState
  choice: string | null
  candidates: string[]
  scores: Record<string, number>
  score: number
  margin: number
}

export interface OmrAttendanceDigit {
  position: number
  state: OmrAnswerState
  choice: string | null
  candidates: string[]
  scores: Record<string, number>
  score: number
  margin: number
}

export interface OmrQrResult {
  state: string
  payload: Record<string, unknown> | null
}

export interface OmrPreflightResult {
  markers: number[]
  expected_markers: number[]
  all_markers_visible: boolean
  laplacian_variance: number
}

export interface OmrStudentMatch {
  status: 'matched' | 'attendance_unreadable' | 'student_not_found'
  student_number: number | null
  student: {
    id: string
    name: string
    student_number: number
    enrollment_code: string | null
  } | null
}

export type OmrGradeStatus =
  | 'saved'
  | 'missing_answer_key'
  | 'student_not_matched'
  | 'layout_mismatch'
  | 'error'

export interface OmrGradeAssimilation {
  status: OmrGradeStatus
  value: number | null
  assessment_id: string
  student_id: string | null
}

export interface OmrReadResult {
  status: string
  review_reasons: string[]
  layout_id: string
  markers: number[]
  quality: Record<string, unknown>
  qr: OmrQrResult
  attendance: {
    value: number | null
    digits: OmrAttendanceDigit[]
  }
  answers: OmrAnswer[]
  audit?: Record<string, unknown>
  score?: {
    value: number | null
    max: number
    provisional: boolean
  }
  correct_count?: number
  overlay_png_base64?: string
  student_match?: OmrStudentMatch
  grade?: OmrGradeAssimilation
}
