# Relatório de Testes Manuais — Reconhecimento Facial, Gabarito (OMR) e Painel do Gestor

**Projeto:** Íris Educação (`education-gestor`)  
**Data:** 27/12/2026  
**Tipo:** Testes manuais exploratórios e de fluxo real  
**Branch / Commit base:**
- `Iris`: `main` (`4e1e85b`)
- `ReconhecimentoFacial`: `master` (`8c39d7f`)
- `CorretorGabarito`: `master` (`4f6ca2b`)

> **Nota de atualização:** as seções 4 a 7 registram o diagnóstico original de
> 27/12/2026. A situação corrigida e as pendências reais de execução manual
> estão consolidadas na seção 8.

---

## 1. Resumo Executivo

Os testes manuais foram executados localmente com os dois motores de visão computacional conectados ao backend do Íris. O **motor de reconhecimento facial** destacou-se muito positivamente em **velocidade de leitura e qualidade**.

As principais oportunidades de melhoria encontradas concentram-se em **UX e fluxo operacional** no painel do gestor, especialmente na **gestão de ano letivo**, **criação de avaliações**, **ordenação de alunos em Notas**, **cadastro facial guiado** e no **fluxo/interface de correção de gabarito (OMR)** (incluindo geração de modelos).

| Categoria | Quantidade |
| --- | --- |
| Pontos positivos | 1 |
| Bugs / inconsistências funcionais | 3 |
| Melhorias de UX / interface | 3 |
| Lacunas de fluxo / funcionalidades | 2 |

---

## 2. Ambiente Local Utilizado

| Serviço | Endereço | Status |
| --- | --- | --- |
| Íris Web (Frontend) | `http://localhost:5174` | Ativo |
| Íris API (Backend) | `http://127.0.0.1:3333` | Ativo |
| Motor Reconhecimento Facial (`SFace-YuNet-2026may` + anti-spoof) | `http://127.0.0.1:8000` | Ativo |
| Motor OMR (`CorretorGabarito`) | `http://127.0.0.1:8001` | Ativo |
| PostgreSQL 16 (`education_gestor` + `corretor_gabarito`) | `localhost:5432` | Ativo |
| MinIO (S3 local) | `localhost:9000` | Ativo |

> **Observação de setup:** os dois motores usavam a porta `8000` por padrão e ambos os repositórios locais precisaram ser atualizados (`git merge --ff-only`) para ficarem compatíveis com o contrato da API do Íris (rotas *stateless* `/v1/read` no OMR e suporte multi-tenant `X-School-Id` no facial).

---

## 3. Pontos Positivos

### 3.1. Velocidade e qualidade do reconhecimento facial
- **Avaliação:** Excelente.
- **Observação:** A velocidade de leitura e a qualidade do reconhecimento facial impressionaram positivamente durante os testes locais. Ótimo trabalho na criação do motor (*yago é fera rs*).

---

## 4. Bugs e Inconsistências Encontradas

### 4.1. Sistema não atualiza ao encerrar e trocar o ano letivo
- **Severidade:** Alta
- **Área:** Painel do gestor → Anos letivos
- **Descrição:** Ao encerrar o ano letivo atual (`Ano Letivo 2025`) e ativar um novo (`Ano Letivo 2027`), o sistema não reflete a troca automaticamente nas demais telas.
- **Causa técnica identificada:**
  - Em `apps/web/src/features/classes/hooks/useAcademicYears.ts`, a mutation de atualização de status invalida apenas `['academic-years']`, sem invalidar queries dependentes (turmas e períodos).
  - As 12 turmas existentes no banco continuaram vinculadas ao `Ano Letivo 2025` encerrado, enquanto o `Ano Letivo 2027` ficou sem turmas vinculadas.
- **Impacto:** O usuário perde a visão esperada das turmas/avaliações ativas após trocar de ano letivo.

