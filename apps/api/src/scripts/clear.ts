import 'dotenv/config'
import { db } from '../db'
import { tuitions } from '../db/schema/financial'
import { assessments, attendances, grades, periodGradeConfigs } from '../db/schema/academic'
import { classStudents } from '../db/schema/classRelations'
import { timetableSlots } from '../db/schema/timetableSlots'
import { teacherSubjects } from '../db/schema/teacherSubjects'
import { studentMedical } from '../db/schema/studentMedical'
import { studentDocuments } from '../db/schema/studentDocuments'
import { guardians, students } from '../db/schema/students'
import { schoolClasses } from '../db/schema/schoolClasses'
import { teachers } from '../db/schema/teachers'
import { subjects } from '../db/schema/subjects'
import { series } from '../db/schema/series'
import { educationLevels } from '../db/schema/educationLevels'
import { classPeriods } from '../db/schema/classPeriods'
import { academicPeriods } from '../db/schema/academicPeriods'
import { academicYears } from '../db/schema/academicYears'
import { events } from '../db/schema/events'
import { calendarEvents } from '../db/schema/calendarEvents'
import { auditLogs } from '../db/schema/auditLog'
import { teacherDocuments } from '../db/schema/teacherDocuments'
import { schools } from '../db/schema/schools'
import { admins } from '../db/schema/admins'
import { demands } from '../db/schema/demands'
import { lessonRecords } from '../db/schema/lessonRecords'
import { examAnswers } from '../db/schema/examAnswers'
import { examParticipations } from '../db/schema/examParticipations'
import { examQuestions } from '../db/schema/examQuestions'
import { examClasses } from '../db/schema/examClasses'
import { exams } from '../db/schema/exams'
import { questions } from '../db/schema/questions'
import { topics } from '../db/schema/topics'
import { secretariaSchools, secretarias } from '../db/schema/secretarias'

// Ordem respeitando FKs (filhos antes dos pais)
const TABELAS = [
  { nome: 'tuitions', tabela: tuitions },
  { nome: 'attendances', tabela: attendances },
  { nome: 'grades', tabela: grades },
  { nome: 'lesson_records', tabela: lessonRecords },
  { nome: 'exam_answers', tabela: examAnswers },
  { nome: 'exam_participations', tabela: examParticipations },
  { nome: 'exam_questions', tabela: examQuestions },
  { nome: 'exam_classes', tabela: examClasses },
  { nome: 'exams', tabela: exams },
  { nome: 'questions', tabela: questions },
  { nome: 'topics', tabela: topics },
  { nome: 'assessments', tabela: assessments },
  { nome: 'period_grade_configs', tabela: periodGradeConfigs },
  { nome: 'timetable_slots', tabela: timetableSlots },
  { nome: 'class_students', tabela: classStudents },
  { nome: 'teacher_subjects', tabela: teacherSubjects },
  { nome: 'teacher_documents', tabela: teacherDocuments },
  { nome: 'student_medical', tabela: studentMedical },
  { nome: 'student_documents', tabela: studentDocuments },
  { nome: 'guardians', tabela: guardians },
  { nome: 'students', tabela: students },
  { nome: 'schoolClasses', tabela: schoolClasses },
  { nome: 'teachers', tabela: teachers },
  { nome: 'subjects', tabela: subjects },
  { nome: 'series', tabela: series },
  { nome: 'education_levels', tabela: educationLevels },
  { nome: 'class_periods', tabela: classPeriods },
  { nome: 'academic_periods', tabela: academicPeriods },
  { nome: 'academic_years', tabela: academicYears },
  { nome: 'calendar_events', tabela: calendarEvents },
  { nome: 'events', tabela: events },
  { nome: 'audit_logs', tabela: auditLogs },
  { nome: 'demands', tabela: demands },
  { nome: 'secretaria_schools', tabela: secretariaSchools },
  { nome: 'secretarias', tabela: secretarias },
  { nome: 'schools', tabela: schools },
  { nome: 'admins', tabela: admins },
] as const

async function main() {
  const confirmacao = process.argv.includes('--confirm')

  if (!confirmacao) {
    console.log('⚠️  Isso apagará TODOS os dados do banco.')
    console.log('   Rode com --confirm para prosseguir:')
    console.log('   npm run db:clear -- --confirm')
    process.exit(0)
  }

  console.log('🧹 Limpando banco de dados...')

  for (const { nome, tabela } of TABELAS) {
    await db.delete(tabela)
    console.log(`  ✓ ${nome}`)
  }

  console.log('\n✅ Banco limpo com sucesso!')
  process.exit(0)
}

main().catch((err) => {
  console.error('❌ Erro ao limpar banco:', err)
  process.exit(1)
})
