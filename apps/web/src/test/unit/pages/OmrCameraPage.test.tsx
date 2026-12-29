import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../render'
import { OmrCameraPage } from '../../../features/omr/pages/OmrCameraPage'
import { useOmrCamera } from '../../../features/omr/hooks/useOmrCamera'
import { useOmrPreflight, useOmrRead, useOmrTemplate } from '../../../features/omr/hooks/useOmr'

vi.mock('../../../features/omr/hooks/useOmrCamera', () => ({
  useOmrCamera: vi.fn(),
}))

vi.mock('../../../features/omr/hooks/useOmr', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../features/omr/hooks/useOmr')>()
  return {
    ...actual,
    useOmrPreflight: vi.fn(),
    useOmrRead: vi.fn(),
    useOmrTemplate: vi.fn(),
  }
})

const setupContext = vi.hoisted(() => ({
  classId: 'class-1',
  className: '1º Ano A',
  classShift: 'Manhã',
  periodId: 'period-1',
  periodName: '1º Bimestre',
  assessmentId: 'assessment-1',
  assessmentName: 'Prova de Matemática',
  subjectName: 'Matemática',
}))

vi.mock('../../../features/omr/components/OmrSetupDialog', () => ({
  OmrSetupDialog: ({
    open,
    onComplete,
    onOpenChange,
  }: {
    open: boolean
    onComplete: (context: typeof setupContext) => void
    onOpenChange: (open: boolean) => void
  }) => (open ? (
    <div role="dialog" aria-label="Seleção de turma e prova">
      <button type="button" onClick={() => onComplete(setupContext)}>Concluir seleção</button>
      <button type="button" onClick={() => onOpenChange(false)}>Cancelar seleção</button>
    </div>
  ) : null),
}))

const mockUseOmrCamera = vi.mocked(useOmrCamera)
const mockUseOmrPreflight = vi.mocked(useOmrPreflight)
const mockUseOmrRead = vi.mocked(useOmrRead)
const mockUseOmrTemplate = vi.mocked(useOmrTemplate)

beforeEach(() => {
  vi.clearAllMocks()
  mockUseOmrCamera.mockReturnValue({
    videoRef: { current: null },
    active: false,
    error: null,
    start: vi.fn().mockResolvedValue(false),
    stop: vi.fn(),
    capture: vi.fn().mockResolvedValue(null),
  })
  mockUseOmrPreflight.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useOmrPreflight>)
  mockUseOmrRead.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useOmrRead>)
  mockUseOmrTemplate.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useOmrTemplate>)
})

function completeSetup() {
  fireEvent.click(screen.getByRole('button', { name: 'Concluir seleção' }))
}