### 4.2. Alunos fora de ordem alfabética na parte de Notas
- **Severidade:** Média
- **Área:** Painel do gestor → Notas
- **Descrição:** Na seção de notas, os alunos não estão sendo exibidos em ordem alfabética.
- **Impacto:** Além de dificultar a conferência manual, isso gera desalinhamento visual com a numeração automática da turma (**Nº** em ordem alfabética `pt-BR`), usada pela correção de gabarito OMR para casar o número lido com o aluno.

### 4.3. Incompatibilidade de notas legadas com avaliações no seed
- **Severidade:** Baixa (impacta testes e dados antigos)
- **Área:** Banco de dados / Avaliações
- **Descrição:** As **56.352** notas do seed antigo estão sem `assessment_id` (`NULL`), enquanto a tabela `assessments` está vazia (`0` registros). Na tela, aparecem notas preenchidas, mas não há nenhuma avaliação disponível para seleção em `/omr`.

---

## 5. Lacunas de Fluxo / Funcionalidades

### 5.1. Painel do gestor não permite criar avaliações
- **Prioridade:** Alta
- **Área:** Painel do gestor → Turmas / Notas / `/omr`
- **Descrição:** O gestor tem acesso à tela **Leitura de gabarito** (`/omr`), que exige selecionar uma **avaliação**. Porém, o componente `GradeGrid` (que contém o botão **Adicionar avaliação**) está renderizado **apenas** em `ProfessorGradesPage.tsx` (painel do professor), não existindo no painel do gestor.
- **Impacto:** O gestor fica bloqueado no fluxo de OMR e precisa sair da conta e logar como professor apenas para criar uma avaliação. Além disso, o modal inicial de `/omr` não oferece atalho para criar avaliação caso a turma ainda não tenha nenhuma.

### 5.2. Falta de geração de modelo de gabarito dentro do Íris
- **Prioridade:** Alta
- **Área:** Leitura de gabarito (`/omr`)
- **Descrição:** Não existe opção na interface do Íris para **gerar/baixar o modelo de gabarito** (PDF/PNG) com base na turma/avaliação selecionada.
- **Impacto:** Hoje o usuário depende de gerar folhas externamente (via CLI `omr_core.generate` ou interface auxiliar do `CorretorGabarito`).

---

## 6. Melhorias de UX e Interface

### 6.1. Fuso horário deve ser caixa de seleção (`Select`), não campo de escrita
- **Área:** Reconhecimento facial → Configuração (`FacialSettingsPage.tsx`)
- **Descrição:** Atualmente o campo **Fuso horário da escola** usa um `<Input list="facial-timezone-options">` (texto livre com sugestões), permitindo digitação incorreta.
- **Sugestão:** Substituir por um componente de seleção (`Select`) com a lista de fusos horários válidos do Brasil.

### 6.2. Cadastro facial: maximizar tela e exibir instruções guiadas
- **Área:** Reconhecimento facial → Cadastro facial
- **Descrição:**
  - Falta uma opção para **maximizar/expandir a tela** da câmera durante a captura das 5 fotos.
  - Faltam as **instruções visuais/guiadas** de posicionamento e captura que estavam presentes no modelo de teste/apresentação do projeto `ReconhecimentoFacial`.
- **Sugestão:** Adicionar modo expandido/tela cheia na captura e replicar as instruções passo a passo do protótipo de apresentação.

### 6.3. Ano letivo: confirmação ao encerrar e opção de reativar
- **Área:** Painel do gestor → Anos letivos
- **Descrição:**
  - Não há **mensagem/diálogo de confirmação** antes de encerrar um ano letivo.
  - Não existe opção na interface para **reativar** um ano letivo encerrado (durante o teste, foi necessário reativar diretamente via SQL no PostgreSQL).
- **Sugestão:** Incluir `ConfirmDialog` ao encerrar e disponibilizar ação de reativação (com confirmação) para gestores.

### 6.4. Interface e fluxo de correção de gabarito (OMR)
- **Área:** Leitura de gabarito (`/omr`)
- **Descrição:** O fluxo atual de `/omr` foi considerado ruim e pouco prático para uso real.
- **Sugestão:** Aproximar a interface e o fluxo do **modelo de teste usado na apresentação do projeto** (`CorretorGabarito`), integrando também a geração do modelo de gabarito no mesmo espaço.

