# WhatsApp Business: coexistência e número dedicado

Atualizado em 2026-11-24. A versão publicada em 2026-11-17 contém o onboarding de coexistência. A escolha entre os dois modos foi adicionada no código local e depende de publicação controlada e validação dos fluxos com números reais autorizados.

## Resultado esperado

O número que já está ativo no app WhatsApp Business do celular passa pelo Embedded Signup v4 com `featureType=whatsapp_business_app_onboarding`. Depois da autorização, o mesmo número fica disponível para a Cloud API e continua utilizável no app do celular.

Para o modo dedicado, a clínica usa outro número sob seu controle e apto a receber o código de verificação da Meta. O novo número opera pela Cloud API. O número atual da clínica pode continuar no celular. Os dois modos usam a mesma fila de envio, webhook e integração por clínica.

## Pré-requisitos externos

- App WhatsApp Business atualizado e número em uso no celular; a elegibilidade e os limites são decididos pela Meta durante o fluxo.
- App Meta em modo e revisão compatíveis com Embedded Signup, permissões `whatsapp_business_management` e `whatsapp_business_messaging`, e configuração v4 ativa.
- Conta/portfólio empresarial e WABA sob a conta que fará o onboarding.
- Domínio HTTPS do site permitido no Facebook Login for Business e callback do webhook configurado no WhatsApp Manager.
- A Meta precisa reconhecer o negócio como Tech Provider/Solution Partner quando essa exigência aparecer no painel. O código do site não concede essa habilitação.

## Configuração no site

Variáveis públicas do build da Vercel:

```text
VITE_META_APP_ID=1637078911202031
VITE_META_EMBEDDED_SIGNUP_CONFIG_ID=1428537329377840
VITE_META_CLOUD_API_SIGNUP_CONFIG_ID=<configuration_id_v4_para_cloud_api>
VITE_META_GRAPH_VERSION=v23.0
```

O App ID e os Configuration IDs são identificadores públicos. Não coloque App Secret, token de acesso ou token de verificação em `VITE_*`. Configure o ID dedicado somente após confirmar que a configuração do mesmo app abre o fluxo padrão de Cloud API. O frontend habilita o modo dedicado quando o ID estiver configurado e o `status` da nova Edge Function anunciar suporte.

Secrets da Edge Function `whatsapp-onboarding`:

```text
META_APP_ID
META_APP_SECRET
META_GRAPH_VERSION             # opcional; se ausente usa WHATSAPP_GRAPH_VERSION ou v23.0
META_WEBHOOK_VERIFY_TOKEN
```

Depois de configurar a Meta, o frontend chama `whatsapp-onboarding`. O código temporário nunca é persistido pelo navegador: a função troca-o server-side e grava o token retornado no Supabase Vault com o nome `meta:<clinic_id>:access_token`. App Secret e token de verificação também são copiados para os nomes por clínica usados pelo webhook.

## Sequência implementada

1. Em **Configurações > Parâmetros Gerais > Conectar WhatsApp Business**, o administrador escolhe o tipo de conexão. Uma clínica com número ativo pode reconectar o mesmo número no mesmo modo. Trocas de número ou modo exigem operação assistida.
2. A SDK abre o Embedded Signup v4. Coexistência envia `featureType=whatsapp_business_app_onboarding` e espera `FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING`. O fluxo padrão de Cloud API espera `FINISH`.
3. O navegador recebe o código temporário e os dados de sessão `waba_id`/`phone_number_id` por canais separados.
4. A Edge Function troca o código, confirma que o número pertence à WABA e consulta o estado do número. Coexistência exige `is_on_biz_app=true` e `platform_type=CLOUD_API` e segue direto para a assinatura dos webhooks.
5. Para o modo dedicado, a Meta precisa retornar `is_on_biz_app=false`. Se o número ainda não estiver conectado à Cloud API, a Edge Function chama `/{phone_number_id}/register` com o PIN de seis dígitos escolhido ou informado pelo administrador. O sistema não armazena o PIN e evita novo registro de número já conectado.
6. A Edge Function chama `/{waba_id}/subscribed_apps` antes de persistir a integração no Vault/tabela privada com o modo correspondente. O painel exibe o número e o tipo de conexão.

## Limites e operação

- O vínculo pode ser reconectado, mas não deve ser repetido sem necessidade; códigos do Embedded Signup expiram rapidamente.
- A coexistência não torna grupos, chamadas ou todos os recursos do app disponíveis na Cloud API. A qualidade, os limites e a elegibilidade continuam sendo da Meta.
- O fluxo de coexistência mantém o atendimento no celular. Espelhamento de mensagens enviadas manualmente no celular e importação do histórico dependem de webhooks adicionais da Meta e estão fora deste onboarding.
- Para desconectar, use o próprio app WhatsApp Business/WhatsApp Manager conforme a orientação da Meta; não adicione um botão de deregistro genérico no site.
- Antes de ativar automações, valide opt-in do cliente, modelo aprovado, webhook de entrada e estados de entrega.
- Preview não é um ambiente seguro para esse onboarding: hoje ele compartilha o projeto Supabase de produção. A conexão deve ocorrer somente em Production após revisão e publicação controladas.

## Pendências antes de produção

1. Confirmar no painel Meta que o app e as configurações de Embedded Signup estão no portfólio correto e elegíveis para os fluxos. A opção de número dedicado não libera o onboarding de empresas de terceiros pelo app compartilhado. Se for escolhido um provedor oficial para o piloto, será necessário integrar seu próprio fluxo de conexão, envio e webhook.
2. Configurar os Secrets acima no projeto Supabase autorizado, sem expô-los no chat ou no frontend.
3. As migrations `20261117001906_meta_clinic_integrations_and_reconciliation.sql` e `20261117001916_meta_whatsapp_embedded_signup.sql` já foram aplicadas no projeto remoto; mantenha os nomes alinhados ao histórico retornado pelo Supabase MCP.
4. Publicar a nova `whatsapp-onboarding` e então atualizar o frontend no ambiente autorizado. A versão antiga já publicada não aceita o fluxo dedicado.
5. Validar, em cada modo, titularidade, faturamento, envio de template aprovado, mensagem recebida e status de entrega pelo webhook. Em coexistência, confirmar também que o mesmo número continua enviando e recebendo pelo aplicativo no celular.

Referências da Meta para [Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/default-flow), [coexistência](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users/) e [registro de número](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/registration/).

