import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router'
import { Toaster } from './components/ui/sonner'
import { AuthProvider } from './contexts/AuthContext'
import { SchoolProvider } from './contexts/SchoolContext'
import { PrivateRoute } from './components/PrivateRoute'
import { AppLayout } from './components/layout/AppLayout'
import { PublicLayout } from './components/layout/PublicLayout'
import { RouteError } from './components/RouteError'
import { Skeleton } from './components/ui/skeleton'

import { LoginPage } from './features/auth/pages/LoginPage'
import { ActivityRedirect } from './features/exams/components/ActivityRedirect'
import { DashboardPage } from './pages/DashboardPage'

// Code-split heavy pages
const StudentsPage = lazy(() => import('./features/students/pages/StudentsPage').then(m => ({ default: m.StudentsPage })))
const StudentDetailPage = lazy(() => import('./features/students/pages/StudentDetailPage').then(m => ({ default: m.StudentDetailPage })))
const StudentFormPage = lazy(() => import('./features/students/pages/StudentFormPage').then(m => ({ default: m.StudentFormPage })))
const ImportStudentsPage = lazy(() => import('./features/students/pages/ImportStudentsPage').then(m => ({ default: m.ImportStudentsPage })))
const TeachersPage = lazy(() => import('./features/teachers/pages/TeachersPage').then(m => ({ default: m.TeachersPage })))
const TeacherFormPage = lazy(() => import('./features/teachers/pages/TeacherFormPage').then(m => ({ default: m.TeacherFormPage })))
const ClassDetailPage = lazy(() => import('./features/classes/pages/ClassDetailPage').then(m => ({ default: m.ClassDetailPage })))
const StudentReportPage = lazy(() => import('./features/academic/pages/StudentReportPage').then(m => ({ default: m.StudentReportPage })))
const TuitionsPage = lazy(() => import('./features/financial/pages/TuitionsPage').then(m => ({ default: m.TuitionsPage })))
const SecretariasPage = lazy(() => import('./features/secretarias/pages/SecretariasPage').then(m => ({ default: m.SecretariasPage })))
const MySchoolsPage = lazy(() => import('./features/secretarias/pages/MySchoolsPage').then(m => ({ default: m.MySchoolsPage })))
const SubjectsPage = lazy(() => import('./features/subjects/pages/SubjectsPage').then(m => ({ default: m.SubjectsPage })))
const SchoolsPage = lazy(() => import('./features/schools/pages/SchoolsPage').then(m => ({ default: m.SchoolsPage })))
const GestorProfilePage = lazy(() => import('./features/schools/pages/GestorProfilePage').then(m => ({ default: m.GestorProfilePage })))
const AcademicYearsPage = lazy(() => import('./features/classes/pages/AcademicYearsPage').then(m => ({ default: m.AcademicYearsPage })))
const EducationLevelsPage = lazy(() => import('./features/educationLevels/pages/EducationLevelsPage').then(m => ({ default: m.EducationLevelsPage })))
const SeriesPage = lazy(() => import('./features/series/pages/SeriesPage').then(m => ({ default: m.SeriesPage })))
const TimetablePage = lazy(() => import('./features/timetable/pages/TimetablePage').then(m => ({ default: m.TimetablePage })))
const SchedulingPage = lazy(() => import('./features/scheduling/pages/SchedulingPage').then(m => ({ default: m.SchedulingPage })))
const StudentSchedulingPage = lazy(() => import('./features/scheduling/pages/StudentSchedulingPage').then(m => ({ default: m.StudentSchedulingPage })))
const ClassStructurePage = lazy(() => import('./features/academic-hub/pages/ClassStructurePage').then(m => ({ default: m.ClassStructurePage })))
const ClassesPage = lazy(() => import('./features/classes/pages/ClassesPage').then(m => ({ default: m.ClassesPage })))
const HubPeoplePage = lazy(() => import('./pages/HubPeoplePage').then(m => ({ default: m.HubPeoplePage })))
const AcademicHubPage = lazy(() => import('./pages/AcademicHubPage').then(m => ({ default: m.AcademicHubPage })))
const HubAdminPage = lazy(() => import('./pages/HubAdminPage').then(m => ({ default: m.HubAdminPage })))
const AdminActivityPage = lazy(() => import('./features/admin/pages/AdminActivityPage').then(m => ({ default: m.AdminActivityPage })))
const HubSchoolsPage = lazy(() => import('./pages/HubSchoolsPage').then(m => ({ default: m.HubSchoolsPage })))
const ProfessorDashboardPage = lazy(() => import('./features/teacher-dashboard/pages/ProfessorDashboardPage').then(m => ({ default: m.ProfessorDashboardPage })))
const ClassPerformancePage = lazy(() => import('./features/teacher-dashboard/pages/ClassPerformancePage').then(m => ({ default: m.ClassPerformancePage })))
const TeacherAttendancePage = lazy(() => import('./features/teacher-dashboard/pages/AttendancePage').then(m => ({ default: m.AttendancePage })))
const MyClassesPage = lazy(() => import('./features/teacher-dashboard/pages/MyClassesPage').then(m => ({ default: m.MyClassesPage })))
const ProfessorGradesPage = lazy(() => import('./features/teacher-dashboard/pages/ProfessorGradesPage').then(m => ({ default: m.ProfessorGradesPage })))
const ProfessorProfilePage = lazy(() => import('./features/teacher-dashboard/pages/ProfessorProfilePage').then(m => ({ default: m.ProfessorProfilePage })))
const GestorAttendancePage = lazy(() => import('./features/academic/pages/AttendancePage').then(m => ({ default: m.AttendancePage })))
const GradesPage = lazy(() => import('./features/academic/pages/GradesPage').then(m => ({ default: m.GradesPage })))
const ClassPeriodsPage = lazy(() => import('./features/classes/pages/ClassPeriodsPage').then(m => ({ default: m.ClassPeriodsPage })))
const SchoolEventsPage = lazy(() => import('./features/school-events/pages/SchoolEventsPage').then(m => ({ default: m.SchoolEventsPage })))
const RegistrationStatusPage = lazy(() => import('./features/dashboard/pages/RegistrationStatusPage').then(m => ({ default: m.RegistrationStatusPage })))
const LessonRecordsPage = lazy(() => import('./features/lesson-records/pages/LessonRecordsPage').then(m => ({ default: m.LessonRecordsPage })))
const StudentDisciplinePage = lazy(() => import('./features/student-discipline/pages/StudentDisciplinePage').then(m => ({ default: m.StudentDisciplinePage })))
const PedagogicalHubPage = lazy(() => import('./pages/PedagogicalHubPage').then(m => ({ default: m.PedagogicalHubPage })))
const ActivitiesPage = lazy(() => import('./features/exams/pages/ActivitiesPage').then(m => ({ default: m.ActivitiesPage })))
const ExamsPage = lazy(() => import('./features/exams/pages/ExamsPage').then(m => ({ default: m.ExamsPage })))
const ExamFormPage = lazy(() => import('./features/exams/pages/ExamFormPage').then(m => ({ default: m.ExamFormPage })))
const ExamLayout = lazy(() => import('./features/exams/pages/ExamLayout').then(m => ({ default: m.ExamLayout })))
const ExamKeyPage = lazy(() => import('./features/exams/pages/ExamKeyPage').then(m => ({ default: m.ExamKeyPage })))
const ExamMapPage = lazy(() => import('./features/exams/pages/ExamMapPage').then(m => ({ default: m.ExamMapPage })))
const ExamAnswersPage = lazy(() => import('./features/exams/pages/ExamAnswersPage').then(m => ({ default: m.ExamAnswersPage })))
const ExamResultsPage = lazy(() => import('./features/exams/pages/ExamResultsPage').then(m => ({ default: m.ExamResultsPage })))
const StudentExamsPage = lazy(() => import('./features/exams/pages/StudentExamsPage').then(m => ({ default: m.StudentExamsPage })))
const QuestionsPage = lazy(() => import('./features/questions/pages/QuestionsPage').then(m => ({ default: m.QuestionsPage })))
const QuestionFormPage = lazy(() => import('./features/questions/pages/QuestionFormPage').then(m => ({ default: m.QuestionFormPage })))
const GuardianStudentsPage = lazy(() => import('./features/guardians/pages/GuardianStudentsPage').then(m => ({ default: m.GuardianStudentsPage })))
const GuardianStudentProfilePage = lazy(() => import('./features/guardians/pages/GuardianStudentProfilePage').then(m => ({ default: m.GuardianStudentProfilePage })))
const GuardianAccountsPage = lazy(() => import('./features/guardians/pages/GuardianAccountsPage').then(m => ({ default: m.GuardianAccountsPage })))
const FacialSettingsPage = lazy(() => import('./features/facial/pages/FacialSettingsPage').then(m => ({ default: m.FacialSettingsPage })))
const FacialKioskPage = lazy(() => import('./features/facial/pages/FacialKioskPage').then(m => ({ default: m.FacialKioskPage })))
const OmrCameraPage = lazy(() => import('./features/omr/pages/OmrCameraPage').then(m => ({ default: m.OmrCameraPage })))

