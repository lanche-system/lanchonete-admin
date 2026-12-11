<script setup>
import { computed, onMounted, ref } from 'vue'

import {
       Store,
       Clock3,
       CalendarOff,
       Save,
       RefreshCw,
       Plus,
       Trash2,
       CheckCircle2,
       AlertCircle,
       Info,
       Phone,
       MapPin,
       Image,
       CalendarClock
} from 'lucide-vue-next'

import Swal from 'sweetalert2'
import settingsService from '../services/settings.service'

const activeTab = ref('general')

const loading = ref(false)
const savingSettings = ref(false)
const savingHours = ref(false)
const savingUnavailable = ref(false)

const settingsExists = ref(false)

const settings = ref({
       storeName: '',
       phone: '',
       address: '',
       logo: '',
       acceptsOrders: false,
       allowScheduling: false,
       openingTime: '17:30',
       closingTime: '23:00',
       schedulingTime: '16:30'
})

const weekdays = [
       { value: 0, label: 'Domingo', short: 'DOM' },
       { value: 1, label: 'Segunda-feira', short: 'SEG' },
       { value: 2, label: 'Terça-feira', short: 'TER' },
       { value: 3, label: 'Quarta-feira', short: 'QUA' },
       { value: 4, label: 'Quinta-feira', short: 'QUI' },
       { value: 5, label: 'Sexta-feira', short: 'SEX' },
       { value: 6, label: 'Sábado', short: 'SÁB' }
]

function createDefaultHours() {
       return weekdays.map(day => ({
              dayOfWeek: day.value,
              opensAt: '17:30',
              closesAt: '23:00',
              isOpen: false
       }))
}

const businessHours = ref(createDefaultHours())

const unavailableSlots = ref([])

const unavailableForm = ref({
       startsAt: '',
       endsAt: '',
       reason: ''
})

const tabs = [
       { id: 'general', label: 'Dados gerais', icon: Store },
       { id: 'hours', label: 'Funcionamento', icon: Clock3 },
       { id: 'unavailable', label: 'Indisponibilidade', icon: CalendarOff }
]

const openDaysCount = computed(() =>
       businessHours.value.filter(day => day.isOpen).length
)

const acceptsOrdersLabel = computed(() =>
       settings.value.acceptsOrders ? 'Recebendo pedidos' : 'Pedidos pausados'
)

function extractData(response) {
       return response?.data?.data ?? response?.data ?? null
}

function getErrorMessage(error, fallback) {
       return error.response?.data?.message || fallback
}

function formatDate(value) {
       if (!value) return '—'

       return new Date(value).toLocaleString('pt-BR', {
              dateStyle: 'short',
              timeStyle: 'short'
       })
}

function toDateTimeLocal(value) {
       if (!value) return ''

       const date = new Date(value)

       const offset = date.getTimezoneOffset() * 60000

       return new Date(date.getTime() - offset)
              .toISOString()
              .slice(0, 16)
}

function formatSlotStatus(slot) {
       const now = new Date()
       const start = new Date(slot.startsAt)
       const end = new Date(slot.endsAt)

       if (end < now) return 'Encerrado'
       if (start <= now && end >= now) return 'Em andamento'

       return 'Agendado'
}

function getSlotStatusClass(slot) {
       const status = formatSlotStatus(slot)

       if (status === 'Em andamento') return 'slot-active'
       if (status === 'Encerrado') return 'slot-finished'

       return 'slot-scheduled'
}

async function loadSettings() {
       loading.value = true

       try {
              const [settingsResponse, unavailableResponse] = await Promise.all([
                     settingsService.getSettings(),
                     settingsService.getUnavailableTimeSlots()
              ])

              const data = extractData(settingsResponse)

              if (data?.settings) {
                     settingsExists.value = true

                     settings.value = {
                            storeName: data.settings.storeName || '',
                            phone: data.settings.phone || '',
                            address: data.settings.address || '',
                            logo: data.settings.logo || '',
                            acceptsOrders: data.settings.acceptsOrders ?? false,
                            allowScheduling: data.settings.allowScheduling ?? false,
                            openingTime: data.settings.openingTime || '17:30',
                            closingTime: data.settings.closingTime || '23:00',
                            schedulingTime: data.settings.schedulingTime || '16:30'
                     }
              } else {
                     settingsExists.value = false
              }

              if (Array.isArray(data?.businessHours) && data.businessHours.length) {
                     businessHours.value = createDefaultHours().map(defaultDay => {
                            const savedDay = data.businessHours.find(
                                   item => item.dayOfWeek === defaultDay.dayOfWeek
                            )

                            return savedDay
                                   ? {
                                          dayOfWeek: savedDay.dayOfWeek,
                                          opensAt: savedDay.opensAt,
                                          closesAt: savedDay.closesAt,
                                          isOpen: savedDay.isOpen
                                   }
                                   : defaultDay
                     })
              }

              unavailableSlots.value = extractData(unavailableResponse) || []
       } catch (error) {
              console.error('Erro ao carregar configurações:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar configurações',
                     text: getErrorMessage(
                            error,
                            'Não foi possível carregar os dados da loja.'
                     )
              })
       } finally {
              loading.value = false
       }
}

