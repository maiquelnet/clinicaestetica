import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Link2, MessageCircle, RefreshCw, Save, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../../components/PageHeader'
import { useClinic } from '../../../contexts/useClinic'
import { supabase } from '../../../lib/supabase'
import { appEnv } from '../../../lib/env'
import { connectGoogleCalendar, getGoogleCalendarStatus, requestGoogleCalendarSync } from '../../../lib/google-calendar'
import { getWhatsAppStatus, sendWhatsAppTest } from '../../../lib/whatsapp'
import { getWhatsAppReviewStatus, sendWhatsAppReviewTest } from '../../../lib/whatsapp-review'
import { completeWhatsAppSignup, getWhatsAppOnboardingStatus, getWhatsAppSignupConfigId, launchWhatsAppSignup, preloadWhatsAppSignup, type WhatsAppSignupMode } from '../../../lib/whatsapp-onboarding'
import { clean } from '../shared/utils'
export function SettingsPage() {
  const { activeClinic, activeClinicId } = useClinic()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const googleCalendarResult = searchParams.get('googleCalendar')
  const googleCalendarMessage = searchParams.get('googleCalendarMessage')
  const calendarStatus = useQuery({
    queryKey: ['google-calendar-status', activeClinicId],
    enabled: Boolean(activeClinicId),
    queryFn: () => getGoogleCalendarStatus(activeClinicId!),
  })
  const connectCalendar = useMutation({ mutationFn: () => connectGoogleCalendar(activeClinicId!) })
  const syncCalendar = useMutation({
    mutationFn: () => requestGoogleCalendarSync(activeClinicId!),
    onSuccess: () => calendarStatus.refetch(),
  })
  const whatsappStatus = useQuery({
    queryKey: ['whatsapp-status', activeClinicId],
    enabled: Boolean(activeClinicId) && appEnv.isProduction,
    queryFn: () => getWhatsAppStatus(activeClinicId!),
    refetchInterval: 60_000,
  })
  const [whatsappTestRecipient, setWhatsAppTestRecipient] = useState('')
  const testWhatsApp = useMutation({
    mutationFn: () => sendWhatsAppTest(activeClinicId!, whatsappTestRecipient),
  })
  const whatsappOnboardingStatus = useQuery({
    queryKey: ['whatsapp-onboarding-status', activeClinicId],
    enabled: Boolean(activeClinicId) && appEnv.isProduction,
    queryFn: () => getWhatsAppOnboardingStatus(activeClinicId!),
    refetchInterval: 60_000,
  })
  const [selectedSignupMode, setSelectedSignupMode] = useState<WhatsAppSignupMode>('coexistence')
  const [registrationPin, setRegistrationPin] = useState('')
  const onboarding = whatsappOnboardingStatus.data
  const connectedWhatsApp = onboarding?.integration?.active ? onboarding.integration : null
  const signupMode = connectedWhatsApp
    ? (connectedWhatsApp.coexistenceEnabled ? 'coexistence' : 'cloud-api')
    : selectedSignupMode
  const signupAvailable = Boolean(appEnv.metaAppId && getWhatsAppSignupConfigId(signupMode)) &&
    (signupMode === 'coexistence' || onboarding?.cloudApiOnboardingSupported === true)
  const connectWhatsApp = useMutation({
    mutationFn: async ({ clinicId, mode }: { clinicId: string; mode: WhatsAppSignupMode }) => {
      const pin = mode === 'cloud-api' ? registrationPin : undefined
      setRegistrationPin('')
      const signup = await launchWhatsAppSignup(mode)
      return completeWhatsAppSignup(clinicId, { ...signup, mode, ...(pin ? { pin } : {}) })
    },
    onSuccess: (_result, { clinicId }) => {
      void queryClient.invalidateQueries({ queryKey: ['whatsapp-onboarding-status', clinicId] })
      void queryClient.invalidateQueries({ queryKey: ['whatsapp-status', clinicId] })
    },
  })
  const currentWhatsAppAttempt = connectWhatsApp.variables?.clinicId === activeClinicId ? connectWhatsApp : null
  useEffect(() => {
    if (!appEnv.isProduction || !appEnv.metaAppId || (!appEnv.metaEmbeddedSignupConfigId && !appEnv.metaCloudApiSignupConfigId)) return
    void preloadWhatsAppSignup().catch(() => undefined)
  }, [])
  useEffect(() => setRegistrationPin(''), [activeClinicId])
  const reviewStatus = useQuery({
    queryKey: ['whatsapp-review-status', activeClinicId],
    enabled: Boolean(activeClinicId) && appEnv.isPreview,
    queryFn: () => getWhatsAppReviewStatus(activeClinicId!),
    refetchInterval: 300_000,
  })
  const reviewTestRecipient = '+55 51 98660-3385'
  const reviewTest = useMutation({
    mutationFn: () => sendWhatsAppReviewTest(activeClinicId!, reviewTestRecipient),
    onSuccess: () => reviewStatus.refetch(),
  })
  const [draft, setDraft] = useState(() => ({
    nome: activeClinic?.nome || '',
    nome_publico: activeClinic?.nome_publico || '',
    telefone: activeClinic?.telefone || '',
    email: activeClinic?.email || '',
    endereco: activeClinic?.endereco || '',
    complemento: activeClinic?.complemento || '',
    cep: activeClinic?.cep || '',
    cidade: activeClinic?.cidade || '',
    estado: activeClinic?.estado || '',
    fuso_horario: activeClinic?.fuso_horario || 'America/Sao_Paulo',
    link_google_avaliacao: activeClinic?.link_google_avaliacao || '',
    google_place_id: activeClinic?.google_place_id || '',
  }))
  useEffect(() => {
    setDraft({
      nome: activeClinic?.nome || '',
      nome_publico: activeClinic?.nome_publico || '',
      telefone: activeClinic?.telefone || '',
      email: activeClinic?.email || '',
      endereco: activeClinic?.endereco || '',
      complemento: activeClinic?.complemento || '',
      cep: activeClinic?.cep || '',
      cidade: activeClinic?.cidade || '',
      estado: activeClinic?.estado || '',
      fuso_horario: activeClinic?.fuso_horario || 'America/Sao_Paulo',
      link_google_avaliacao: activeClinic?.link_google_avaliacao || '',
      google_place_id: activeClinic?.google_place_id || '',
    })
  }, [activeClinic])
  const dismissGoogleCalendarResult = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('googleCalendar')
    next.delete('googleCalendarMessage')
    setSearchParams(next, { replace: true })
  }
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('clinicas').update({ ...draft, nome_publico: clean(draft.nome_publico), telefone: clean(draft.telefone), email: clean(draft.email), endereco: clean(draft.endereco), complemento: clean(draft.complemento), cep: clean(draft.cep), cidade: clean(draft.cidade), estado: clean(draft.estado), link_google_avaliacao: clean(draft.link_google_avaliacao), google_place_id: clean(draft.google_place_id), atualizado_em: new Date().toISOString() }).eq('id', activeClinicId)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clinic-context'] }),
  })
  return (
    <main className="content-page">
      <PageHeader eyebrow="Configuracoes" title="Parametros Gerais" description="Dados principais da clinica, endereco e links do Google." />
      <form className="panel form-panel" onSubmit={(event) => { event.preventDefault(); void save.mutateAsync() }}>
        <div className="form-grid"><label>Nome interno<input value={draft.nome} onChange={(event) => setDraft({ ...draft, nome: event.target.value })} /></label><label>Nome publico<input value={draft.nome_publico} onChange={(event) => setDraft({ ...draft, nome_publico: event.target.value })} /></label></div>
        <div className="form-grid"><label>Telefone<input value={draft.telefone} onChange={(event) => setDraft({ ...draft, telefone: event.target.value })} /></label><label>E-mail<input value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></label></div>
        <label>Endereco<input value={draft.endereco} onChange={(event) => setDraft({ ...draft, endereco: event.target.value })} /></label>
        <div className="form-grid"><label>Complemento<input value={draft.complemento} onChange={(event) => setDraft({ ...draft, complemento: event.target.value })} /></label><label>CEP<input value={draft.cep} onChange={(event) => setDraft({ ...draft, cep: event.target.value })} /></label></div>
        <div className="form-grid"><label>Cidade<input value={draft.cidade} onChange={(event) => setDraft({ ...draft, cidade: event.target.value })} /></label><label>Estado<input value={draft.estado} onChange={(event) => setDraft({ ...draft, estado: event.target.value })} /></label></div>
        <label>Fuso horario<input value={draft.fuso_horario} onChange={(event) => setDraft({ ...draft, fuso_horario: event.target.value })} /></label>
        <div className="form-grid"><label>Link Google avaliacao<input value={draft.link_google_avaliacao} onChange={(event) => setDraft({ ...draft, link_google_avaliacao: event.target.value })} /></label><label>Google Place ID<input value={draft.google_place_id} onChange={(event) => setDraft({ ...draft, google_place_id: event.target.value })} /></label></div>
        {save.error ? <div className="form-alert">{save.error.message}</div> : null}
        <button className="primary-button" type="submit"><Save size={16} /> Salvar parametros</button>
      </form>
      <section className="panel form-panel">
        <PageHeader eyebrow="Integracao" title="Google Agenda" description="Mantenha os agendamentos do sistema e do Google sincronizados nos dois sentidos." />
        {googleCalendarResult ? (
          <div className={googleCalendarResult === 'connected' ? 'form-success' : 'form-alert'} role="status">
            <span>{googleCalendarMessage || (googleCalendarResult === 'connected'
              ? 'Google Agenda conectado com sucesso.'
              : googleCalendarResult === 'cancelled'
                ? 'A autorizacao do Google foi cancelada.'
                : 'Nao foi possivel conectar o Google Agenda.')}</span>
            <button className="ghost-button" type="button" onClick={dismissGoogleCalendarResult}>Fechar</button>
          </div>
        ) : null}
        <p>{calendarStatus.isLoading ? 'Verificando conexao...' : calendarStatus.data?.connected ? `Conectado a agenda ${calendarStatus.data.calendarId || 'principal'}.` : 'Nenhuma agenda Google conectada.'}</p>
        {calendarStatus.data?.lastSyncAt ? <small>Ultima sincronizacao: {new Date(calendarStatus.data.lastSyncAt).toLocaleString('pt-BR')}</small> : null}
        <div className="form-actions">
          <button className="primary-button" type="button" disabled={!activeClinicId || connectCalendar.isPending} onClick={() => connectCalendar.mutate()}>
            <CalendarDays size={16} /> {calendarStatus.data?.connected ? 'Reconectar Google Agenda' : 'Conectar Google Agenda'}
          </button>
          {calendarStatus.data?.connected ? <button className="ghost-button" type="button" disabled={syncCalendar.isPending} onClick={() => syncCalendar.mutate()}><RefreshCw size={16} /> Sincronizar agora</button> : null}
        </div>
        {connectCalendar.error || syncCalendar.error || calendarStatus.error ? <div className="form-alert">{(connectCalendar.error || syncCalendar.error || calendarStatus.error)?.message}</div> : null}
      </section>
      {appEnv.isProduction ? <section className="panel form-panel">
        <PageHeader
          eyebrow="Integracao"
          title="WhatsApp Cloud API"
          description="Envie confirmacoes e lembretes automaticos por modelos aprovados pela Meta."
        />
        <p>
          {whatsappStatus.isLoading
            ? 'Verificando configuracao...'
            : whatsappStatus.data?.configured
              ? 'Secrets obrigatorios da Meta encontrados no servidor.'
              : 'Integracao Meta ainda nao configurada no servidor.'}
        </p>
        {whatsappStatus.data ? (
          <div className="record-meta">
            <span className={`badge ${whatsappStatus.data.configured ? 'success' : 'warning'}`}>
              {whatsappStatus.data.configured ? 'Configurado' : 'Pendente'}
            </span>
            <span>Provedor: {whatsappStatus.data.provider.name}</span>
            <span>API: {whatsappStatus.data.provider.apiConfigured ? 'configurada' : 'pendente'}</span>
            <span>Template: {whatsappStatus.data.template.configured ? `${whatsappStatus.data.template.name} (${whatsappStatus.data.template.language})` : 'pendente'}</span>
            <span>{whatsappStatus.data.automaticRules} automacao(oes) ativa(s)</span>
            <span>{whatsappStatus.data.pendingMessages} mensagem(ns) na fila</span>
            <span>{whatsappStatus.data.failedMessages} falha(s) para revisar</span>
            <span className={`badge ${whatsappStatus.data.scheduler.cronActive && whatsappStatus.data.scheduler.vaultConfigured ? 'success' : 'warning'}`}>
              {whatsappStatus.data.scheduler.cronActive && whatsappStatus.data.scheduler.vaultConfigured ? 'Agendador ativo' : 'Agendador pendente'}
            </span>
          </div>
        ) : null}
        {whatsappStatus.data?.scheduler.lastRunAt ? (
          <small>
            Ultima execucao do agendador: {new Date(whatsappStatus.data.scheduler.lastRunAt).toLocaleString('pt-BR')}
            {whatsappStatus.data.scheduler.lastRunStatus ? ` (${whatsappStatus.data.scheduler.lastRunStatus})` : ''}.
          </small>
        ) : null}
        {whatsappStatus.data?.missingSecrets.length ? (
          <div className="form-alert">
            Configure em Supabase &gt; Edge Functions &gt; Secrets: {whatsappStatus.data.missingSecrets.join(', ')}. Nunca informe esses valores no frontend.
          </div>
        ) : null}
        {whatsappStatus.data && (!whatsappStatus.data.scheduler.cronActive || !whatsappStatus.data.scheduler.vaultConfigured) ? (
          <div className="form-alert">
            O envio automatico ainda nao esta agendado. Configure whatsapp_function_url e whatsapp_cron_secret no Supabase Vault.
          </div>
        ) : null}
        <label>
          Numero verificado para teste
          <input
            type="tel"
            placeholder="+55 51 99999-9999"
            value={whatsappTestRecipient}
            onChange={(event) => setWhatsAppTestRecipient(event.target.value)}
          />
          <small>Use somente o telefone autorizado no painel da Meta para a homologacao, em formato internacional E.164. Nenhum cliente sera escolhido automaticamente.</small>
        </label>
        <div className="form-actions">
          <button
            className="primary-button"
            type="button"
            disabled={!appEnv.isProduction || !activeClinicId || !whatsappStatus.data?.sendReady || !whatsappTestRecipient.trim() || testWhatsApp.isPending}
            onClick={() => testWhatsApp.mutate()}
          >
            {testWhatsApp.isPending ? <RefreshCw size={16} /> : <Send size={16} />}
            {testWhatsApp.isPending ? 'Enviando...' : 'Enviar mensagem de teste'}
          </button>
          <button className="ghost-button" type="button" onClick={() => void whatsappStatus.refetch()}>
            <MessageCircle size={16} /> Atualizar status
          </button>
        </div>
        {testWhatsApp.isSuccess ? <div className="form-success">Mensagem de teste aceita pela Meta. WAMID: {testWhatsApp.data.providerMessageId || 'nao retornado'}.</div> : null}
        {testWhatsApp.error || whatsappStatus.error ? <div className="form-alert">{(testWhatsApp.error || whatsappStatus.error)?.message}</div> : null}
        {whatsappStatus.data?.recentFailures.length ? (
          <div className="record-list">
            {whatsappStatus.data.recentFailures.map((failure) => (
              <article className="record-card" key={failure.id}>
                <div>
                  <h3>{failure.type}</h3>
                  <div className="record-meta">
                    <span>{new Date(failure.scheduledAt).toLocaleString('pt-BR')}</span>
                    <span>{failure.attempts} tentativa(s)</span>
                  </div>
                  <p className="message-preview">{failure.error || 'Falha sem detalhe retornado.'}</p>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section> : null}
      {appEnv.isProduction ? <section className="panel form-panel">
        <PageHeader
          eyebrow="Integração"
          title="Conectar WhatsApp Business"
          description="Escolha como a clínica vai usar o WhatsApp. A conexão deve ser feita pelo proprietário ou administrador."
        />
        {whatsappOnboardingStatus.isLoading ? <p role="status">Verificando conexão do WhatsApp...</p> : null}
        {onboarding ? (
          <div className="record-meta">
            <span className={`badge ${connectedWhatsApp ? 'success' : 'warning'}`}>
              {connectedWhatsApp ? (connectedWhatsApp.coexistenceEnabled ? 'Conectado em coexistência' : 'Conectado com número dedicado') : 'Ainda não conectado'}
            </span>
            {connectedWhatsApp ? <>
              <span>Número: {connectedWhatsApp.displayPhoneNumber || connectedWhatsApp.phoneNumberId}</span>
              <span>WABA: {connectedWhatsApp.wabaId}</span>
              <span>App: {connectedWhatsApp.appId}</span>
              {connectedWhatsApp.accessTokenExpiresAt ? <span>Token válido até {new Date(connectedWhatsApp.accessTokenExpiresAt).toLocaleString('pt-BR')}</span> : null}
            </> : null}
          </div>
        ) : null}
        {!signupAvailable && onboarding ? (
          <div className="form-alert">O cadastro neste modo ainda não está disponível neste ambiente.</div>
        ) : null}
        {onboarding?.missingServerSecrets.length ? (
          <div className="form-alert">
            O backend ainda precisa dos Secrets: {onboarding.missingServerSecrets.join(', ')}. Os valores não devem ser colocados no site.
          </div>
        ) : null}
        <form className="form-panel" onSubmit={(event) => {
          event.preventDefault()
          if (!activeClinicId || !signupAvailable || !onboarding?.serverConfigured || connectWhatsApp.isPending) return
          connectWhatsApp.mutate({ clinicId: activeClinicId, mode: signupMode })
        }}>
          <label>
            Tipo de conexão
            <select
              value={signupMode}
              disabled={Boolean(connectedWhatsApp) || connectWhatsApp.isPending}
              aria-describedby="whatsapp-signup-mode-help"
              onChange={(event) => {
                setSelectedSignupMode(event.target.value === 'cloud-api' ? 'cloud-api' : 'coexistence')
                setRegistrationPin('')
                connectWhatsApp.reset()
              }}
            >
              <option value="coexistence">Manter número atual (coexistência)</option>
              <option value="cloud-api">Conectar número novo (dedicado)</option>
            </select>
          </label>
          <small id="whatsapp-signup-mode-help">
            {signupMode === 'coexistence'
              ? 'Use no sistema o mesmo número do app WhatsApp Business e continue atendendo pelo celular.'
              : 'Conecte um número exclusivo para o sistema. O número atual da clínica pode continuar no celular.'}
            {connectedWhatsApp ? ' Para trocar o número ou o modo, solicite suporte.' : ''}
          </small>
          {signupMode === 'cloud-api' && signupAvailable ? <label>
            PIN de verificação em duas etapas
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              pattern="[0-9]{6}"
              maxLength={6}
              required={!connectedWhatsApp}
              disabled={connectWhatsApp.isPending}
              value={registrationPin}
              aria-describedby="whatsapp-pin-help"
              onChange={(event) => setRegistrationPin(event.target.value)}
            />
            <small id="whatsapp-pin-help">Use o PIN de seis dígitos do número, se já existir, ou defina um para registrar o número novo.</small>
          </label> : null}
          <div className="form-actions">
            <button
              className="primary-button"
              type="submit"
              disabled={!activeClinicId || !signupAvailable || !onboarding?.serverConfigured || connectWhatsApp.isPending}
            >
              {connectWhatsApp.isPending ? <RefreshCw size={16} /> : <Link2 size={16} />}
              {connectWhatsApp.isPending ? 'Conectando...' : connectedWhatsApp ? 'Reconectar número' : 'Configurar na Meta'}
            </button>
            <button className="ghost-button" type="button" onClick={() => void whatsappOnboardingStatus.refetch()}>
              <MessageCircle size={16} /> Atualizar conexão
            </button>
          </div>
        </form>
        {currentWhatsAppAttempt?.isSuccess ? <div role="status" className="form-success">Número conectado. Antes de ativar automações, confirme um evento recebido no webhook e valide um modelo aprovado pela Meta.</div> : null}
        {currentWhatsAppAttempt?.error || whatsappOnboardingStatus.error ? <div role="alert" className="form-alert">{(currentWhatsAppAttempt?.error || whatsappOnboardingStatus.error)?.message}</div> : null}
      </section> : null}
      {appEnv.isPreview ? (
        <section className="panel form-panel">
          <PageHeader
            eyebrow="Homologacao Meta"
            title="Sandbox do App Review"
            description="O Preview usa credenciais dedicadas ao teste e confirma app, permissões, WABA, remetente, modelo, idioma e parâmetros com a Meta antes do envio."
          />
          <div className="form-alert">
            O Preview ainda usa o projeto Supabase compartilhado. O envio fica restrito ao remetente de teste verificado e ao destinatário +55 51 98660-3385; nunca use aqui o número real da clínica.
          </div>
          {reviewStatus.isLoading ? <p>Verificando as credenciais de homologação...</p> : null}
          {reviewStatus.data ? (
            <div className="record-meta">
              <span className={`badge ${reviewStatus.data.sendReady ? 'success' : 'warning'}`}>
                {reviewStatus.data.sendReady ? 'Vínculo verificado e pronto' : 'Verificação/configuração pendente'}
              </span>
              <span>App informado: {reviewStatus.data.integration.appId || 'pendente'}</span>
              <span>WABA de teste: {reviewStatus.data.integration.wabaId || 'pendente'}</span>
              <span>Remetente: {reviewStatus.data.integration.senderPhoneNumber || reviewStatus.data.integration.phoneNumberId || 'pendente'}</span>
              <span>Modelo: {reviewStatus.data.integration.templateName || 'pendente'} ({reviewStatus.data.integration.templateLanguage || 'idioma pendente'})</span>
              <span>Modelo na Meta: {reviewStatus.data.integration.templateVerified ? `aprovado; ${reviewStatus.data.integration.expectedBodyParameterCount} parâmetro(s)` : reviewStatus.data.integration.templateStatus || 'não confirmado'}</span>
            </div>
          ) : null}
          {reviewStatus.data?.missingSecrets.length ? (
            <div className="form-alert">
              Cadastre no Supabase: {reviewStatus.data.missingSecrets.join(', ')}. Nunca informe esses valores no frontend.
            </div>
          ) : null}
          {reviewStatus.data?.integration.verificationIssues.length ? (
            <div className="form-alert" role="status">
              A Meta ainda não confirmou a configuração: {reviewStatus.data.integration.verificationIssues.join(' ')}
            </div>
          ) : null}
          {reviewStatus.data?.manualCheckRequired ? (
            <div className="form-alert" role="alert">
              O último teste pode ter sido aceito sem confirmação completa. Não reenvie. Confira o WhatsApp e o registro {reviewStatus.data.lastTest?.id || ''} antes de liberar outra tentativa.
            </div>
          ) : null}
          <label>
            Destinatário autorizado para o App Review
            <input
              type="tel"
              value={reviewTestRecipient}
              readOnly
            />
            <small>Este número já recebeu o teste direto da Meta. O backend rejeita qualquer outro destinatário.</small>
          </label>
          <div className="form-actions">
            <button
              className="primary-button"
              type="button"
              disabled={!activeClinicId || !reviewStatus.data?.sendReady || reviewStatus.data.manualCheckRequired || reviewTest.isPending}
              onClick={() => reviewTest.mutate()}
            >
              {reviewTest.isPending ? <RefreshCw size={16} /> : <Send size={16} />}
              {reviewTest.isPending ? 'Enviando...' : 'Enviar teste da Meta'}
            </button>
            <button className="ghost-button" type="button" onClick={() => void reviewStatus.refetch()}>
              <MessageCircle size={16} /> Atualizar sandbox
            </button>
          </div>
          {reviewTest.isSuccess ? (
            <div className={reviewTest.data.outcome === 'accepted' && reviewTest.data.auditPersisted && reviewTest.data.messageId ? 'form-success' : 'form-alert'} role="status">
              {reviewTest.data.outcome === 'accepted' && reviewTest.data.auditPersisted && reviewTest.data.messageId
                ? `A Meta aceitou a mensagem e a auditoria foi gravada. WAMID: ${reviewTest.data.messageId}. Isso não confirma a entrega.`
                : `${reviewTest.data.detail} Resultado: ${reviewTest.data.outcome}; auditoria ${reviewTest.data.auditPersisted ? 'gravada' : 'não confirmada'}. Não tente novamente até reconciliar o teste.`}
            </div>
          ) : null}
          {reviewTest.error || reviewStatus.error ? <div className="form-alert">{(reviewTest.error || reviewStatus.error)?.message}</div> : null}
        </section>
      ) : null}
    </main>
  )
}