describe('OmrCameraPage', () => {
  it('abre a seleção de turma e prova e libera o formulário após concluir', () => {
    renderWithProviders(<OmrCameraPage />)

    expect(screen.getByRole('dialog', { name: 'Seleção de turma e prova' })).toBeInTheDocument()
    expect(screen.getByText('Selecione a turma e a prova')).toBeInTheDocument()
    expect(screen.queryByLabelText('Questões (1 a 100)')).not.toBeInTheDocument()

    completeSetup()

    expect(screen.queryByRole('dialog', { name: 'Seleção de turma e prova' })).not.toBeInTheDocument()
    expect(screen.getByText('1º Ano A')).toBeInTheDocument()
    expect(screen.getByText('1º Bimestre')).toBeInTheDocument()
    expect(screen.getByText('Prova de Matemática')).toBeInTheDocument()
    expect(screen.getByText('Matemática')).toBeInTheDocument()
    expect(screen.queryByText(/Leitura em revisão/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Questões (1 a 100)')).toHaveValue(10)
    expect(screen.getByLabelText('Alternativas por questão (2 a 5)')).toHaveValue(5)
    expect(screen.getByLabelText('Título da folha (opcional)')).toHaveValue('Prova de Matemática')
    expect(screen.getByText(/As respostas reconhecidas aparecerão aqui/)).toBeInTheDocument()
  })

  it('permite cancelar, reabrir e alterar a seleção', () => {
    renderWithProviders(<OmrCameraPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar seleção' }))
    expect(screen.getByRole('button', { name: 'Escolher turma e prova' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Escolher turma e prova' }))
    expect(screen.getByRole('dialog', { name: 'Seleção de turma e prova' })).toBeInTheDocument()

    completeSetup()
    expect(screen.getByRole('button', { name: 'Alterar seleção' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Alterar seleção' }))
    expect(screen.getByRole('dialog', { name: 'Seleção de turma e prova' })).toBeInTheDocument()
  })

  it('mostra o fluxo em etapas com câmera e download do modelo visíveis', () => {
    renderWithProviders(<OmrCameraPage />)
    completeSetup()

    expect(screen.getByText('Etapa 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Baixar modelo PDF (A4)' })).toBeInTheDocument()
    expect(screen.getByLabelText('Formato do arquivo')).toHaveTextContent('PDF')
    expect(screen.getByLabelText('Formato de impressão')).toHaveTextContent('1 folha A4')
    expect(screen.getByLabelText('Prévia da câmera para leitura de gabarito')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ativar câmera' })).toBeInTheDocument()
    expect(screen.getByText('Etapa 3')).toBeInTheDocument()
  })

  it('baixa o modelo de gabarito com os dados configurados', async () => {
    const mutateAsync = vi.fn().mockResolvedValue('template-q3-c4-A4.pdf')
    mockUseOmrTemplate.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useOmrTemplate>)
    renderWithProviders(<OmrCameraPage />)
    completeSetup()

    fireEvent.change(screen.getByLabelText('Questões (1 a 100)'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Alternativas por questão (2 a 5)'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Baixar modelo PDF (A4)' }))

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        questions: 3,
        choices: 4,
        title: 'Prova de Matemática',
        format: 'pdf',
        printSize: 'A4',
        copiesPerA4: 1,
      }),
    )
  })

  it('valida o modelo antes de enviar uma imagem', () => {
    const read = { mutateAsync: vi.fn(), isPending: false }
    mockUseOmrRead.mockReturnValue(read as unknown as ReturnType<typeof useOmrRead>)
    renderWithProviders(<OmrCameraPage />)
    completeSetup()

    fireEvent.change(screen.getByLabelText('Questões (1 a 100)'), { target: { value: '0' } })
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['fake'], 'folha.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    expect(screen.getByRole('alert')).toHaveTextContent('Informe de 1 a 100 questões')
    expect(read.mutateAsync).not.toHaveBeenCalled()
  })

  it('valida o gabarito contra a quantidade de questões e alternativas', () => {
    const read = { mutateAsync: vi.fn(), isPending: false }
    mockUseOmrRead.mockReturnValue(read as unknown as ReturnType<typeof useOmrRead>)
    renderWithProviders(<OmrCameraPage />)
    completeSetup()

    fireEvent.change(screen.getByLabelText('Questões (1 a 100)'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Alternativas por questão (2 a 5)'), { target: { value: '4' } })
    fireEvent.change(screen.getByLabelText('Gabarito (opcional)'), { target: { value: 'A,B,F' } })
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['fake'], 'folha.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    expect(screen.getByRole('alert')).toHaveTextContent('Use apenas alternativas de A a D no gabarito.')
    expect(read.mutateAsync).not.toHaveBeenCalled()
  })

  it('aceita imagem arrastada e mostra o arquivo selecionado', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({
      status: 'needs_review',
      review_reasons: [],
      layout_id: 'omr-a4-v3-q10-c5',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'unreadable', payload: null },
      attendance: { value: null, digits: [] },
      answers: [],
    })
    mockUseOmrRead.mockReturnValue({ mutateAsync, isPending: false } as unknown as ReturnType<typeof useOmrRead>)
    renderWithProviders(<OmrCameraPage />)
    completeSetup()

    const dropZone = screen.getByText('Arraste a imagem aqui ou clique para selecionar').closest('label') as HTMLLabelElement
    const file = new File(['fake'], 'folha.png', { type: 'image/png' })
    fireEvent.drop(dropZone, { dataTransfer: { files: [file] } })

    expect(await screen.findByText('folha.png')).toBeInTheDocument()
    expect(screen.getByText('Enviar outra imagem da folha')).toBeInTheDocument()
    expect(mutateAsync).toHaveBeenCalledWith({
      file,
      questions: 10,
      choices: 5,
      title: 'Prova de Matemática',
      classId: 'class-1',
      assessmentId: 'assessment-1',
      includeOverlay: true,
    })
  })

  it('envia imagem e gabarito normalizado para leitura', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({
      status: 'needs_review',
      review_reasons: ['thresholds_not_calibrated'],
      layout_id: 'omr-a4-v3-q3-c4',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'read', payload: { layout_id: 'omr-a4-v3-q3-c4' } },
      attendance: { value: 42, digits: [] },
      answers: [],
    })
    mockUseOmrRead.mockReturnValue({ mutateAsync, isPending: false } as unknown as ReturnType<typeof useOmrRead>)
    renderWithProviders(<OmrCameraPage />)
    completeSetup()

    fireEvent.change(screen.getByLabelText('Questões (1 a 100)'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Alternativas por questão (2 a 5)'), { target: { value: '4' } })
    fireEvent.change(screen.getByLabelText('Gabarito (opcional)'), { target: { value: 'b, D, ' } })
    fireEvent.change(screen.getByLabelText('Título da folha (opcional)'), { target: { value: 'Prova' } })
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['fake'], 'folha.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    expect(mutateAsync).toHaveBeenCalledWith({
      file,
      questions: 3,
      choices: 4,
      title: 'Prova',
      answerKey: 'B,D,',
      classId: 'class-1',
      assessmentId: 'assessment-1',
      includeOverlay: true,
    })
  })

  it('mostra o aluno identificado e a nota registrada automaticamente', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({
      status: 'needs_review',
      review_reasons: ['thresholds_not_calibrated'],
      layout_id: 'omr-a4-v3-q4-c5',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'read', payload: { layout_id: 'omr-a4-v3-q4-c5' } },
      attendance: { value: 2, digits: [] },
      answers: [],
      score: { value: 3, max: 4, provisional: true },
      correct_count: 3,
      student_match: {
        status: 'matched',
        student_number: 2,
        student: {
          id: 'student-b',
          name: 'Bruno Alves',
          student_number: 2,
          enrollment_code: '20260002',
        },
      },
      grade: {
        status: 'saved',
        value: 7.5,
        assessment_id: 'assessment-1',
        student_id: 'student-b',
      },
    })
    mockUseOmrRead.mockReturnValue({ mutateAsync, isPending: false } as unknown as ReturnType<typeof useOmrRead>)
    renderWithProviders(<OmrCameraPage />)
    completeSetup()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['fake'], 'folha.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    expect(await screen.findByText('Aluno identificado pelo número 02')).toBeInTheDocument()
    expect(screen.getByText('Bruno Alves')).toBeInTheDocument()
    expect(screen.getByText('Nota registrada automaticamente')).toBeInTheDocument()
    expect(screen.getByText('7,5')).toBeInTheDocument()
  })

  it('avisa quando o número não corresponde a aluno da turma', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({
      status: 'needs_review',
      review_reasons: ['thresholds_not_calibrated'],
      layout_id: 'omr-a4-v3-q4-c5',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'unreadable', payload: null },
      attendance: { value: 9, digits: [] },
      answers: [],
      student_match: {
        status: 'student_not_found',
        student_number: 9,
        student: null,
      },
      grade: {
        status: 'student_not_matched',
        value: null,
        assessment_id: 'assessment-1',
        student_id: null,
      },
    })
    mockUseOmrRead.mockReturnValue({ mutateAsync, isPending: false } as unknown as ReturnType<typeof useOmrRead>)
    renderWithProviders(<OmrCameraPage />)
    completeSetup()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['fake'], 'folha.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    expect(await screen.findByText('Aluno não identificado')).toBeInTheDocument()
    expect(screen.getByText(/número 09 não corresponde a nenhum aluno desta turma/)).toBeInTheDocument()
  })
})
