import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ensurePhoneReady, readSignupMode } from './mode.ts'

const coexistenceEvent = 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING'
const connectedPhone = { platform_type: 'CLOUD_API', status: 'CONNECTED' }
const mobilePhone = { ...connectedPhone, is_on_biz_app: true }
const pendingPhone = { is_on_biz_app: false, status: 'PENDING' }

async function unexpectedRegistration() {
  assert.fail('Não deveria tentar registrar o número na Meta')
}

test('aceita apenas a conclusão correspondente ao modo e preserva o cliente antigo de coexistência', () => {
  assert.equal(readSignupMode('coexistence', coexistenceEvent), 'coexistence')
  assert.equal(readSignupMode(undefined, coexistenceEvent), 'coexistence')
  assert.equal(readSignupMode('cloud-api', 'FINISH'), 'cloud-api')
  assert.throws(() => readSignupMode('cloud-api', coexistenceEvent))
  assert.throws(() => readSignupMode('coexistence', 'FINISH'))
  assert.throws(() => readSignupMode('cloud-api', 'FINISH_ONLY_WABA'))
  assert.throws(() => readSignupMode(undefined, undefined))
})

test('coexistência exige confirmação da Meta e nunca chama registro', async () => {
  await ensurePhoneReady('coexistence', mobilePhone, undefined, unexpectedRegistration)
  await assert.rejects(ensurePhoneReady('coexistence', { ...mobilePhone, platform_type: 'NOT_APPLICABLE' }, undefined, unexpectedRegistration), /ainda não confirmou/i)
  await assert.rejects(ensurePhoneReady('coexistence', { ...mobilePhone, is_on_biz_app: false }, undefined, unexpectedRegistration), /ainda não confirmou/i)
})

test('cadastro dedicado bloqueia números no WhatsApp Business e estados sem essa informação', async () => {
  await assert.rejects(ensurePhoneReady('cloud-api', mobilePhone, '123456', unexpectedRegistration), /fora do app/i)
  await assert.rejects(ensurePhoneReady('cloud-api', connectedPhone, '123456', unexpectedRegistration), /fora do app/i)
})

test('cadastro dedicado evita registrar novamente após sucesso na Meta', async () => {
  await ensurePhoneReady('cloud-api', { ...connectedPhone, is_on_biz_app: false }, undefined, unexpectedRegistration)
})

test('cadastro dedicado exige seis dígitos, preserva o zero inicial e propaga falha de registro', async () => {
  await assert.rejects(ensurePhoneReady('cloud-api', pendingPhone, '12345', unexpectedRegistration), /6 dígitos/i)
  let registeredPin: string | undefined
  await ensurePhoneReady('cloud-api', pendingPhone, '012345', async (pin) => {
    registeredPin = pin
  })
  assert.equal(registeredPin, '012345')
  await assert.rejects(ensurePhoneReady('cloud-api', pendingPhone, '012345', async () => {
    throw new Error('A Meta recusou o registro')
  }), /recusou o registro/)
})
