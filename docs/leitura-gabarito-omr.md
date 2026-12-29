# Leitura de gabaritos OMR no Íris

Integração opcional para ler folhas de resposta geradas pelo
[`CorretorGabarito`](../../CorretorGabarito) pela câmera do navegador. O motor
OMR roda de forma separada e é acessado apenas pelo backend do Íris; o
navegador nunca recebe a credencial do motor. Toda leitura nasce em revisão
para conferência humana e, quando há turma, avaliação e gabarito, pode registrar
automaticamente a nota do aluno identificado pelo número na turma.

## Configuração no backend

Variáveis em `.env`:

| Variável | Descrição |
| --- | --- |
| `OMR_ENGINE_URL` | URL interna do motor OMR (`CorretorGabarito`) |
| `OMR_ENGINE_API_KEY` | Mesma `OMR_API_KEY` configurada no motor, usada server-side |
| `OMR_ENGINE_TIMEOUT_MS` | Timeout das chamadas ao motor (padrão `15000`) |

Sem `OMR_ENGINE_URL` e `OMR_ENGINE_API_KEY`, as rotas respondem `503` com a
mensagem de serviço indisponível. Se o Íris estiver no Docker Compose, use o
gateway da rede (ex.: `http://172.18.0.1:8000`) e inicie o motor escutando nesse
endereço; em execução nativa, use `http://127.0.0.1:8000`. O motor expõe
`POST /v1/preflight`, `POST /v1/read` e `GET /v1/template` sem consultar nem gravar no banco. Não há
novas tabelas, migrations ou filas no Íris.

## Número do aluno na turma

Cada aluno recebe um **número dentro da turma**, calculado pela colocação
alfabética do nome (`pt-BR`), começando em 1. A lista é recalculada quando a
matrícula da turma muda e aparece em **Turmas → Turma → Alunos da turma**
(coluna **Nº**), na estrutura acadêmica e no lançamento de notas. O número
também é devolvido junto aos alunos em `GET /school-classes` e
`GET /school-classes/:id` (`studentNumber`). Não há coluna nova no banco; o
número é derivado da ordem alfabética da turma.

## Endpoints do Íris

- `GET /api/omr/template?questions=...&choices=...&title=...&format=pdf|png&printSize=A4&copiesPerA4=1` — gera o modelo sem persistência. `copiesPerA4` aceita 1, 2, 4, 6, 8 ou 12; valores acima de 1 exigem PDF/A4. A resposta baixa um PDF ou PNG. Imprima em 100%, sem ajustar à página.

- `POST /api/omr/preflight` — multipart `file` (JPG/PNG), `questions` (1–100) e
  `choices` (2–5). Devolve marcadores visíveis e nitidez para orientar a captura.
- `POST /api/omr/read` — multipart `file`, `questions`, `choices`, `title?`,
  `answer_key?` (alternativas separadas por vírgula ou lista JSON; vazio ou
  `null` indica questão anulada) e, opcionalmente, `class_id` e
  `assessment_id`. Devolve respostas por questão, número do aluno lido, QR,
  avisos de revisão e, com gabarito, acertos provisórios. Quando `class_id` e
  `assessment_id` são informados, o backend casa o número lido com a colocação
  alfabética da turma (`student_match`) e, se o aluno for identificado e houver
  gabarito, converte os acertos em nota de 0 a 10 e registra/atualiza a nota na
  avaliação selecionada (`grade`).

A assimilação da nota só acontece quando o número lido corresponde a um aluno
da turma, há gabarito informado e o QR não acusa modelo de folha divergente.
Caso contrário, a leitura continua visível sem alterar notas.

Ambas exigem JWT e aceitam os papéis `gestor`, `professor` e `secretaria` (com
escola ativa via `X-School-Id`). Limites: 20 MB por imagem, 40 megapixels e
validação do tipo real JPEG/PNG. Erros do motor são mapeados para mensagens
seguras em português (`413`, `422`, `502`, `503`, `504`).

## Tela

Acesse **Leitura de gabarito** no menu lateral (`/omr`) para abrir o
formulário de configuração da leitura:

1. Selecione a **turma** cujos gabaritos serão lidos (busque por nome, série,
   turno ou ano letivo).
2. Selecione o **período letivo** e a **prova/avaliação** correspondente na
   turma. A prova escolhida preenche automaticamente o título da folha, e a
   seleção pode ser alterada depois em **Alterar seleção**.
3. Escolha a quantidade de questões e alternativas impressa no modelo; título e
   gabarito são opcionais.
4. Prepare o modelo com questões, alternativas e título; baixe PDF ou PNG e imprima em 100%, sem ajustar à página. Ative a câmera (traseira quando disponível) ou envie uma foto JPG/PNG.
   Use **Verificar enquadramento** para uma prévia dos quatro marcadores e da
   nitidez, ou **Capturar e ler** para reconhecer as marcações.
5. Confira número do aluno, QR, respostas e avisos. Com gabarito informado, a
   tela mostra a contagem de acertos provisória, o aluno identificado pelo
   número na turma e a nota registrada automaticamente na avaliação escolhida.

A câmera exige HTTPS ou `localhost`. Sem câmera, permissão ou em contexto
inseguro, a tela orienta o usuário e mantém o envio de imagem disponível.

## Privacidade e limites

- A imagem original não é gravada pelo Íris nem pelo motor e não aparece em
  logs; o conteúdo das respostas também não é registrado em log.
- A leitura automática continua sujeita à conferência humana. A única alteração
  automática é o registro/atualização da nota da avaliação selecionada para o
  aluno identificado pelo número, quando há gabarito informado.
- A nota é calculada proporcionalmente aos acertos, de 0 a 10, com duas casas
  decimais (por exemplo, 3 acertos em 4 questões = 7,5).