async function saveSettings() {
       if (!settings.value.storeName.trim()) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Nome da loja obrigatório',
                     text: 'Informe o nome da loja antes de salvar.'
              })
       }

       savingSettings.value = true

       try {
              const payload = {
                     storeName: settings.value.storeName.trim(),
                     phone: settings.value.phone.trim() || null,
                     address: settings.value.address.trim() || null,
                     logo: settings.value.logo.trim() || null,
                     acceptsOrders: settings.value.acceptsOrders,
                     allowScheduling: settings.value.allowScheduling,
                     openingTime: settings.value.openingTime || null,
                     closingTime: settings.value.closingTime || null,
                     schedulingTime: settings.value.schedulingTime || null
              }

              await settingsService.updateSettings(payload)

              settingsExists.value = true

              Swal.fire({
                     icon: 'success',
                     title: 'Configurações salvas!',
                     text: 'Os dados gerais da loja foram atualizados.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao salvar configurações:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível salvar',
                     text: getErrorMessage(
                            error,
                            'Verifique os dados e tente novamente.'
                     )
              })
       } finally {
              savingSettings.value = false
       }
}

async function saveBusinessHours() {
       const invalidDay = businessHours.value.find(day =>
              day.isOpen &&
              (!day.opensAt || !day.closesAt || day.closesAt <= day.opensAt)
       )

       if (invalidDay) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Horário inválido',
                     text: `Confira os horários de ${weekdays[invalidDay.dayOfWeek].label}. O fechamento deve ser posterior à abertura.`
              })
       }

       savingHours.value = true

       try {
              const hours = businessHours.value.map(day => ({
                     dayOfWeek: day.dayOfWeek,
                     opensAt: day.opensAt,
                     closesAt: day.closesAt,
                     isOpen: day.isOpen
              }))

              await settingsService.updateBusinessHours(hours)

              Swal.fire({
                     icon: 'success',
                     title: 'Funcionamento atualizado!',
                     text: 'Os horários semanais foram salvos.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao salvar funcionamento:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao salvar horários',
                     text: getErrorMessage(
                            error,
                            'Não foi possível atualizar o funcionamento.'
                     )
              })
       } finally {
              savingHours.value = false
       }
}

function copyFirstOpenDay() {
       const source = businessHours.value.find(day => day.isOpen)

       if (!source) {
              return Swal.fire({
                     icon: 'info',
                     title: 'Nenhum dia configurado',
                     text: 'Configure primeiro um dia de funcionamento.'
              })
       }

       businessHours.value = businessHours.value.map(day => ({
              ...day,
              opensAt: source.opensAt,
              closesAt: source.closesAt
       }))
}

async function createUnavailableSlot() {
       if (!unavailableForm.value.startsAt || !unavailableForm.value.endsAt) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Informe o período',
                     text: 'Preencha a data e o horário de início e término.'
              })
       }

       const startsAt = new Date(unavailableForm.value.startsAt)
       const endsAt = new Date(unavailableForm.value.endsAt)

       if (endsAt <= startsAt) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Período inválido',
                     text: 'O término deve ser posterior ao início.'
              })
       }

       savingUnavailable.value = true

       try {
              await settingsService.createUnavailableTimeSlot({
                     startsAt: startsAt.toISOString(),
                     endsAt: endsAt.toISOString(),
                     reason: unavailableForm.value.reason.trim() || null
              })

              unavailableForm.value = {
                     startsAt: '',
                     endsAt: '',
                     reason: ''
              }

              const response = await settingsService.getUnavailableTimeSlots()
              unavailableSlots.value = extractData(response) || []

              Swal.fire({
                     icon: 'success',
                     title: 'Indisponibilidade cadastrada!',
                     text: 'O período foi registrado.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao cadastrar indisponibilidade:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível cadastrar',
                     text: getErrorMessage(
                            error,
                            'Verifique o período e tente novamente.'
                     )
              })
       } finally {
              savingUnavailable.value = false
       }
}

async function deleteUnavailableSlot(slot) {
       const result = await Swal.fire({
              icon: 'warning',
              title: 'Remover indisponibilidade?',
              text: 'A loja poderá voltar a receber pedidos nesse período, conforme as demais configurações.',
              showCancelButton: true,
              confirmButtonText: 'Sim, remover',
              cancelButtonText: 'Cancelar',
              confirmButtonColor: '#dc2626'
       })

       if (!result.isConfirmed) return

       try {
              await settingsService.deleteUnavailableTimeSlot(slot.id)

              unavailableSlots.value = unavailableSlots.value.filter(
                     item => item.id !== slot.id
              )

              Swal.fire({
                     icon: 'success',
                     title: 'Período removido!',
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao remover indisponibilidade:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao remover',
                     text: getErrorMessage(
                            error,
                            'Não foi possível remover esse período.'
                     )
              })
       }
}

