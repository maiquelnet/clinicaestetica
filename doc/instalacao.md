# Guia de Instalação e Desenvolvimento

Atualizado em: 2026-10-17.

## Pré-requisitos

- Git;
- Node.js compatível com Vite 8 e npm;
- acesso ao repositório GitHub `maiquelnet/clinicaestetica`;
- acesso a um projeto Supabase de desenvolvimento/homologação, se a tarefa precisar de backend;
- acesso à equipe/projeto Vercel somente quando a tarefa envolver publicação;
- Deno ou Supabase CLI para validar Edge Functions;
- acesso Google Cloud/Meta apenas quando a tarefa envolver essas integrações.

## Checkout e frontend

```bash
git clone https://github.com/maiquelnet/clinicaestetica.git
cd clinicaestetica/app
npm ci
```

Crie `app/.env.local` a partir de `app/.env.example`:

```text
VITE_APP_ENV=development
VITE_SUPABASE_URL=<URL_DO_SUPABASE_DE_DESENVOLVIMENTO>
VITE_SUPABASE_PUBLISHABLE_KEY=<CHAVE_PUBLISHABLE_DEFAULT>
```

A documentação deste checkout identifica `xucttzuthznqwlhushmg` como produção e não confirma um projeto separado de staging. **Não copie a URL de produção para desenvolvimento/testes.** Confirme um backend de desenvolvimento autorizado antes de conectar a aplicação; sem ele, limite-se a verificações que não façam chamadas nem gravações remotas. A publishable key é encontrada em Supabase > Settings > API Keys. Ela pode estar no frontend porque o acesso efetivo é protegido por Auth/RLS. Nunca use secret key ou service role nesse arquivo.

Executar:

```bash
npm run dev
```

Validação obrigatória antes de commit:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Ambientes

| Ambiente | `VITE_APP_ENV` | Observação |
| --- | --- | --- |
| Local | `development` | Use backend dedicado de desenvolvimento; não use produção para testes. |
| Vercel Preview | `preview` | Só é isolado se suas variáveis e Edge Functions apontarem para um backend de homologação. Isso ainda precisa ser confirmado. |
| Vercel Production | `production` | Usa o Supabase de produção documentado. |

Todos os nomes iniciados por `VITE_` são incorporados ao bundle e devem ser considerados públicos.

## Publicação Vercel

O deploy parte da raiz do repositório. `vercel.json` configura:

```text
Install: cd app && npm ci
Build: cd app && npm run build
Output: app/dist
```

Passos:

1. Confirme que o projeto Vercel está ligado ao repositório, usa a raiz do repositório como Root Directory e que `main` é a Production Branch.
2. Configure `VITE_APP_ENV`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_META_APP_ID`, `VITE_META_EMBEDDED_SIGNUP_CONFIG_ID` e `VITE_META_GRAPH_VERSION` nos ambientes corretos. Para disponibilizar número dedicado, configure também `VITE_META_CLOUD_API_SIGNUP_CONFIG_ID` conforme o [runbook do WhatsApp](./whatsapp-coexistencia.md). O build falha se `VITE_APP_ENV` não corresponder ao ambiente Vercel.
3. Neste checkout, Preview e Production usam o mesmo Supabase de produção; não trate Preview como staging. Ative Deployment Protection e faça Preview apenas para o Sandbox do App Review até existir um backend isolado.
4. Faça push da branch de homologação para obter Preview, valide o check/URL da Vercel e só promova depois dos checks de qualidade e da publicação coordenada das migrations/Edge Functions necessárias.
5. Teste `https://www.esteticaschneider.com.br`, `/login`, `/dashboard` e `/cadastro-cliente`.

Se usar CLI:

```bash
npm install --global vercel
vercel login
vercel link
vercel env ls
vercel inspect <deployment-url>
```

Não versione a pasta `.vercel/`. O vínculo local contém metadados do projeto e é recriado por `vercel link`.

## Supabase CLI

Descubra a sintaxe da versão instalada antes de usar:

```bash
supabase --version
supabase --help
supabase functions --help
supabase migration --help
```

Vincule ao projeto somente em uma máquina autorizada:

```bash
supabase login
supabase link --project-ref xucttzuthznqwlhushmg
```

As migrations remotas foram aplicadas em parte por ferramentas que geraram timestamps diferentes dos arquivos locais. Compare o histórico antes de `db push`:

```bash
supabase migration list --local
supabase migration list --linked
```

Não execute `supabase db push` automaticamente enquanto as duas listas não estiverem reconciliadas.

## Edge Functions

Funções de produção:

```text
google-calendar-sync
google-reviews
whatsapp-messages
whatsapp-onboarding
```

Implantação:

```bash
supabase functions deploy google-calendar-sync --no-verify-jwt
supabase functions deploy google-reviews --no-verify-jwt
supabase functions deploy whatsapp-messages --no-verify-jwt
supabase functions deploy whatsapp-onboarding --no-verify-jwt
```

O uso de `--no-verify-jwt` é intencional apenas porque cada função possui seu próprio modelo de acesso. Revise o código antes de qualquer redeploy.

Secrets de produção podem ser cadastrados no Dashboard ou pela CLI:

```bash
supabase secrets list
supabase secrets set NOME=valor
```

Prefira fornecer um arquivo `.env` local ignorado pelo Git quando houver vários valores. Nunca coloque o arquivo no commit.

## Fonte Supabase canônica

Desde 2026-08-13, todas as Edge Functions e migrations ficam em `supabase/`. A pasta duplicada `app/supabase/` e a implementação WhatsApp experimental foram removidas. `supabase/functions/whatsapp-messages` corresponde à versão implantada baseada em `fila_mensagens`.

## Testes de Edge Functions

Google Calendar possui `core.test.ts`. A versão WhatsApp implantada ainda não possui suite dedicada. Rode com Deno:

```bash
deno test supabase/functions/google-calendar-sync/core.test.ts
deno check supabase/functions/google-calendar-sync/index.ts
deno check supabase/functions/google-reviews/index.ts
deno check supabase/functions/whatsapp-messages/index.ts
```

Criar testes automatizados para a versão WhatsApp implantada permanece como dívida técnica.

## Google e Meta

As instruções específicas estão em:

- [Google Agenda](./google-calendar.md)
- [WhatsApp Cloud API](./whatsapp-cloud.md)
- [WhatsApp coexistência](./whatsapp-coexistencia.md)
- [Operação e plataformas](./operacao-plataformas.md)

## Docker

Não há Dockerfile nem docker-compose. A arquitetura atual não precisa deles para produção: Vercel hospeda o frontend e Supabase hospeda o backend. Para banco local, prefira a stack do Supabase CLI.
