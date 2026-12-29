# Reconhecimento facial no Íris

Integração opcional para registrar presença de alunos por reconhecimento
facial. O motor facial (`ReconhecimentoFacial`) roda de forma centralizada e é
acessado apenas pelo backend do Íris; o navegador nunca recebe a credencial do
motor. Cada reconhecimento confirmado grava a presença do aluno e substitui a
chamada anterior daquele aluno na data.

## Configuração no backend

Variáveis em `.env`:

| Variável | Descrição |
| --- | --- |
| `FACIAL_ENGINE_URL` | URL interna do motor facial |
| `FACIAL_ENGINE_API_KEY` | Credencial do motor usada server-side pelo Íris |
| `FACIAL_ENGINE_TIMEOUT_MS` | Timeout das chamadas ao motor (padrão `8000`) |

Sem `FACIAL_ENGINE_URL` e `FACIAL_ENGINE_API_KEY`, a interface indica que o
motor não está configurado e bloqueia cadastro e reconhecimento. A migration
`0037_facial_recognition.sql` adiciona as colunas de configuração em `schools` e
as tabelas `biometric_consents`, `facial_enrollments`, `facial_devices` e
`facial_checkins`.

## Fluxo administrativo (gestor)

1. Acesse **Reconhecimento facial** no menu lateral.
2. Em **Configuração**, habilite o recurso para a escola e confira o fuso
   horário usado para definir a data local do check-in. O modo de frequência é
   sempre automático: reconhecimentos confirmados marcam o aluno como presente
   e substituem a chamada anterior do aluno naquela data.
3. Em **Dispositivos**, crie um dispositivo por quiosque. O token `fdev_...` é
   exibido uma única vez e armazenado no banco apenas como SHA-256. O token pode
   ser rotacionado ou revogado a qualquer momento.
4. Na aba **Cadastro facial**, busque e selecione o aluno. A lista é paginada e
   a busca filtra por nome ou matrícula no servidor.
5. Envie 5 fotos (webcam guiada ou seleção de arquivos). Na captura guiada, use tela cheia quando necessário e siga os passos: frente neutra, leve giro à esquerda, leve giro à direita, frente com sorriso discreto e frente com variação de luz/óculos. O envio é progressivo
   (`begin=true` na primeira e `finalize=true` na última). Recapturar substitui
   apenas os modelos faciais atuais do aluno. A foto comum do aluno
   (`students.photoUrl`) nunca é usada como modelo biométrico.
6. Internamente o backend mantém um registro de consentimento compatível com o
   motor facial ao concluir o cadastro; a interface administrativa não exibe
   etapas de consentimento nem faixa etária.

## Quiosque

Abra `/facial/kiosk` no dispositivo autorizado. A rota não exige sessão de
usuário: a autenticação é feita pelo token do dispositivo em
`POST /api/facial/recognize` (`X-Device-Token`). O token fica salvo no
armazenamento local do navegador do quiosque.

- A câmera ocupa a tela inteira do quiosque para orientar o posicionamento do
  aluno, com marcação central e resultado sobreposto em área compacta.
- O ciclo captura 5 quadros em sequência (o motor aceita de 3 a 5 e exige pelo
  menos 3 válidos) e aguarda a resposta do servidor antes de iniciar o próximo.
- O quiosque só envia quadros ao motor quando detecta presença/movimento na
  câmera (ou após um intervalo de segurança), evitando chamadas e respostas
  `422` repetidas quando não há ninguém diante da câmera.
- Respostas `422` do motor (quadros insuficientes, rosto não detectado ou
  vivacidade reprovada) não interrompem o ciclo: o quiosque exibe a orientação
  de enquadramento e tenta novamente. As imagens continuam sendo processadas
  apenas em memória.
- A câmera exige `localhost` ou HTTPS e permissão do navegador.
- Resultados possíveis: aluno reconhecido (presença registrada automaticamente)
  ou não reconhecido (nenhuma presença é gravada).
- Token inválido/revogado, escola desabilitada ou motor indisponível interrompem
  o ciclo e exibem uma mensagem em português.

## Frequência

- O reconhecimento confirmado grava a presença do aluno na turma em que está
  matriculado, atualizando a chamada já existente naquela data. A constraint
  única garante no máximo uma presença por aluno, turma e data.
- `unknown`, inconsistência de quadros ou aluno inativo não gravam check-in nem
  presença.
- Nas telas de frequência do professor e da secretaria/gestor, o check-in facial
  aparece com horário e indica que a presença foi aplicada automaticamente. O
  professor ainda pode ajustar manualmente a chamada e salvar se necessário.

## Privacidade e limites

- Imagens são processadas apenas em memória, nunca gravadas ou registradas em
  log pelo Íris nem pelo motor.
- Embeddings permanecem cifrados no motor facial e não trafegam para o
  navegador.
- Distâncias faciais não são porcentagem de certeza nem taxa de precisão.
- O recurso é opcional e não substitui uma alternativa não biométrica.