onMounted(loadSettings)
</script>

<template>
       <div class="settings-page">
              <header class="page-header">
                     <div>
                            <div class="page-eyebrow">SISTEMA</div>
                            <h1>Configurações</h1>
                            <p>Gerencie os dados, horários e disponibilidade da sua loja.</p>
                     </div>

                     <button class="refresh-button" :disabled="loading" title="Atualizar informações"
                            @click="loadSettings">
                            <RefreshCw :size="17" :class="{ spinning: loading }" />
                     </button>
              </header>

              <section class="settings-status">
                     <div class="status-icon" :class="{ paused: !settings.acceptsOrders }">
                            <Store :size="21" />
                     </div>

                     <div class="status-info">
                            <strong>{{ settings.storeName || 'Sua loja' }}</strong>
                            <span>{{ acceptsOrdersLabel }}</span>
                     </div>

                     <span class="status-badge" :class="settings.acceptsOrders ? 'status-enabled' : 'status-disabled'">
                            <span></span>
                            {{ settings.acceptsOrders ? 'Ativo' : 'Pausado' }}
                     </span>
              </section>

              <nav class="settings-tabs">
                     <button v-for="tab in tabs" :key="tab.id" :class="{ active: activeTab === tab.id }"
                            @click="activeTab = tab.id">
                            <component :is="tab.icon" :size="17" />
                            {{ tab.label }}
                     </button>
              </nav>

              <div v-if="loading" class="settings-loading">
                     <RefreshCw :size="25" class="spinning" />
                     <span>Carregando configurações...</span>
              </div>

              <template v-else>
                     <!-- DADOS GERAIS -->
                     <section v-if="activeTab === 'general'" class="settings-card">
                            <header class="section-header">
                                   <div class="section-icon blue">
                                          <Store :size="20" />
                                   </div>

                                   <div>
                                          <h2>Dados da loja</h2>
                                          <p>Informações principais exibidas no sistema e no atendimento.</p>
                                   </div>
                            </header>

                            <div v-if="!settingsExists" class="notice-box">
                                   <Info :size="19" />
                                   <div>
                                          <strong>Primeira configuração</strong>
                                          <p>
                                                 As configurações da loja ainda não foram cadastradas.
                                                 Preencha os dados abaixo e salve para habilitar a configuração
                                                 do recebimento de pedidos.
                                          </p>
                                   </div>
                            </div>

                            <form class="settings-form" @submit.prevent="saveSettings">
                                   <div class="form-grid">
                                          <label class="form-field full">
                                                 <span>Nome da loja <b>*</b></span>
                                                 <div class="input-wrapper">
                                                        <Store :size="17" />
                                                        <input v-model="settings.storeName" type="text" maxlength="120"
                                                               placeholder="Ex.: Lanchonete da Família" required />
                                                 </div>
                                          </label>

                                          <label class="form-field">
                                                 <span>Telefone</span>
                                                 <div class="input-wrapper">
                                                        <Phone :size="17" />
                                                        <input v-model="settings.phone" type="tel" maxlength="30"
                                                               placeholder="(85) 99999-9999" />
                                                 </div>
                                          </label>

                                          <label class="form-field">
                                                 <span>URL da logo</span>
                                                 <div class="input-wrapper">
                                                        <Image :size="17" />
                                                        <input v-model="settings.logo" type="url" maxlength="500"
                                                               placeholder="https://..." />
                                                 </div>
                                          </label>

                                          <label class="form-field full">
                                                 <span>Endereço</span>
                                                 <div class="input-wrapper">
                                                        <MapPin :size="17" />
                                                        <input v-model="settings.address" type="text" maxlength="300"
                                                               placeholder="Endereço completo da loja" />
                                                 </div>
                                          </label>
                                   </div>

                                   <div class="form-divider"></div>

                                   <div class="section-subtitle">
                                          <div>
                                                 <h3>Recebimento de pedidos</h3>
                                                 <p>Controle quando os clientes podem fazer pedidos online.</p>
                                          </div>
                                   </div>

                                   <div class="toggle-list">
                                          <label class="toggle-item">
                                                 <div class="toggle-description">
                                                        <div class="toggle-icon green">
                                                               <CheckCircle2 :size="18" />
                                                        </div>
                                                        <div>
                                                               <strong>Aceitar pedidos online</strong>
                                                               <span>
                                                                      Permite que os clientes enviem pedidos pelo
                                                                      cardápio.
                                                               </span>
                                                        </div>
                                                 </div>

                                                 <input v-model="settings.acceptsOrders" type="checkbox"
                                                        class="switch-input" />
                                                 <span class="switch"></span>
                                          </label>

                                          <label class="toggle-item">
                                                 <div class="toggle-description">
                                                        <div class="toggle-icon purple">
                                                               <CalendarClock :size="18" />
                                                        </div>
                                                        <div>
                                                               <strong>Aceitar pedidos agendados</strong>
                                                               <span>
                                                                      Permite que clientes façam encomendas
                                                                      antecipadamente.
                                                               </span>
                                                        </div>
                                                 </div>

                                                 <input v-model="settings.allowScheduling" type="checkbox"
                                                        class="switch-input" />
                                                 <span class="switch"></span>
                                          </label>
                                   </div>

                                   <div class="form-divider"></div>

                                   <div class="section-subtitle">
                                          <div>
                                                 <h3>Horários padrão</h3>
                                                 <p>
                                                        Utilizados como referência quando não houver horário semanal
                                                        cadastrado para um dia.
                                                 </p>
                                          </div>
                                   </div>

                                   <div class="form-grid">
                                          <label class="form-field">
                                                 <span>Horário de abertura</span>
                                                 <input v-model="settings.openingTime" type="time" />
                                          </label>

                                          <label class="form-field">
                                                 <span>Horário de fechamento</span>
                                                 <input v-model="settings.closingTime" type="time" />
                                          </label>

                                          <label class="form-field full">
                                                 <span>Início para aceitar encomendas</span>
                                                 <input v-model="settings.schedulingTime" type="time" />
                                                 <small>
                                                        Horário a partir do qual os pedidos agendados podem ser feitos.
                                                 </small>
                                          </label>
                                   </div>

                                   <div class="notice-box info">
                                          <Info :size="18" />
                                          <div>
                                                 <strong>Atenção aos horários</strong>
                                                 <p>
                                                        Os horários semanais configurados na aba Funcionamento
                                                        têm prioridade sobre os horários padrão desta seção.
                                                 </p>
                                          </div>
                                   </div>

                                   <footer class="settings-footer">
                                          <span>
                                                 <AlertCircle :size="15" />
                                                 Alterações só entram em vigor após salvar.
                                          </span>

                                          <button class="btn-primary" type="submit" :disabled="savingSettings">
                                                 <RefreshCw v-if="savingSettings" :size="17" class="spinning" />
                                                 <Save v-else :size="17" />
                                                 {{ savingSettings ? 'Salvando...' : 'Salvar configurações' }}
                                          </button>
                                   </footer>
                            </form>
                     </section>

                     <!-- FUNCIONAMENTO -->
                     <section v-else-if="activeTab === 'hours'" class="settings-card">
                            <header class="section-header">
                                   <div class="section-icon orange">
                                          <Clock3 :size="20" />
                                   </div>

                                   <div>
                                          <h2>Funcionamento semanal</h2>
                                          <p>Defina os dias e horários em que a loja recebe pedidos.</p>
                                   </div>
                            </header>

                            <div class="hours-summary">
                                   <div>
                                          <strong>{{ openDaysCount }} de 7 dias</strong>
                                          <span>com funcionamento habilitado</span>
                                   </div>

                                   <button class="btn-secondary compact" @click="copyFirstOpenDay">
                                          <RefreshCw :size="15" />
                                          Copiar primeiro horário
                                   </button>
                            </div>

                            <div class="hours-list">
                                   <article v-for="day in businessHours" :key="day.dayOfWeek" class="hour-row"
                                          :class="{ 'hour-row-closed': !day.isOpen }">
                                          <div class="hour-day">
                                                 <span class="day-indicator" :class="{ active: day.isOpen }"></span>
                                                 <strong>{{ weekdays[day.dayOfWeek].label }}</strong>
                                          </div>

                                          <label class="day-toggle">
                                                 <input v-model="day.isOpen" type="checkbox" />
                                                 <span class="switch"></span>
                                          </label>

                                          <div class="hour-fields">
                                                 <label>
                                                        <span>Abertura</span>
                                                        <input v-model="day.opensAt" type="time"
                                                               :disabled="!day.isOpen" />
                                                 </label>

                                                 <span class="hour-separator">até</span>

                                                 <label>
                                                        <span>Fechamento</span>
                                                        <input v-model="day.closesAt" type="time"
                                                               :disabled="!day.isOpen" />
                                                 </label>
                                          </div>

                                          <span class="day-status" :class="day.isOpen ? 'day-open' : 'day-closed'">
                                                 {{ day.isOpen ? 'Aberto' : 'Fechado' }}
                                          </span>
                                   </article>
                            </div>

                            <div class="notice-box info">
                                   <Info :size="18" />
                                   <div>
                                          <strong>Como funciona?</strong>
                                          <p>
                                                 Quando um dia estiver fechado, o sistema não permitirá pedidos
                                                 online naquele dia. Os horários cadastrados aqui são utilizados
                                                 pelo controle de disponibilidade da loja.
                                          </p>
                                   </div>
                            </div>

                            <footer class="settings-footer">
                                   <span>
                                          <Clock3 :size="15" />
                                          Configure os sete dias da semana.
                                   </span>

                                   <button class="btn-primary" @click="saveBusinessHours" :disabled="savingHours">
                                          <RefreshCw v-if="savingHours" :size="17" class="spinning" />
                                          <Save v-else :size="17" />
                                          {{ savingHours ? 'Salvando...' : 'Salvar funcionamento' }}
                                   </button>
                            </footer>
                     </section>

                     <!-- INDISPONIBILIDADE -->
                     <section v-else class="settings-card">
                            <header class="section-header">
                                   <div class="section-icon red">
                                          <CalendarOff :size="20" />
                                   </div>

                                   <div>
                                          <h2>Indisponibilidade</h2>
                                          <p>Bloqueie períodos específicos em que a loja não receberá pedidos.</p>
                                   </div>
                            </header>

                            <form class="unavailable-form" @submit.prevent="createUnavailableSlot">
                                   <div class="form-grid">
                                          <label class="form-field">
                                                 <span>Início do bloqueio <b>*</b></span>
                                                 <input v-model="unavailableForm.startsAt" type="datetime-local"
                                                        required />
                                          </label>

                                          <label class="form-field">
                                                 <span>Fim do bloqueio <b>*</b></span>
                                                 <input v-model="unavailableForm.endsAt" type="datetime-local"
                                                        :min="unavailableForm.startsAt || undefined" required />
                                          </label>

                                          <label class="form-field full">
                                                 <span>Motivo</span>
                                                 <input v-model="unavailableForm.reason" type="text" maxlength="300"
                                                        placeholder="Ex.: Manutenção, feriado, compromisso..." />
                                          </label>
                                   </div>

                                   <div class="unavailable-form-footer">
                                          <span>
                                                 <Info :size="15" />
                                                 O bloqueio será aplicado ao período informado.
                                          </span>

                                          <button class="btn-primary" type="submit" :disabled="savingUnavailable">
                                                 <RefreshCw v-if="savingUnavailable" :size="17" class="spinning" />
                                                 <Plus v-else :size="17" />
                                                 {{ savingUnavailable ? 'Cadastrando...' : 'Adicionar bloqueio' }}
                                          </button>
                                   </div>
                            </form>

                            <div class="form-divider"></div>

                            <div class="section-subtitle unavailable-heading">
                                   <div>
                                          <h3>Períodos cadastrados</h3>
                                          <p>Consulte e gerencie os bloqueios da loja.</p>
                                   </div>

                                   <span class="count-badge">{{ unavailableSlots.length }}</span>
                            </div>

                            <div v-if="!unavailableSlots.length" class="empty-state">
                                   <CalendarOff :size="35" />
                                   <strong>Nenhuma indisponibilidade cadastrada</strong>
                                   <span>Os períodos de bloqueio aparecerão aqui.</span>
                            </div>

                            <div v-else class="unavailable-list">
                                   <article v-for="slot in unavailableSlots" :key="slot.id" class="unavailable-item">
                                          <div class="unavailable-icon">
                                                 <CalendarOff :size="19" />
                                          </div>

                                          <div class="unavailable-info">
                                                 <strong>{{ slot.reason || 'Indisponibilidade programada' }}</strong>
                                                 <span>
                                                        {{ formatDate(slot.startsAt) }}
                                                        <b>até</b>
                                                        {{ formatDate(slot.endsAt) }}
                                                 </span>
                                          </div>

                                          <span class="slot-status" :class="getSlotStatusClass(slot)">
                                                 {{ formatSlotStatus(slot) }}
                                          </span>

                                          <button class="delete-button" title="Remover bloqueio"
                                                 @click="deleteUnavailableSlot(slot)">
                                                 <Trash2 :size="17" />
                                          </button>
                                   </article>
                            </div>
                     </section>
              </template>
       </div>
