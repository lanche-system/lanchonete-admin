<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '../services/api'
import Swal from 'sweetalert2'
import {
       Wallet,
       ArrowDownToLine,
       ArrowUpFromLine,
       Receipt,
       RefreshCw,
       Clock,
       CalendarDays,
       Search,
       Plus,
       LockKeyhole,
       UnlockKeyhole,
       History,
       TrendingUp,
       TrendingDown,
       CircleDollarSign,
       X,
       Eye,
       LoaderCircle,
       FileText,
       UserRound,
       CheckCircle2,
       AlertCircle
} from 'lucide-vue-next'

const loading = ref(true)
const submitting = ref(false)

const currentSession = ref(null)
const sessions = ref([])
const pagination = ref({
       total: 0,
       page: 1,
       limit: 20,
       totalPages: 0
})

const filters = ref({
       status: '',
       startDate: '',
       endDate: ''
})

const showOpenModal = ref(false)
const showMovementModal = ref(false)
const showCloseModal = ref(false)
const showDetailsModal = ref(false)

const selectedSession = ref(null)

const openForm = ref({
       openingAmount: 0
})

const movementForm = ref({
       type: 'SUPPLY',
       amount: '',
       description: ''
})

const closeForm = ref({
       closingAmount: '',
       notes: ''
})

const movementTypes = {
       SALE: {
              label: 'Vendas',
              color: 'success'
       },
       SUPPLY: {
              label: 'Suprimento',
              color: 'info'
       },
       WITHDRAWAL: {
              label: 'Sangria',
              color: 'warning'
       },
       EXPENSE: {
              label: 'Despesa',
              color: 'danger'
       },
       REFUND: {
              label: 'Estorno',
              color: 'danger'
       },
       ADJUSTMENT: {
              label: 'Ajuste',
              color: 'purple'
       }
}

const statusLabels = {
       OPEN: 'Aberto',
       CLOSED: 'Fechado'
}

const formatCurrency = (value) => {
       return Number(value || 0).toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL'
       })
}

const formatDate = (date) => {
       if (!date) return '—'

       return new Date(date).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
       })
}

const formatDateOnly = (date) => {
       if (!date) return '—'

       return new Date(date).toLocaleDateString('pt-BR')
}

const getType = (type) => {
       return movementTypes[type] || {
              label: type || 'Outro',
              color: 'neutral'
       }
}

const currentSummary = computed(() => {
       return currentSession.value?.summary || {
              openingAmount: 0,
              sales: 0,
              supplies: 0,
              withdrawals: 0,
              expenses: 0,
              refunds: 0,
              adjustments: 0,
              expectedAmount: 0,
              movementCount: 0
       }
})

const currentMovements = computed(() => {
       return currentSession.value?.movements || []
})

const hasOpenCash = computed(() => {
       return currentSession.value?.status === 'OPEN'
})

const balanceDifference = computed(() => {
       const summary = selectedSession.value?.summary

       if (!summary) return 0

       return Number(summary.difference || 0)
})

function showError(error, fallback = 'Não foi possível realizar a operação.') {
       Swal.fire({
              icon: 'error',
              title: 'Ops!',
              text: error.response?.data?.message || fallback,
              confirmButtonText: 'Entendi'
       })
}

async function loadCurrentCash() {
       try {
              const { data } = await api.get('/cash/current')
              currentSession.value = data.data || null
       } catch (error) {
              showError(error, 'Erro ao consultar o caixa atual.')
       }
}

async function loadSessions() {
       try {
              const params = {
                     page: pagination.value.page,
                     limit: pagination.value.limit
              }

              if (filters.value.status) {
                     params.status = filters.value.status
              }

              if (filters.value.startDate) {
                     params.startDate = new Date(
                            `${filters.value.startDate}T00:00:00`
                     ).toISOString()
              }

              if (filters.value.endDate) {
                     params.endDate = new Date(
                            `${filters.value.endDate}T23:59:59.999`
                     ).toISOString()
              }

              const { data } = await api.get('/cash/sessions', { params })

              sessions.value = data.data || []
              pagination.value = data.pagination || pagination.value
       } catch (error) {
              showError(error, 'Erro ao carregar o histórico de caixas.')
       }
}

async function loadPage() {
       loading.value = true

       await Promise.all([
              loadCurrentCash(),
              loadSessions()
       ])

       loading.value = false
}

async function refreshData() {
       await loadPage()
}

async function openCash() {
       submitting.value = true

       try {
              await api.post('/cash/open', {
                     openingAmount: Number(openForm.value.openingAmount || 0)
              })

              showOpenModal.value = false
              openForm.value.openingAmount = 0

              await loadPage()

              Swal.fire({
                     icon: 'success',
                     title: 'Caixa aberto!',
                     text: 'O caixa está pronto para receber movimentações.',
                     timer: 2000,
                     showConfirmButton: false
              })
       } catch (error) {
              showError(error, 'Não foi possível abrir o caixa.')
       } finally {
              submitting.value = false
       }
}