---

## 7. Priorização Sugerida

| Prioridade | Item | Área |
| --- | --- | --- |
| **P1** | Atualizar queries dependentes e fluxo de troca ao encerrar/ativar ano letivo | Anos letivos |
| **P1** | Permitir criar/editar avaliações no painel do gestor (ou atalho direto no `/omr`) | Avaliações / OMR |
| **P1** | Reformular interface/fluxo do `/omr` (baseado no modelo de apresentação) + geração de gabarito | OMR |
| **P2** | Adicionar confirmação ao encerrar e ação de reativar ano letivo | Anos letivos |
| **P2** | Ordenar alunos em ordem alfabética na parte de Notas | Notas |
| **P2** | Maximizar câmera e incluir instruções guiadas no cadastro facial | Reconhecimento facial |
| **P3** | Trocar campo de fuso horário de escrita livre para caixa de seleção (`Select`) | Reconhecimento facial |
| **P3** | Atualizar seed/tratamento de notas legadas sem `assessment_id` | Banco / Seed |

---

## 8. Reconciliação com a implementação atual

Este relatório foi escrito antes das correções realizadas no Íris e nos motores
conectados. O estado atual é:

| Item | Estado atual | Evidência no código |
| --- | --- | --- |
| 4.1 Troca de ano letivo | **Implementado** | Ativação transacional, encerramento opcional do ano ativo, cópia de turmas, invalidação de contexto e filtro pelo ano ativo em Turmas, Notas e OMR. |
| 4.2 Ordenação de alunos | **Implementado** | `GradeGrid` e `GradesPage` ordenam por nome `pt-BR` e exibem `studentNumber`. |
| 4.3 Notas legadas | **Implementado** | Seed cria avaliações; migration `0039_backfill_legacy_assessments.sql` vincula notas órfãs de forma idempotente. |
| 5.1 Avaliações pelo gestor | **Implementado** | Gestor usa `GradeGrid`, pode criar avaliações e lançar notas; `/omr` oferece atalho de criação. |
| 5.2 Modelo de gabarito | **Implementado** | Motor expõe `GET /v1/template`; Íris expõe `GET /api/omr/template` para PDF/PNG. |
| 6.1 Fuso horário | **Implementado** | Frontend usa `Select`; backend aceita somente fusos brasileiros permitidos. |
| 6.2 Captura facial | **Implementado** | Captura guiada com cinco poses, tela cheia e fallback de upload. |
| 6.3 Confirmação e reativação | **Implementado** | `ConfirmDialog` para encerrar/reativar e endpoint transacional de ativação. |
| 6.4 Fluxo OMR | **Implementado** | Fluxo em etapas, geração de modelo, câmera/upload, prévia, resultado e overlay de conferência. |

### 8.1 Pendências de execução manual

Estas verificações não podem ser substituídas apenas por build ou teste unitário:

1. Executar a migration `0038` e o backfill `0039` em uma cópia do banco com dados legados e confirmar que nenhuma nota permanece com `assessment_id IS NULL`.
2. Fazer uma virada completa no navegador: encerrar o ano ativo, ativar outro com cópia de turmas e confirmar as telas de Turmas, Notas e OMR sem recarregamento manual.
3. Imprimir um modelo PDF gerado pelo Íris em 100%, fotografar uma folha e confirmar a leitura com overlay e associação do número do aluno.
4. Capturar as cinco poses faciais em tela cheia, incluindo o fallback quando `FaceDetector` não estiver disponível.
5. Repetir os fluxos com um usuário `secretaria` usando `X-School-Id` e confirmar o isolamento entre escolas.

### 8.2 Limitações do ambiente de teste

Os testes automatizados do motor CorretorGabarito não foram executados neste
ambiente porque o Python disponível não possui o módulo `cv2`. Os testes focados
do Íris, os builds da API/web e as suítes web dos fluxos alterados foram
executados com sucesso.