</template>

<style scoped>
.settings-page {
       display: flex;
       flex-direction: column;
       gap: 22px;
       color: var(--text-primary, #f1f5f9);
}

.page-header {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
}

.page-eyebrow {
       color: #60a5fa;
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.5px;
}

.page-header h1 {
       margin: 6px 0;
       font-size: 28px;
       font-weight: 750;
       letter-spacing: -.8px;
}

.page-header p {
       margin: 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 13px;
}

.refresh-button {
       display: flex;
       align-items: center;
       justify-content: center;
       width: 40px;
       height: 40px;
       color: var(--text-secondary, #94a3b8);
       background: var(--card-bg, #111c2c);
       border: 1px solid var(--border-color, #273449);
       border-radius: 10px;
       cursor: pointer;
}

.settings-status {
       display: flex;
       align-items: center;
       gap: 13px;
       padding: 16px 18px;
       background: var(--card-bg, #111c2c);
       border: 1px solid var(--border-color, #253247);
       border-radius: 13px;
}

.status-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       width: 42px;
       height: 42px;
       color: #4ade80;
       background: #16a34a20;
       border-radius: 11px;
}

.status-icon.paused {
       color: #fbbf24;
       background: #d9770620;
}

.status-info {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 4px;
}

.status-info strong {
       color: var(--text-primary, #f1f5f9);
       font-size: 13px;
}

.status-info span {
       color: var(--text-muted, #64748b);
       font-size: 11px;
}

.status-badge {
       display: inline-flex;
       align-items: center;
       gap: 7px;
       padding: 7px 10px;
       border-radius: 20px;
       font-size: 10px;
       font-weight: 700;
}

.status-badge>span {
       width: 6px;
       height: 6px;
       border-radius: 50%;
}

.status-enabled {
       color: #4ade80;
       background: #16a34a18;
}

.status-enabled>span {
       background: #4ade80;
}

.status-disabled {
       color: #fbbf24;
       background: #d9770618;
}

.status-disabled>span {
       background: #fbbf24;
}

.settings-tabs {
       display: flex;
       gap: 7px;
       padding: 6px;
       background: var(--card-bg, #111c2c);
       border: 1px solid var(--border-color, #253247);
       border-radius: 12px;
}

.settings-tabs button {
       display: flex;
       align-items: center;
       justify-content: center;
       gap: 8px;
       min-height: 40px;
       padding: 0 15px;
       color: var(--text-secondary, #94a3b8);
       background: transparent;
       border: 0;
       border-radius: 8px;
       font-size: 11px;
       font-weight: 650;
       cursor: pointer;
       transition: .2s;
}

.settings-tabs button:hover {
       color: var(--text-primary, #e2e8f0);
       background: #ffffff08;
}

.settings-tabs button.active {
       color: #60a5fa;
       background: #2563eb18;
}

.settings-card {
       display: flex;
       flex-direction: column;
       gap: 22px;
       padding: 24px;
       background: var(--card-bg, #111c2c);
       border: 1px solid var(--border-color, #253247);
       border-radius: 15px;
}

.section-header {
       display: flex;
       align-items: center;
       gap: 13px;
}

.section-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       width: 43px;
       height: 43px;
       border-radius: 12px;
}

.section-icon.blue {
       color: #60a5fa;
       background: #2563eb20;
}

.section-icon.orange {
       color: #fbbf24;
       background: #d9770620;
}

.section-icon.red {
       color: #f87171;
       background: #dc262620;
}

.section-header h2 {
       margin: 0 0 5px;
       color: var(--text-primary, #f1f5f9);
       font-size: 16px;
}

.section-header p {
       margin: 0;
       color: var(--text-muted, #64748b);
       font-size: 11px;
       line-height: 1.5;
}

.notice-box {
       display: flex;
       align-items: flex-start;
       gap: 11px;
       padding: 13px;
       color: #fbbf24;
       background: #d9770612;
       border: 1px solid #d9770630;
       border-radius: 10px;
}

.notice-box.info {
       color: #93c5fd;
       background: #2563eb12;
       border-color: #2563eb30;
}

.notice-box>svg {
       flex-shrink: 0;
       margin-top: 1px;
}

.notice-box strong {
       display: block;
       margin-bottom: 4px;
       font-size: 11px;
}

.notice-box p {
       margin: 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
       line-height: 1.6;
}

.settings-form {
       display: flex;
       flex-direction: column;
       gap: 21px;
}

.form-grid {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 17px;
}

.form-field {
       display: flex;
       flex-direction: column;
       gap: 8px;
       min-width: 0;
}

.form-field.full {
       grid-column: 1 / -1;
}

.form-field>span {
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
       font-weight: 650;
}

.form-field b {
       color: #f87171;
}

.form-field input,
.hour-fields input {
       width: 100%;
       min-width: 0;
       height: 41px;
       padding: 0 12px;
       color: var(--text-primary, #e2e8f0);
       background: var(--input-bg, #0b1422);
       border: 1px solid var(--border-color, #273449);
       border-radius: 9px;
       outline: none;
       font: inherit;
       font-size: 11px;
       color-scheme: dark;
}

.form-field input:focus,
.hour-fields input:focus {
       border-color: #3b82f6;
}

.form-field small {
       color: var(--text-muted, #64748b);
       font-size: 10px;
       line-height: 1.5;
}

.input-wrapper {
       display: flex;
       align-items: center;
       gap: 10px;
       height: 41px;
       padding: 0 12px;
       color: var(--text-muted, #64748b);
       background: var(--input-bg, #0b1422);
       border: 1px solid var(--border-color, #273449);
       border-radius: 9px;
}

.input-wrapper:focus-within {
       border-color: #3b82f6;
}

.input-wrapper input {
       flex: 1;
       width: 100%;
       min-width: 0;
       height: 100%;
       padding: 0;
       color: var(--text-primary, #e2e8f0);
       background: transparent;
       border: 0;
       outline: none;
       font-size: 11px;
}

.form-divider {
       height: 1px;
       background: var(--border-color, #253247);
}

.section-subtitle {
       display: flex;
       align-items: center;
       justify-content: space-between;
}

.section-subtitle h3 {
       margin: 0 0 5px;
       color: var(--text-primary, #e2e8f0);
       font-size: 13px;
}

.section-subtitle p {
       margin: 0;
       color: var(--text-muted, #64748b);
       font-size: 10px;
       line-height: 1.5;
}

.toggle-list {
       display: flex;
       flex-direction: column;
       gap: 10px;
}

.toggle-item {
       position: relative;
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       min-height: 76px;
       padding: 13px 15px;
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
       border-radius: 11px;
       cursor: pointer;
}

.toggle-description {
       display: flex;
       align-items: center;
       gap: 12px;
}

.toggle-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       width: 36px;
       height: 36px;
       border-radius: 9px;
}

.toggle-icon.green {
       color: #4ade80;
       background: #16a34a20;
}

.toggle-icon.purple {
       color: #c084fc;
       background: #9333ea20;
}

.toggle-description>div:last-child {
       display: flex;
       flex-direction: column;
       gap: 5px;
}

.toggle-description strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
}

.toggle-description span {
       color: var(--text-muted, #64748b);
       font-size: 10px;
       line-height: 1.4;
}

.switch-input {
       position: absolute;
       width: 1px;
       height: 1px;
       opacity: 0;
}

.switch {
       position: relative;
       flex-shrink: 0;
       width: 39px;
       height: 22px;
       background: #475569;
       border-radius: 20px;
       transition: .2s;
}

.switch::after {
       position: absolute;
       top: 3px;
       left: 3px;
       width: 16px;
       height: 16px;
       content: '';
       background: white;
       border-radius: 50%;
       transition: .2s;
}

.switch-input:checked+.switch,
.day-toggle input:checked+.switch {
       background: #2563eb;
}

.switch-input:checked+.switch::after,
.day-toggle input:checked+.switch::after {
       transform: translateX(17px);
}

.settings-footer {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       padding-top: 18px;
       border-top: 1px solid var(--border-color, #253247);
}

.settings-footer>span,
.unavailable-form-footer>span {
       display: flex;
       align-items: center;
       gap: 7px;
       color: var(--text-muted, #64748b);
       font-size: 10px;
       line-height: 1.5;
}

.btn-primary,
.btn-secondary {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 8px;
       min-height: 40px;
       padding: 0 15px;
       border-radius: 9px;
       font-size: 11px;
       font-weight: 700;
       cursor: pointer;
       transition: .2s;
}

.btn-primary {
       color: white;
       background: linear-gradient(135deg, #2563eb, #3b82f6);
       border: 1px solid #3b82f6;
       box-shadow: 0 5px 18px #2563eb25;
}

.btn-primary:hover {
       filter: brightness(1.1);
       transform: translateY(-1px);
}

.btn-secondary {
       color: var(--text-primary, #e2e8f0);
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
}

.btn-secondary.compact {
       min-height: 34px;
       padding: 0 11px;
       font-size: 10px;
}

button:disabled {
       opacity: .55;
       cursor: not-allowed;
       transform: none !important;
}

.hours-summary {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       padding: 14px;
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
       border-radius: 10px;
}

.hours-summary>div {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.hours-summary strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 13px;
}

.hours-summary span {
       color: var(--text-muted, #64748b);
       font-size: 10px;
}

.hours-list {
       display: flex;
       flex-direction: column;
       gap: 9px;
}

.hour-row {
       display: grid;
       grid-template-columns: minmax(130px, 1fr) 42px minmax(230px, 1.3fr) 75px;
       align-items: center;
       gap: 15px;
       min-height: 72px;
       padding: 12px 14px;
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
       border-radius: 10px;
       transition: .2s;
}

.hour-row-closed {
       opacity: .65;
}

.hour-day {
       display: flex;
       align-items: center;
       gap: 9px;
}

.hour-day strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
}

.day-indicator {
       width: 7px;
       height: 7px;
       background: #64748b;
       border-radius: 50%;
}

.day-indicator.active {
       background: #4ade80;
       box-shadow: 0 0 9px #4ade8060;
}

.day-toggle {
       display: flex;
       align-items: center;
       cursor: pointer;
}

.day-toggle input {
       position: absolute;
       width: 1px;
       height: 1px;
       opacity: 0;
}

.day-toggle .switch {
       width: 35px;
       height: 20px;
}

.day-toggle .switch::after {
       width: 14px;
       height: 14px;
}

.day-toggle input:checked+.switch::after {
       transform: translateX(15px);
}

.hour-fields {
       display: flex;
       align-items: flex-end;
       gap: 9px;
}

.hour-fields label {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 5px;
       min-width: 0;
}

.hour-fields label span {
       color: var(--text-muted, #64748b);
       font-size: 9px;
}

.hour-fields input {
       height: 35px;
       padding: 0 8px;
       font-size: 10px;
}

.hour-fields input:disabled {
       opacity: .5;
       cursor: not-allowed;
}

.hour-separator {
       padding-bottom: 10px;
       color: var(--text-muted, #64748b);
       font-size: 10px;
}

.day-status {
       justify-self: end;
       padding: 6px 9px;
       border-radius: 20px;
       font-size: 9px;
       font-weight: 700;
}

.day-open {
       color: #4ade80;
       background: #16a34a18;
}

.day-closed {
       color: #94a3b8;
       background: #64748b18;
}

.unavailable-form {
       display: flex;
       flex-direction: column;
       gap: 18px;
}

.unavailable-form-footer {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
}

.unavailable-heading {
       margin-top: -3px;
}

.count-badge {
       display: flex;
       align-items: center;
       justify-content: center;
       min-width: 27px;
       height: 27px;
       padding: 0 7px;
       color: #60a5fa;
       background: #2563eb20;
       border-radius: 8px;
       font-size: 10px;
       font-weight: 750;
}

.unavailable-list {
       display: flex;
       flex-direction: column;
       gap: 9px;
}

.unavailable-item {
       display: flex;
       align-items: center;
       gap: 13px;
       padding: 13px;
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
       border-radius: 10px;
}

.unavailable-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       width: 38px;
       height: 38px;
       color: #f87171;
       background: #dc262620;
       border-radius: 10px;
}

.unavailable-info {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 5px;
       min-width: 0;
}

.unavailable-info strong {
       overflow: hidden;
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
       text-overflow: ellipsis;
}

.unavailable-info span {
       color: var(--text-muted, #64748b);
       font-size: 10px;
       line-height: 1.5;
}

.unavailable-info b {
       padding: 0 3px;
       color: var(--text-secondary, #94a3b8);
       font-weight: 500;
}

.slot-status {
       flex-shrink: 0;
       padding: 6px 8px;
       border-radius: 20px;
       font-size: 9px;
       font-weight: 700;
}

.slot-active {
       color: #f87171;
       background: #dc262618;
}

.slot-scheduled {
       color: #60a5fa;
       background: #2563eb18;
}

.slot-finished {
       color: #94a3b8;
       background: #64748b18;
}

.delete-button {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       width: 32px;
       height: 32px;
       color: #f87171;
       background: #dc262615;
       border: 1px solid #dc262625;
       border-radius: 8px;
       cursor: pointer;
}

.delete-button:hover {
       color: white;
       background: #dc2626;
}

.empty-state,
.settings-loading {
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 10px;
       min-height: 190px;
       color: var(--text-muted, #64748b);
       text-align: center;
}

.empty-state strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 12px;
}

.empty-state span,
.settings-loading span {
       font-size: 10px;
}

.settings-loading {
       flex-direction: row;
       min-height: 250px;
}

.spinning {
       animation: spin 1s linear infinite;
}

@keyframes spin {
       to {
              transform: rotate(360deg);
       }
}

@media (max-width: 850px) {
       .hour-row {
              grid-template-columns: 1fr 40px;
       }

       .hour-fields {
              grid-column: 1 / 2;
       }

       .day-status {
              grid-column: 2;
              grid-row: 1;
       }
}

@media (max-width: 650px) {
       .settings-card {
              padding: 17px;
       }

       .settings-tabs {
              overflow-x: auto;
       }

       .settings-tabs button {
              flex: 1;
              min-width: max-content;
              padding: 0 10px;
              font-size: 10px;
       }

       .form-grid {
              grid-template-columns: 1fr;
       }

       .form-field.full {
              grid-column: auto;
       }

       .settings-footer,
       .unavailable-form-footer {
              align-items: stretch;
              flex-direction: column;
       }

       .settings-footer .btn-primary,
       .unavailable-form-footer .btn-primary {
              width: 100%;
       }

       .hour-row {
              grid-template-columns: 1fr auto;
              gap: 10px;
       }

       .hour-fields {
              grid-column: 1 / -1;
              grid-row: 2;
       }

       .day-status {
              grid-column: 2;
              grid-row: 1;
       }

       .hours-summary {
              align-items: flex-start;
              flex-direction: column;
       }

       .unavailable-item {
              flex-wrap: wrap;
       }

       .unavailable-info {
              flex-basis: calc(100% - 60px);
       }

       .slot-status {
              margin-left: 50px;
       }

       .delete-button {
              margin-left: auto;
       }
}

@media (max-width: 420px) {
       .page-header h1 {
              font-size: 24px;
       }

       .settings-status {
              padding: 12px;
       }

       .settings-card {
              padding: 14px;
       }

       .section-header p {
              max-width: 230px;
       }

       .settings-tabs button {
              gap: 5px;
       }

       .hour-fields {
              gap: 6px;
       }

       .unavailable-info span {
              font-size: 9px;
       }
}
</style>