function PageLoader() {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72" />
      <div className="mt-4 space-y-3">
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
    </div>
  )
}

export function App() {
  useEffect(() => {
    localStorage.removeItem('iris-hide-financial')
  }, [])

  return (
    <AuthProvider>
      <SchoolProvider>
        <BrowserRouter>
          <Routes>
            {/* Rotas públicas */}
            <Route element={<PublicLayout />}>
              <Route path="/login" element={<LoginPage />} />
            </Route>

            {/* Quiosque facial: autentica pelo token do dispositivo, sem sessão de usuário */}
            <Route
              path="/facial/kiosk"
              element={<Suspense fallback={<PageLoader />}><FacialKioskPage /></Suspense>}
            />

            {/* Rotas autenticadas */}
            <Route element={<PrivateRoute />} errorElement={<RouteError />}>
              <Route element={<AppLayout />} errorElement={<RouteError />}>
                <Route path="/" element={<DashboardPage />} />

                {/* Hubs de navegação — gestor */}
                <Route element={<PrivateRoute allowedRoles={['gestor']} />}>
                  <Route path="/structure/classes" element={<Suspense fallback={<PageLoader />}><ClassStructurePage /></Suspense>} />
                  <Route path="/classes" element={<Suspense fallback={<PageLoader />}><ClassesPage /></Suspense>} />
                  <Route path="/settings" element={<Navigate to="/academic" replace />} />
                  <Route path="/subjects" element={<Suspense fallback={<PageLoader />}><SubjectsPage /></Suspense>} />
                  <Route path="/education-levels" element={<Suspense fallback={<PageLoader />}><EducationLevelsPage /></Suspense>} />
                  <Route path="/education-levels/:levelId/series" element={<Suspense fallback={<PageLoader />}><SeriesPage /></Suspense>} />
                  <Route path="/series" element={<Suspense fallback={<PageLoader />}><SeriesPage /></Suspense>} />
                  <Route path="/academic-periods" element={<Navigate to="/academic-years" replace />} />
                  <Route path="/class-periods" element={<Suspense fallback={<PageLoader />}><ClassPeriodsPage /></Suspense>} />
                  <Route path="/profile" element={<Suspense fallback={<PageLoader />}><GestorProfilePage /></Suspense>} />
                  <Route path="/facial" element={<Suspense fallback={<PageLoader />}><FacialSettingsPage /></Suspense>} />
                </Route>

                {/* Hubs de navegação — gestor e secretaria */}
                <Route element={<PrivateRoute allowedRoles={['gestor', 'secretaria']} />}>
                  <Route path="/academic-years" element={<Suspense fallback={<PageLoader />}><AcademicYearsPage /></Suspense>} />
                  <Route path="/people" element={<Suspense fallback={<PageLoader />}><HubPeoplePage /></Suspense>} />
                  <Route path="/students" element={<Suspense fallback={<PageLoader />}><StudentsPage /></Suspense>} />
                  <Route path="/guardians" element={<Suspense fallback={<PageLoader />}><GuardianAccountsPage /></Suspense>} />
                  <Route path="/students/new" element={<Suspense fallback={<PageLoader />}><StudentFormPage /></Suspense>} />
                  <Route path="/students/import" element={<Suspense fallback={<PageLoader />}><ImportStudentsPage /></Suspense>} />
                  <Route path="/students/:id" element={<Suspense fallback={<PageLoader />}><StudentDetailPage /></Suspense>} />
                  <Route path="/students/:id/edit" element={<Suspense fallback={<PageLoader />}><StudentFormPage /></Suspense>} />
                  <Route path="/students/:id/report" element={<Suspense fallback={<PageLoader />}><StudentReportPage /></Suspense>} />
                  <Route path="/scheduling" element={<Suspense fallback={<PageLoader />}><SchedulingPage /></Suspense>} />
                  <Route path="/scheduling/students" element={<Suspense fallback={<PageLoader />}><StudentSchedulingPage /></Suspense>} />
                  <Route path="/teachers" element={<Suspense fallback={<PageLoader />}><TeachersPage /></Suspense>} />
                  <Route path="/teachers/new" element={<Suspense fallback={<PageLoader />}><TeacherFormPage /></Suspense>} />
                  <Route path="/teachers/:id/edit" element={<Suspense fallback={<PageLoader />}><TeacherFormPage /></Suspense>} />
                  <Route path="/financial" element={<Suspense fallback={<PageLoader />}><TuitionsPage /></Suspense>} />
                  <Route path="/grades" element={<Suspense fallback={<PageLoader />}><GradesPage /></Suspense>} />
                  <Route path="/attendance" element={<Suspense fallback={<PageLoader />}><GestorAttendancePage /></Suspense>} />
                  <Route path="/dashboard/registration-status" element={<Suspense fallback={<PageLoader />}><RegistrationStatusPage /></Suspense>} />
                </Route>

                {/* Hubs de navegação — gestor, professor e secretaria */}
                <Route element={<PrivateRoute allowedRoles={['gestor', 'professor', 'secretaria']} />}>
                  <Route path="/academic" element={<Suspense fallback={<PageLoader />}><AcademicHubPage /></Suspense>} />
                  <Route path="/classes/:id" element={<Suspense fallback={<PageLoader />}><ClassDetailPage /></Suspense>} />
                  <Route path="/classes/:id/timetable" element={<Suspense fallback={<PageLoader />}><TimetablePage /></Suspense>} />
                  <Route path="/omr" element={<Suspense fallback={<PageLoader />}><OmrCameraPage /></Suspense>} />
                </Route>

                <Route element={<PrivateRoute allowedRoles={['gestor', 'professor', 'secretaria', 'guardian']} />}>
                  <Route path="/school-events" element={<Suspense fallback={<PageLoader />}><SchoolEventsPage /></Suspense>} />
                </Route>

                <Route element={<PrivateRoute allowedRoles={['guardian']} />}>
                  <Route path="/my-student" element={<Suspense fallback={<PageLoader />}><GuardianStudentsPage /></Suspense>} />
                  <Route path="/my-student/:id" element={<Suspense fallback={<PageLoader />}><GuardianStudentProfilePage /></Suspense>} />
                </Route>

                <Route element={<PrivateRoute allowedRoles={['gestor', 'professor']} />}>
                  <Route path="/lesson-records" element={<Suspense fallback={<PageLoader />}><LessonRecordsPage /></Suspense>} />
                  <Route path="/pedagogical" element={<Suspense fallback={<PageLoader />}><PedagogicalHubPage /></Suspense>} />
                  <Route path="/activities" element={<Suspense fallback={<PageLoader />}><ActivitiesPage /></Suspense>} />
                  <Route path="/activities/new" element={<Suspense fallback={<PageLoader />}><ExamFormPage /></Suspense>} />
                  <Route path="/activities/:id" element={<Suspense fallback={<PageLoader />}><ExamLayout /></Suspense>}>
                    <Route index element={<Navigate to="edit" replace />} />
                    <Route path="edit" element={<Suspense fallback={<PageLoader />}><ExamKeyPage /></Suspense>} />
                    <Route path="answers" element={<Suspense fallback={<PageLoader />}><ExamAnswersPage /></Suspense>} />
                  </Route>
                  <Route path="/exams" element={<Suspense fallback={<PageLoader />}><ExamsPage /></Suspense>} />
                  <Route path="/exams/new" element={<ActivityRedirect to="new" />} />
                  <Route path="/exams/:id/answers" element={<ActivityRedirect to="answers" />} />
                  <Route path="/exams/:id/edit" element={<ActivityRedirect to="edit" />} />
                  <Route path="/exams/:id" element={<Suspense fallback={<PageLoader />}><ExamLayout /></Suspense>}>
                    <Route index element={<Navigate to="results" replace />} />
                    <Route path="results" element={<Suspense fallback={<PageLoader />}><ExamResultsPage /></Suspense>} />
                    <Route path="map" element={<Suspense fallback={<PageLoader />}><ExamMapPage /></Suspense>} />
                  </Route>
                  <Route path="/exams/students/:studentId" element={<Suspense fallback={<PageLoader />}><StudentExamsPage /></Suspense>} />
                  <Route path="/questions" element={<Suspense fallback={<PageLoader />}><QuestionsPage /></Suspense>} />
                  <Route path="/student-discipline" element={<Suspense fallback={<PageLoader />}><StudentDisciplinePage /></Suspense>} />
                </Route>

                {/* Professor Dashboard */}
                <Route element={<PrivateRoute allowedRoles={['professor']} />}>
                  <Route path="/questions/new" element={<Suspense fallback={<PageLoader />}><QuestionFormPage /></Suspense>} />
                  <Route path="/questions/:id/edit" element={<Suspense fallback={<PageLoader />}><QuestionFormPage /></Suspense>} />
                  <Route path="/professor" element={<Suspense fallback={<PageLoader />}><ProfessorDashboardPage /></Suspense>} />
                  <Route path="/professor/classes" element={<Suspense fallback={<PageLoader />}><MyClassesPage /></Suspense>} />
                  <Route path="/professor/grades" element={<Suspense fallback={<PageLoader />}><ProfessorGradesPage /></Suspense>} />
                  <Route path="/professor/performance" element={<Suspense fallback={<PageLoader />}><ClassPerformancePage /></Suspense>} />
                  <Route path="/professor/attendance" element={<Suspense fallback={<PageLoader />}><TeacherAttendancePage /></Suspense>} />
                  <Route path="/professor/profile" element={<Suspense fallback={<PageLoader />}><ProfessorProfilePage /></Suspense>} />
                </Route>

                {/* Secretaria */}
                <Route element={<PrivateRoute allowedRoles={['secretaria']} />}>
                  <Route path="/schools-hub" element={<Suspense fallback={<PageLoader />}><HubSchoolsPage /></Suspense>} />
                  <Route path="/my-schools" element={<Suspense fallback={<PageLoader />}><MySchoolsPage /></Suspense>} />
                </Route>

                {/* Admin */}
                <Route element={<PrivateRoute allowedRoles={['admin']} />}>
                  <Route path="/admin" element={<Suspense fallback={<PageLoader />}><HubAdminPage /></Suspense>} />
                  <Route path="/admin/activity" element={<Suspense fallback={<PageLoader />}><AdminActivityPage /></Suspense>} />
                  <Route path="/secretarias" element={<Suspense fallback={<PageLoader />}><SecretariasPage /></Suspense>} />
                </Route>

                {/* Admin e secretaria */}
                <Route element={<PrivateRoute allowedRoles={['admin', 'secretaria']} />}>
                  <Route path="/schools" element={<Suspense fallback={<PageLoader />}><SchoolsPage /></Suspense>} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster />
        </BrowserRouter>
      </SchoolProvider>
    </AuthProvider>
  )
}