async function createMovement() {
       const amount = Number(movementForm.value.amount)

       if (!movementForm.value.description.trim()) {
              return Swal.fire('Atenção', 'Informe a descrição da movimentação.', 'warning')
       }

       if (!Number.isFinite(amount) || amount === 0) {
              return Swal.fire('Atenção', 'Informe um valor válido.', 'warning')
       }

       submitting.value = true

       try {
              await api.post('/cash/movements', {
                     type: movementForm.value.type,
                     amount,
                     description: movementForm.value.description.trim()
              })

              showMovementModal.value = false

              movementForm.value = {
                     type: 'SUPPLY',
                     amount: '',
                     description: ''
              }

              await loadPage()

              Swal.fire({
                     icon: 'success',
                     title: 'Movimentação registrada!',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              showError(error, 'Não foi possível registrar a movimentação.')
       } finally {
              submitting.value = false
       }
}

async function closeCash() {
       const amount = Number(closeForm.value.closingAmount)

       if (!Number.isFinite(amount) || amount < 0) {
              return Swal.fire('Atenção', 'Informe o valor contado no caixa.', 'warning')
       }

       const confirmation = await Swal.fire({
              icon: 'warning',
              title: 'Fechar caixa?',
              text: 'Após o fechamento, esta sessão não poderá receber novas movimentações.',
              showCancelButton: true,
              confirmButtonText: 'Sim, fechar caixa',
              cancelButtonText: 'Cancelar',
              confirmButtonColor: '#dc5252'
       })

       if (!confirmation.isConfirmed) return

       submitting.value = true

       try {
              await api.patch(`/cash/sessions/${currentSession.value.id}/close`, {
                     closingAmount: amount,
                     notes: closeForm.value.notes.trim() || null
              })

              showCloseModal.value = false

              closeForm.value = {
                     closingAmount: '',
                     notes: ''
              }

              await loadPage()

              Swal.fire({
                     icon: 'success',
                     title: 'Caixa fechado!',
                     text: 'O fechamento foi registrado com sucesso.',
                     confirmButtonText: 'Continuar'
              })
       } catch (error) {
              showError(error, 'Não foi possível fechar o caixa.')
       } finally {
              submitting.value = false
       }
}

async function viewSession(session) {
       try {
              const { data } = await api.get(`/cash/sessions/${session.id}`)

              selectedSession.value = data.data
              showDetailsModal.value = true
       } catch (error) {
              showError(error, 'Não foi possível consultar esta sessão.')
       }
}

function openCloseModal() {
       closeForm.value = {
              closingAmount: String(currentSummary.value.expectedAmount ?? 0),
              notes: ''
       }

       showCloseModal.value = true
}

function applyFilters() {
       pagination.value.page = 1
       loadSessions()
}

function clearFilters() {
       filters.value = {
              status: '',
              startDate: '',
              endDate: ''
       }

       pagination.value.page = 1
       loadSessions()
}

function changePage(page) {
       if (page < 1 || page > pagination.value.totalPages) return

       pagination.value.page = page
       loadSessions()
}

onMounted(loadPage)
</script>

<template>
       <div class="cash-page">

              <!-- CABEÇALHO -->
              <header class="page-header">
                     <div>
                            <div class="eyebrow">
                                   <Wallet :size="15" />
                                   FINANCEIRO
                            </div>

                            <h1>Controle de Caixa</h1>

                            <p>
                                   Gerencie aberturas, movimentações e fechamentos do caixa.
                            </p>
                     </div>

                     <button class="refresh-button" @click="refreshData" :disabled="loading">
                            <RefreshCw :size="17" :class="{ spinning: loading }" />
                            Atualizar
                     </button>
              </header>

              <!-- CARREGAMENTO -->
              <div v-if="loading" class="loading-state">
                     <LoaderCircle :size="30" class="spinning" />
                     <span>Carregando informações do caixa...</span>
              </div>

              <template v-else>

                     <!-- STATUS DO CAIXA -->
                     <section class="cash-status-card">
                            <div class="cash-status-info">
                                   <div class="status-icon" :class="hasOpenCash ? 'is-open' : 'is-closed'">
                                          <UnlockKeyhole v-if="hasOpenCash" :size="25" />
                                          <LockKeyhole v-else :size="25" />
                                   </div>

                                   <div>
                                          <span class="status-caption">STATUS DO CAIXA</span>

                                          <h2>
                                                 {{ hasOpenCash ? 'Caixa aberto' : 'Caixa fechado' }}
                                          </h2>

                                          <p v-if="hasOpenCash">
                                                 Aberto por {{ currentSession.openedBy?.name || 'Usuário' }}
                                                 · {{ formatDate(currentSession.openedAt) }}
                                          </p>

                                          <p v-else>
                                                 Não existe nenhuma sessão de caixa aberta no momento.
                                          </p>
                                   </div>
                            </div>

                            <div class="cash-actions">
                                   <button v-if="!hasOpenCash" class="primary-button" @click="showOpenModal = true">
                                          <UnlockKeyhole :size="17" />
                                          Abrir caixa
                                   </button>

                                   <template v-else>
                                          <button class="secondary-button" @click="showMovementModal = true">
                                                 <Plus :size="17" />
                                                 Movimentação
                                          </button>

                                          <button class="danger-button" @click="openCloseModal">
                                                 <LockKeyhole :size="17" />
                                                 Fechar caixa
                                          </button>
                                   </template>
                            </div>
                     </section>

                     <!-- RESUMO -->
                     <section class="summary-grid">
                            <article class="summary-card highlight">
                                   <div class="summary-top">
                                          <span>Saldo esperado</span>
                                          <div class="summary-icon blue">
                                                 <Wallet :size="19" />
                                          </div>
                                   </div>

                                   <strong>
                                          {{ formatCurrency(currentSummary.expectedAmount) }}
                                   </strong>

                                   <small>
                                          {{ hasOpenCash ? 'Valor calculado atualmente' : 'Sem caixa aberto' }}
                                   </small>
                            </article>

                            <article class="summary-card">
                                   <div class="summary-top">
                                          <span>Vendas</span>
                                          <div class="summary-icon green">
                                                 <TrendingUp :size="19" />
                                          </div>
                                   </div>

                                   <strong>{{ formatCurrency(currentSummary.sales) }}</strong>
                                   <small>Entradas provenientes de vendas</small>
                            </article>

                            <article class="summary-card">
                                   <div class="summary-top">
                                          <span>Suprimentos</span>
                                          <div class="summary-icon cyan">
                                                 <ArrowDownToLine :size="19" />
                                          </div>
                                   </div>

                                   <strong>{{ formatCurrency(currentSummary.supplies) }}</strong>
                                   <small>Valores adicionados ao caixa</small>
                            </article>

                            <article class="summary-card">
                                   <div class="summary-top">
                                          <span>Saídas</span>
                                          <div class="summary-icon red">
                                                 <ArrowUpFromLine :size="19" />
                                          </div>
                                   </div>

                                   <strong>
                                          {{ formatCurrency(
                                                 currentSummary.withdrawals +
                                                 currentSummary.expenses +
                                          currentSummary.refunds
                                          ) }}
                                   </strong>

                                   <small>Sangrias, despesas e estornos</small>
                            </article>
                     </section>

                     <!-- DETALHAMENTO -->
                     <section class="content-card">
                            <div class="section-heading">
                                   <div>
                                          <h3>Resumo da sessão atual</h3>
                                          <p>Detalhamento financeiro do caixa em andamento.</p>
                                   </div>

                                   <span class="movement-count">
                                          <Receipt :size="15" />
                                          {{ currentSummary.movementCount }} movimentações
                                   </span>
                            </div>

                            <div class="breakdown-grid">
                                   <div class="breakdown-item">
                                          <span>Valor de abertura</span>
                                          <strong>{{ formatCurrency(currentSummary.openingAmount) }}</strong>
                                   </div>

                                   <div class="breakdown-item">
                                          <span>Vendas</span>
                                          <strong class="positive">+ {{ formatCurrency(currentSummary.sales) }}</strong>
                                   </div>

                                   <div class="breakdown-item">
                                          <span>Suprimentos</span>
                                          <strong class="positive">+ {{ formatCurrency(currentSummary.supplies)
                                                 }}</strong>
                                   </div>

                                   <div class="breakdown-item">
                                          <span>Sangrias</span>
                                          <strong class="negative">- {{ formatCurrency(currentSummary.withdrawals)
                                                 }}</strong>
                                   </div>

                                   <div class="breakdown-item">
                                          <span>Despesas</span>
                                          <strong class="negative">- {{ formatCurrency(currentSummary.expenses)
                                                 }}</strong>
                                   </div>

                                   <div class="breakdown-item">
                                          <span>Estornos</span>
                                          <strong class="negative">- {{ formatCurrency(currentSummary.refunds)
                                                 }}</strong>
                                   </div>

                                   <div class="breakdown-item">
                                          <span>Ajustes</span>
                                          <strong :class="currentSummary.adjustments >= 0 ? 'positive' : 'negative'">
                                                 {{ currentSummary.adjustments >= 0 ? '+' : '' }}
                                                 {{ formatCurrency(currentSummary.adjustments) }}
                                          </strong>
                                   </div>
                            </div>
                     </section>

                     <!-- HISTÓRICO -->
                     <section class="content-card history-card">
                            <div class="section-heading">
                                   <div>
                                          <h3>Histórico de caixas</h3>
                                          <p>Consulte todas as sessões abertas e encerradas.</p>
                                   </div>

                                   <div class="history-total">
                                          <History :size="17" />
                                          {{ pagination.total }} sessões
                                   </div>
                            </div>

                            <div class="filters">
                                   <div class="filter-field">
                                          <label>Status</label>

                                          <select v-model="filters.status">
                                                 <option value="">Todos os status</option>
                                                 <option value="OPEN">Aberto</option>
                                                 <option value="CLOSED">Fechado</option>
                                          </select>
                                   </div>

                                   <div class="filter-field">
                                          <label>Data inicial</label>
                                          <input type="date" v-model="filters.startDate" />
                                   </div>

                                   <div class="filter-field">
                                          <label>Data final</label>
                                          <input type="date" v-model="filters.endDate" />
                                   </div>

                                   <div class="filter-actions">
                                          <button class="primary-button filter-button" @click="applyFilters">
                                                 <Search :size="16" />
                                                 Filtrar
                                          </button>

                                          <button class="clear-button" @click="clearFilters">
                                                 Limpar
                                          </button>
                                   </div>
                            </div>

                            <div v-if="sessions.length" class="table-wrapper">
                                   <table>
                                          <thead>
                                                 <tr>
                                                        <th>Sessão</th>
                                                        <th>Abertura</th>
                                                        <th>Responsável</th>
                                                        <th>Valor inicial</th>
                                                        <th>Saldo esperado</th>
                                                        <th>Status</th>
                                                        <th></th>
                                                 </tr>
                                          </thead>

                                          <tbody>
                                                 <tr v-for="session in sessions" :key="session.id">
                                                        <td>
                                                               <span class="session-id">
                                                                      #{{ session.id.slice(0, 8).toUpperCase() }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <span class="date-cell">
                                                                      {{ formatDate(session.openedAt) }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <div class="user-cell">
                                                                      <div class="user-avatar">
                                                                             <UserRound :size="15" />
                                                                      </div>
                                                                      {{ session.openedBy?.name || '—' }}
                                                               </div>
                                                        </td>

                                                        <td>{{ formatCurrency(session.openingAmount) }}</td>

                                                        <td class="money-cell">
                                                               {{ formatCurrency(
                                                                      session.expectedAmount ?? session.summary?.expectedAmount
                                                               ?? 0
                                                               ) }}
                                                        </td>

                                                        <td>
                                                               <span class="status-badge"
                                                                      :class="session.status === 'OPEN' ? 'open' : 'closed'">
                                                                      <span></span>
                                                                      {{ statusLabels[session.status] || session.status
                                                                      }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <button class="icon-button" title="Ver detalhes"
                                                                      @click="viewSession(session)">
                                                                      <Eye :size="17" />
                                                               </button>
                                                        </td>
                                                 </tr>
                                          </tbody>
                                   </table>
                            </div>

                            <div v-else class="empty-state">
                                   <div class="empty-icon">
                                          <Wallet :size="27" />
                                   </div>

                                   <strong>Nenhuma sessão encontrada</strong>
                                   <p>Não há sessões correspondentes aos filtros selecionados.</p>
                            </div>

                            <!-- PAGINAÇÃO -->
                            <div v-if="pagination.totalPages > 1" class="pagination">
                                   <span>
                                          Página {{ pagination.page }} de {{ pagination.totalPages }}
                                   </span>

                                   <div>
                                          <button :disabled="pagination.page <= 1"
                                                 @click="changePage(pagination.page - 1)">
                                                 Anterior
                                          </button>

                                          <button :disabled="pagination.page >= pagination.totalPages"
                                                 @click="changePage(pagination.page + 1)">
                                                 Próxima
                                          </button>
                                   </div>
                            </div>
                     </section>

              </template>

              <!-- MODAL ABRIR CAIXA -->
              <div v-if="showOpenModal" class="modal-overlay" @click.self="showOpenModal = false">
                     <div class="modal">
                            <div class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">NOVA SESSÃO</span>
                                          <h3>Abrir caixa</h3>
                                          <p>Informe o valor disponível no início do expediente.</p>
                                   </div>

                                   <button class="close-modal" @click="showOpenModal = false">
                                          <X :size="19" />
                                   </button>
                            </div>

                            <form @submit.prevent="openCash">
                                   <div class="form-field">
                                          <label>Valor inicial (R$)</label>

                                          <input type="number" min="0" step="0.01" v-model="openForm.openingAmount"
                                                 required />

                                          <small>Informe zero caso não exista dinheiro inicial.</small>
                                   </div>

                                   <div class="modal-actions">
                                          <button type="button" class="cancel-button" @click="showOpenModal = false">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="primary-button" :disabled="submitting">
                                                 <LoaderCircle v-if="submitting" :size="16" class="spinning" />
                                                 <UnlockKeyhole v-else :size="16" />
                                                 Confirmar abertura
                                          </button>
                                   </div>
                            </form>
                     </div>
              </div>

              <!-- MODAL MOVIMENTAÇÃO -->
              <div v-if="showMovementModal" class="modal-overlay" @click.self="showMovementModal = false">
                     <div class="modal">
                            <div class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">CAIXA ATUAL</span>
                                          <h3>Nova movimentação</h3>
                                          <p>Registre uma entrada ou saída manual.</p>
                                   </div>

                                   <button class="close-modal" @click="showMovementModal = false">
                                          <X :size="19" />
                                   </button>
                            </div>

                            <form @submit.prevent="createMovement">
                                   <div class="form-field">
                                          <label>Tipo de movimentação</label>

                                          <select v-model="movementForm.type">
                                                 <option value="SUPPLY">Suprimento — Entrada</option>
                                                 <option value="WITHDRAWAL">Sangria — Saída</option>
                                                 <option value="EXPENSE">Despesa — Saída</option>
                                                 <option value="ADJUSTMENT">Ajuste de saldo</option>
                                          </select>
                                   </div>

                                   <div class="form-field">
                                          <label>Valor (R$)</label>

                                          <input type="number" step="0.01"
                                                 :min="movementForm.type === 'ADJUSTMENT' ? undefined : '0.01'"
                                                 v-model="movementForm.amount" required />

                                          <small v-if="movementForm.type === 'ADJUSTMENT'">
                                                 Ajustes aceitam valores positivos e negativos.
                                          </small>
                                   </div>

                                   <div class="form-field">
                                          <label>Descrição</label>

                                          <textarea v-model="movementForm.description" maxlength="255" rows="3"
                                                 placeholder="Ex.: Retirada para pagamento de fornecedor..."
                                                 required></textarea>
                                   </div>

                                   <div class="modal-actions">
                                          <button type="button" class="cancel-button"
                                                 @click="showMovementModal = false">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="primary-button" :disabled="submitting">
                                                 <LoaderCircle v-if="submitting" :size="16" class="spinning" />
                                                 <Plus v-else :size="16" />
                                                 Registrar movimentação
                                          </button>
                                   </div>
                            </form>
                     </div>
              </div>

              <!-- MODAL FECHAR CAIXA -->
              <div v-if="showCloseModal" class="modal-overlay" @click.self="showCloseModal = false">
                     <div class="modal">
                            <div class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">ENCERRAMENTO</span>
                                          <h3>Fechar caixa</h3>
                                          <p>Informe quanto foi contado fisicamente no caixa.</p>
                                   </div>

                                   <button class="close-modal" @click="showCloseModal = false">
                                          <X :size="19" />
                                   </button>
                            </div>

                            <div class="closing-summary">
                                   <div>
                                          <span>Saldo esperado pelo sistema</span>
                                          <strong>{{ formatCurrency(currentSummary.expectedAmount) }}</strong>
                                   </div>
                            </div>

                            <form @submit.prevent="closeCash">
                                   <div class="form-field">
                                          <label>Valor contado (R$)</label>

                                          <input type="number" min="0" step="0.01" v-model="closeForm.closingAmount"
                                                 required />
                                   </div>

                                   <div class="form-field">
                                          <label>Observações (opcional)</label>

                                          <textarea v-model="closeForm.notes" maxlength="500" rows="3"
                                                 placeholder="Observações sobre o fechamento..."></textarea>
                                   </div>

                                   <div class="modal-actions">
                                          <button type="button" class="cancel-button" @click="showCloseModal = false">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="danger-button" :disabled="submitting">
                                                 <LoaderCircle v-if="submitting" :size="16" class="spinning" />
                                                 <LockKeyhole v-else :size="16" />
                                                 Confirmar fechamento
                                          </button>
                                   </div>
                            </form>
                     </div>
              </div>

              <!-- MODAL DETALHES -->
              <div v-if="showDetailsModal && selectedSession" class="modal-overlay"
                     @click.self="showDetailsModal = false">
                     <div class="modal details-modal">
                            <div class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">HISTÓRICO DE CAIXA</span>
                                          <h3>Detalhes da sessão</h3>
                                          <p>#{{ selectedSession.id.slice(0, 8).toUpperCase() }}</p>
                                   </div>

                                   <button class="close-modal" @click="showDetailsModal = false">
                                          <X :size="19" />
                                   </button>
                            </div>

                            <div class="details-status">
                                   <span class="status-badge"
                                          :class="selectedSession.status === 'OPEN' ? 'open' : 'closed'">
                                          <span></span>
                                          {{ statusLabels[selectedSession.status] }}
                                   </span>
                            </div>

                            <div class="details-info-grid">
                                   <div>
                                          <span>Aberto em</span>
                                          <strong>{{ formatDate(selectedSession.openedAt) }}</strong>
                                   </div>

                                   <div>
                                          <span>Responsável pela abertura</span>
                                          <strong>{{ selectedSession.openedBy?.name || '—' }}</strong>
                                   </div>

                                   <div>
                                          <span>Fechado em</span>
                                          <strong>{{ formatDate(selectedSession.closedAt) }}</strong>
                                   </div>

                                   <div>
                                          <span>Responsável pelo fechamento</span>
                                          <strong>{{ selectedSession.closedBy?.name || '—' }}</strong>
                                   </div>
                            </div>

                            <h4 class="details-section-title">Resumo financeiro</h4>

                            <div class="details-financial">
                                   <div>
                                          <span>Valor inicial</span>
                                          <strong>{{ formatCurrency(selectedSession.summary?.openingAmount) }}</strong>
                                   </div>

                                   <div>
                                          <span>Vendas</span>
                                          <strong class="positive">+ {{ formatCurrency(selectedSession.summary?.sales)
                                                 }}</strong>
                                   </div>

                                   <div>
                                          <span>Suprimentos</span>
                                          <strong class="positive">+ {{
                                                 formatCurrency(selectedSession.summary?.supplies) }}</strong>
                                   </div>

                                   <div>
                                          <span>Sangrias</span>
                                          <strong class="negative">- {{
                                                 formatCurrency(selectedSession.summary?.withdrawals)
                                                 }}</strong>
                                   </div>

                                   <div>
                                          <span>Despesas</span>
                                          <strong class="negative">- {{
                                                 formatCurrency(selectedSession.summary?.expenses) }}</strong>
                                   </div>

                                   <div>
                                          <span>Estornos</span>
                                          <strong class="negative">- {{ formatCurrency(selectedSession.summary?.refunds)
                                                 }}</strong>
                                   </div>

                                   <div>
                                          <span>Ajustes</span>
                                          <strong>{{ formatCurrency(selectedSession.summary?.adjustments) }}</strong>
                                   </div>

                                   <div class="expected-row">
                                          <span>Saldo esperado</span>
                                          <strong>{{ formatCurrency(selectedSession.summary?.expectedAmount) }}</strong>
                                   </div>

                                   <template v-if="selectedSession.status === 'CLOSED'">
                                          <div>
                                                 <span>Valor contado</span>
                                                 <strong>{{ formatCurrency(selectedSession.summary?.closingAmount ??
                                                        selectedSession.closingAmount) }}</strong>
                                          </div>

                                          <div class="difference-row">
                                                 <span>Diferença</span>
                                                 <strong
                                                        :class="Number(selectedSession.summary?.difference ?? selectedSession.difference) >= 0 ? 'positive' : 'negative'">
                                                        {{ formatCurrency(selectedSession.summary?.difference ??
                                                        selectedSession.difference) }}
                                                 </strong>
                                          </div>
                                   </template>
                            </div>

                            <h4 class="details-section-title">
                                   Movimentações
                                   <span>{{ selectedSession.movements?.length || 0 }}</span>
                            </h4>

                            <div v-if="selectedSession.movements?.length" class="movement-list">
                                   <div v-for="movement in selectedSession.movements" :key="movement.id"
                                          class="movement-row">
                                          <div class="movement-icon" :class="getType(movement.type).color">
                                                 <ArrowDownToLine v-if="['SALE', 'SUPPLY'].includes(movement.type)"
                                                        :size="17" />
                                                 <ArrowUpFromLine
                                                        v-else-if="['WITHDRAWAL', 'EXPENSE', 'REFUND'].includes(movement.type)"
                                                        :size="17" />
                                                 <RefreshCw v-else :size="17" />
                                          </div>

                                          <div class="movement-info">
                                                 <strong>{{ movement.description || getType(movement.type).label
                                                        }}</strong>
                                                 <span>
                                                        {{ getType(movement.type).label }} ·
                                                        {{ movement.user?.name || 'Sistema' }} ·
                                                        {{ formatDate(movement.createdAt) }}
                                                 </span>
                                          </div>

                                          <strong :class="Number(movement.amount) >= 0 ? 'positive' : 'negative'">
                                                 {{ Number(movement.amount) > 0 ? '+' : '' }}
                                                 {{ formatCurrency(movement.amount) }}
                                          </strong>
                                   </div>
                            </div>

                            <div v-else class="empty-movements">
                                   Nenhuma movimentação registrada nesta sessão.
                            </div>

                            <div class="modal-actions">
                                   <button class="cancel-button" @click="showDetailsModal = false">
                                          Fechar detalhes
                                   </button>
                            </div>
                     </div>
              </div>

       </div>
</template>

<style scoped>
.cash-page {
       display: flex;
       flex-direction: column;
       gap: 24px;
       padding-bottom: 35px;
       color: var(--text-primary, #f1f5f9);
}

.page-header,
.cash-status-card,
.section-heading,
.summary-top,
.cash-actions,
.modal-header,
.modal-actions,
.pagination,
.filters,
.user-cell,
.movement-row {
       display: flex;
       align-items: center;
       justify-content: space-between;
}

.page-header {
       gap: 20px;
}

.eyebrow,
.modal-eyebrow {
       display: flex;
       align-items: center;
       gap: 8px;
       color: #60a5fa;
       font-size: 11px;
       font-weight: 800;
       letter-spacing: 1.4px;
       margin-bottom: 9px;
}

.page-header h1 {
       margin: 0;
       font-size: 27px;
       font-weight: 750;
       letter-spacing: -.7px;
}

.page-header p,
.section-heading p,
.modal-header p {
       color: var(--text-secondary, #94a3b8);
       font-size: 13px;
       margin: 7px 0 0;
}

button {
       font-family: inherit;
       cursor: pointer;
       transition: .2s ease;
}

button:disabled {
       opacity: .5;
       cursor: not-allowed;
}

.refresh-button,
.secondary-button,
.clear-button,
.cancel-button,
.pagination button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 9px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .17));
       border-radius: 10px;
       background: rgba(255, 255, 255, .035);
       color: var(--text-primary, #e2e8f0);
       padding: 11px 15px;
       font-size: 12px;
       font-weight: 650;
}

.refresh-button:hover,
.secondary-button:hover,
.clear-button:hover,
.cancel-button:hover {
       background: rgba(255, 255, 255, .08);
}

.cash-status-card,
.content-card,
.summary-card {
       border: 1px solid var(--border-color, rgba(148, 163, 184, .14));
       background: var(--card-bg, rgba(15, 23, 42, .58));
       border-radius: 16px;
       box-shadow: 0 8px 28px rgba(0, 0, 0, .10);
}

.cash-status-card {
       padding: 23px 25px;
       gap: 20px;
       flex-wrap: wrap;
}

.cash-status-info {
       display: flex;
       align-items: center;
       gap: 16px;
}

.status-icon,
.summary-icon,
.empty-icon,
.user-avatar,
.movement-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       border-radius: 12px;
}

.status-icon {
       width: 55px;
       height: 55px;
}

.status-icon.is-open {
       color: #4ade80;
       background: rgba(34, 197, 94, .12);
}

.status-icon.is-closed {
       color: #94a3b8;
       background: rgba(148, 163, 184, .10);
}

.status-caption {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.2px;
}

.cash-status-info h2 {
       font-size: 19px;
       margin: 5px 0;
}

.cash-status-info p {
       margin: 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
}

.cash-actions {
       gap: 9px;
       flex-wrap: wrap;
}

.primary-button,
.danger-button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 9px;
       border: 0;
       border-radius: 10px;
       padding: 11px 16px;
       font-size: 12px;
       font-weight: 750;
       color: white;
}

.primary-button {
       background: linear-gradient(135deg, #2563eb, #3b82f6);
       box-shadow: 0 4px 14px rgba(37, 99, 235, .19);
}

.primary-button:hover {
       filter: brightness(1.12);
       transform: translateY(-1px);
}

.danger-button {
       background: linear-gradient(135deg, #dc4545, #ef4444);
}

.danger-button:hover {
       filter: brightness(1.1);
}

.summary-grid {
       display: grid;
       grid-template-columns: repeat(4, minmax(0, 1fr));
       gap: 15px;
}

.summary-card {
       padding: 19px;
       min-width: 0;
}

.summary-card.highlight {
       border-color: rgba(59, 130, 246, .32);
       background: linear-gradient(145deg, rgba(37, 99, 235, .14), rgba(15, 23, 42, .65));
}

.summary-top {
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
       font-weight: 600;
       gap: 8px;
}

.summary-icon {
       width: 36px;
       height: 36px;
}

.summary-icon.blue {
       color: #60a5fa;
       background: rgba(59, 130, 246, .13);
}

.summary-icon.green {
       color: #4ade80;
       background: rgba(34, 197, 94, .13);
}

.summary-icon.cyan {
       color: #22d3ee;
       background: rgba(6, 182, 212, .13);
}

.summary-icon.red {
       color: #fb7185;
       background: rgba(244, 63, 94, .13);
}

.summary-card>strong {
       display: block;
       font-size: clamp(19px, 2vw, 25px);
       margin-top: 15px;
       letter-spacing: -.5px;
}

.summary-card>small {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       margin-top: 7px;
}

.content-card {
       padding: 22px;
       min-width: 0;
}

.section-heading {
       gap: 15px;
       margin-bottom: 22px;
}

.section-heading h3 {
       font-size: 16px;
       margin: 0;
       font-weight: 750;
}

.movement-count,
.history-total {
       display: flex;
       align-items: center;
       gap: 7px;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       white-space: nowrap;
}

.breakdown-grid {
       display: grid;
       grid-template-columns: repeat(4, minmax(0, 1fr));
       gap: 12px;
}

.breakdown-item {
       padding: 15px;
       background: rgba(255, 255, 255, .025);
       border: 1px solid var(--border-color, rgba(148, 163, 184, .10));
       border-radius: 11px;
}

.breakdown-item span,
.details-info-grid span,
.details-financial span {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       margin-bottom: 8px;
}

.breakdown-item strong {
       font-size: 14px;
}

.positive {
       color: #4ade80 !important;
}

.negative {
       color: #fb7185 !important;
}

.filters {
       justify-content: flex-start;
       gap: 12px;
       flex-wrap: wrap;
       margin-bottom: 20px;
       padding: 15px;
       background: rgba(255, 255, 255, .025);
       border: 1px solid var(--border-color, rgba(148, 163, 184, .10));
       border-radius: 12px;
}

.filter-field {
       display: flex;
       flex-direction: column;
       gap: 7px;
       min-width: 150px;
}

.filter-field label,
.form-field label {
       font-size: 11px;
       font-weight: 700;
       color: var(--text-secondary, #a5b4c5);
}

.filter-field input,
.filter-field select,
.form-field input,
.form-field select,
.form-field textarea {
       width: 100%;
       min-width: 0;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .2));
       border-radius: 9px;
       background: var(--input-bg, rgba(2, 6, 23, .45));
       color: var(--text-primary, #e2e8f0);
       padding: 11px 12px;
       outline: none;
       font-family: inherit;
       font-size: 12px;
}

.filter-field input:focus,
.filter-field select:focus,
.form-field input:focus,
.form-field select:focus,
.form-field textarea:focus {
       border-color: #3b82f6;
       box-shadow: 0 0 0 3px rgba(59, 130, 246, .1);
}

.filter-field select option,
.form-field select option {
       background: #111827;
       color: white;
}

.filter-actions {
       display: flex;
       align-items: flex-end;
       gap: 8px;
       align-self: flex-end;
}

.filter-button {
       padding: 11px 13px;
}

.clear-button {
       padding: 11px 13px;
}

.table-wrapper {
       width: 100%;
       overflow-x: auto;
}

table {
       width: 100%;
       border-collapse: collapse;
       white-space: nowrap;
       text-align: left;
}

thead th {
       padding: 13px 12px;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
       font-weight: 800;
       text-transform: uppercase;
       letter-spacing: .6px;
       border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, .15));
}

tbody td {
       padding: 15px 12px;
       border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, .09));
       font-size: 12px;
}

