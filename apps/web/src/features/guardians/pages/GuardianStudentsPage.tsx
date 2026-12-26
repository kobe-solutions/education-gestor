import { Link } from 'react-router'
import { ArrowRight, GraduationCap, School, Users } from 'lucide-react'
import { useGuardianStudents } from '../hooks/useGuardianStudents'
import { PageHead } from '../../../components/PageHead'
import { Card, CardContent } from '../../../components/ui/card'
import { buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { StatusBadge } from '../../../components/StatusBadge'

export function GuardianStudentsPage() {
  const { data: students = [], isLoading, isError } = useGuardianStudents()

  return (
    <div className="space-y-6">
      <PageHead title="Meu aluno" subtitle="Consulte a ficha dos estudantes vinculados à sua conta." />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-44 rounded-xl" />)}
        </div>
      ) : isError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">
          Não foi possível carregar os estudantes vinculados. Tente novamente.
        </div>
      ) : students.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <Users className="size-9 text-muted-foreground" />
          <p className="font-medium">Nenhum estudante vinculado</p>
          <p className="max-w-md text-sm text-muted-foreground">Peça à instituição para conferir o vínculo do seu cadastro com o estudante.</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {students.map((student) => (
            <Card key={student.id} className="overflow-hidden">
              <CardContent className="flex h-full flex-col gap-4 p-5">
                <div className="flex items-center gap-3">
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary">
                    {student.photoUrl
                      ? <img src={student.photoUrl} alt={student.name} className="size-full object-cover" />
                      : <GraduationCap size={22} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">{student.name}</h2>
                    <div className="mt-1"><StatusBadge status={student.enrollmentStatus} kind="enrollment" /></div>
                  </div>
                </div>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2"><School size={15} />{student.schoolName}</p>
                  <p className="pl-[23px]">Matrícula: {student.enrollmentCode}</p>
                </div>
                <Link to={`/my-student/${student.id}`} className={buttonVariants({ variant: 'outline', className: 'mt-auto w-full justify-between' })}>Abrir ficha <ArrowRight size={16} /></Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
