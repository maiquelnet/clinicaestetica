type SignupMode = 'coexistence' | 'cloud-api'

type PhoneState = {
  is_on_biz_app?: boolean
  platform_type?: string
  status?: string
}

export function readSignupMode(mode: unknown, event: unknown): SignupMode {
  if ((mode === undefined || mode === 'coexistence') && event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') {
    return 'coexistence'
  }
  if (mode === 'cloud-api' && event === 'FINISH') return 'cloud-api'
  throw new Error('A Meta não concluiu o cadastro no modo escolhido. Abra novamente a opção correspondente ao número.')
}

export async function ensurePhoneReady(
  mode: SignupMode,
  phone: PhoneState,
  pin: unknown,
  register: (pin: string) => Promise<void>,
) {
  if (mode === 'coexistence') {
    if (phone.is_on_biz_app === true && phone.platform_type === 'CLOUD_API') return
    throw new Error('A Meta ainda não confirmou o uso deste número no app WhatsApp Business e na Cloud API.')
  }

  if (phone.is_on_biz_app !== false) {
    throw new Error('A Meta não confirmou que o número está fora do app WhatsApp Business. Para manter o número do celular, escolha coexistência.')
  }
  if (phone.platform_type === 'CLOUD_API' && phone.status === 'CONNECTED') return
  if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) {
    throw new Error('Informe um PIN de verificação em duas etapas com 6 dígitos.')
  }
  await register(pin)
}