tbody tr:last-child td {
       border-bottom: 0;
}

tbody tr:hover {
       background: rgba(255, 255, 255, .025);
}

.session-id {
       color: #60a5fa;
       font-size: 11px;
       font-weight: 750;
}

.date-cell {
       color: var(--text-secondary, #94a3b8);
}

.user-cell {
       justify-content: flex-start;
       gap: 9px;
}

.user-avatar {
       width: 28px;
       height: 28px;
       background: rgba(59, 130, 246, .12);
       color: #60a5fa;
}

.money-cell {
       font-weight: 750;
}

.status-badge {
       display: inline-flex;
       align-items: center;
       gap: 7px;
       padding: 6px 10px;
       border-radius: 20px;
       font-size: 10px;
       font-weight: 750;
}

.status-badge>span {
       width: 6px;
       height: 6px;
       border-radius: 50%;
}

.status-badge.open {
       color: #4ade80;
       background: rgba(34, 197, 94, .10);
}

.status-badge.open>span {
       background: #4ade80;
}

.status-badge.closed {
       color: #94a3b8;
       background: rgba(148, 163, 184, .10);
}

.status-badge.closed>span {
       background: #94a3b8;
}

.icon-button,
.close-modal {
       display: flex;
       align-items: center;
       justify-content: center;
       width: 34px;
       height: 34px;
       border-radius: 9px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
       background: rgba(255, 255, 255, .04);
       color: var(--text-secondary, #cbd5e1);
}

.icon-button:hover,
.close-modal:hover {
       color: #60a5fa;
       border-color: #3b82f6;
}

.empty-state,
.loading-state {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-direction: column;
       padding: 45px 15px;
       color: var(--text-secondary, #94a3b8);
       text-align: center;
       gap: 9px;
}

.empty-icon {
       width: 58px;
       height: 58px;
       background: rgba(59, 130, 246, .1);
       color: #60a5fa;
       margin-bottom: 5px;
}

.empty-state strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 13px;
}

.empty-state p {
       font-size: 11px;
       margin: 0;
}

.pagination {
       margin-top: 20px;
       padding-top: 17px;
       border-top: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.pagination>div {
       display: flex;
       gap: 8px;
}

.pagination button {
       padding: 8px 12px;
       font-size: 11px;
}

.modal-overlay {
       position: fixed;
       inset: 0;
       z-index: 1000;
       display: flex;
       align-items: center;
       justify-content: center;
       padding: 20px;
       background: rgba(2, 6, 23, .78);
       backdrop-filter: blur(8px);
       overflow-y: auto;
}

.modal {
       width: 100%;
       max-width: 490px;
       max-height: calc(100vh - 40px);
       overflow-y: auto;
       padding: 25px;
       border: 1px solid rgba(148, 163, 184, .2);
       border-radius: 17px;
       background: var(--card-bg, #111827);
       box-shadow: 0 25px 80px rgba(0, 0, 0, .4);
}

.modal-header {
       align-items: flex-start;
       gap: 15px;
       margin-bottom: 24px;
}

.modal-header h3 {
       margin: 0;
       font-size: 19px;
}

.modal-header p {
       line-height: 1.5;
}

.modal-eyebrow {
       font-size: 9px;
}

.close-modal {
       flex-shrink: 0;
}

.form-field {
       display: flex;
       flex-direction: column;
       gap: 8px;
       margin-bottom: 18px;
}

.form-field small {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.form-field textarea {
       resize: vertical;
}

.modal-actions {
       justify-content: flex-end;
       gap: 9px;
       margin-top: 25px;
       flex-wrap: wrap;
}

.cancel-button {
       padding: 11px 15px;
}

.closing-summary {
       padding: 16px;
       margin-bottom: 21px;
       border: 1px solid rgba(59, 130, 246, .22);
       border-radius: 11px;
       background: rgba(59, 130, 246, .07);
}

.closing-summary span {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       margin-bottom: 7px;
}

.closing-summary strong {
       font-size: 21px;
}

.details-modal {
       max-width: 700px;
}

.details-status {
       margin: -8px 0 20px;
}

.details-info-grid {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 15px;
       padding: 17px;
       background: rgba(255, 255, 255, .025);
       border: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       border-radius: 11px;
}

.details-info-grid strong {
       display: block;
       font-size: 12px;
       font-weight: 650;
}

.details-section-title {
       display: flex;
       align-items: center;
       gap: 9px;
       margin: 23px 0 13px;
       font-size: 13px;
}

.details-section-title span {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       min-width: 22px;
       height: 22px;
       border-radius: 50%;
       background: rgba(59, 130, 246, .13);
       color: #60a5fa;
       font-size: 10px;
}

.details-financial {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 0 20px;
}

.details-financial>div {
       padding: 12px 0;
       border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, .10));
}

.details-financial strong {
       font-size: 12px;
}

.details-financial .expected-row,
.details-financial .difference-row {
       display: flex;
       align-items: center;
       justify-content: space-between;
       grid-column: 1 / -1;
}

.details-financial .expected-row strong {
       font-size: 16px;
       color: #60a5fa;
}

.movement-list {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.movement-row {
       justify-content: flex-start;
       gap: 12px;
       padding: 12px 0;
       border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, .08));
}

.movement-icon {
       width: 36px;
       height: 36px;
}

.movement-icon.success,
.movement-icon.green {
       color: #4ade80;
       background: rgba(34, 197, 94, .1);
}

.movement-icon.info,
.movement-icon.cyan {
       color: #22d3ee;
       background: rgba(6, 182, 212, .1);
}

.movement-icon.warning {
       color: #fbbf24;
       background: rgba(245, 158, 11, .1);
}

.movement-icon.danger {
       color: #fb7185;
       background: rgba(244, 63, 94, .1);
}

.movement-icon.purple {
       color: #c084fc;
       background: rgba(168, 85, 247, .1);
}

.movement-info {
       display: flex;
       flex-direction: column;
       gap: 5px;
       flex: 1;
       min-width: 0;
}

.movement-info strong {
       font-size: 12px;
}

.movement-info span {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.movement-row>strong {
       white-space: nowrap;
       font-size: 12px;
}

.empty-movements {
       padding: 25px 10px;
       text-align: center;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       border: 1px dashed var(--border-color, rgba(148, 163, 184, .2));
       border-radius: 10px;
}

.spinning {
       animation: spin 1s linear infinite;
}

@keyframes spin {
       to {
              transform: rotate(360deg);
       }
}

@media (max-width: 1100px) {
       .summary-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }

       .breakdown-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }
}

@media (max-width: 650px) {
       .cash-page {
              gap: 16px;
       }

       .page-header {
              align-items: flex-start;
       }

       .page-header h1 {
              font-size: 22px;
       }

       .refresh-button {
              padding: 9px;
              font-size: 0;
       }

       .cash-status-card {
              padding: 17px;
       }

       .cash-actions {
              width: 100%;
       }

       .cash-actions button {
              flex: 1;
       }

       .summary-grid {
              gap: 10px;
       }

       .summary-card {
              padding: 14px;
       }

       .summary-card>strong {
              font-size: 19px;
       }

       .content-card {
              padding: 16px;
       }

       .section-heading {
              align-items: flex-start;
              flex-direction: column;
       }

       .filters {
              align-items: stretch;
       }

       .filter-field {
              flex: 1;
              min-width: 100%;
       }

       .filter-actions {
              width: 100%;
       }

       .filter-actions button {
              flex: 1;
       }

       .breakdown-grid {
              gap: 8px;
       }

       .breakdown-item {
              padding: 12px;
       }

       .details-info-grid,
       .details-financial {
              grid-template-columns: 1fr;
       }

       .details-financial .expected-row,
       .details-financial .difference-row {
              grid-column: auto;
       }

       .modal {
              padding: 19px;
       }

       .movement-row {
              flex-wrap: wrap;
       }
}
</style>
