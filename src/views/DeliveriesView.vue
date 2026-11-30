<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '../services/api'
import Swal from 'sweetalert2'
import {
       Truck,
       Search,
       RefreshCw,
       MapPin,
       UserRound,
       Phone,
       Clock3,
       Package,
       CheckCircle2,
       XCircle,
       Bike,
       ClipboardList,
       ChevronLeft,
       ChevronRight,
       Eye,
       UserPlus,
       UserMinus,
       Route,
       CalendarDays,
       CircleDollarSign
} from 'lucide-vue-next'

const deliveries = ref([])
const deliveryPeople = ref([])
const loading = ref(false)
const search = ref('')
const statusFilter = ref('')
const page = ref(1)
const limit = ref(20)
const pagination = ref({
       page: 1,
       limit: 20,
       total: 0,
       totalPages: 1
})

const selectedDelivery = ref(null)
const showDetails = ref(false)
const assigningDelivery = ref(null)
const selectedPerson = ref('')
const saving = ref(false)

const statusOptions = [
       { value: 'PENDING', label: 'Pendente' },
       { value: 'ASSIGNED', label: 'Entregador atribuído' },
       { value: 'PICKED_UP', label: 'Pedido retirado' },
       { value: 'IN_TRANSIT', label: 'Em rota' },
       { value: 'DELIVERED', label: 'Entregue' },
       { value: 'CANCELLED', label: 'Cancelada' }
]

const statusLabels = {
       PENDING: 'Pendente',
       ASSIGNED: 'Atribuída',
       PICKED_UP: 'Retirada',
       IN_TRANSIT: 'Em rota',
       DELIVERED: 'Entregue',
       CANCELLED: 'Cancelada'
}

const statusClasses = {
       PENDING: 'status-pending',
       ASSIGNED: 'status-assigned',
       PICKED_UP: 'status-picked',
       IN_TRANSIT: 'status-transit',
       DELIVERED: 'status-delivered',
       CANCELLED: 'status-cancelled'
}

const allowedTransitions = {
       PENDING: ['CANCELLED'],
       ASSIGNED: ['PICKED_UP', 'CANCELLED'],
       PICKED_UP: ['IN_TRANSIT', 'DELIVERED', 'CANCELLED'],
       IN_TRANSIT: ['DELIVERED', 'CANCELLED'],
       DELIVERED: [],
       CANCELLED: []
}

const stats = computed(() => {
       const items = deliveries.value

       return {
              total: pagination.value.total,
              pending: items.filter(item => item.status === 'PENDING').length,
              assigned: items.filter(item => item.status === 'ASSIGNED').length,
              transit: items.filter(item =>
                     ['PICKED_UP', 'IN_TRANSIT'].includes(item.status)
              ).length,
              delivered: items.filter(item => item.status === 'DELIVERED').length
       }
})

const filteredDeliveryPeople = computed(() =>
       deliveryPeople.value.filter(user =>
              user.isActive &&
              user.roles?.some(role => role.name === 'DELIVERY')
       )
)

function formatCurrency(value) {
       const number = Number(value ?? 0)

       return number.toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL'
       })
}

function formatDate(value) {
       if (!value) return '—'

       return new Date(value).toLocaleDateString('pt-BR')
}

function formatDateTime(value) {
       if (!value) return '—'

       return new Date(value).toLocaleString('pt-BR', {
              dateStyle: 'short',
              timeStyle: 'short'
       })
}

function getStatusLabel(status) {
       return statusLabels[status] || status || '—'
}

function getCustomer(delivery) {
       return delivery?.order?.customer || {}
}

function getOrderNumber(delivery) {
       return delivery?.order?.orderNumber ?? '—'
}

function getAddress(delivery) {
       const order = delivery?.order || {}

       const address =
              delivery?.address ||
              delivery?.deliveryAddress ||
              order?.deliveryAddress ||
              order?.address

       if (typeof address === 'string') {
              return address
       }

       if (address && typeof address === 'object') {
              const parts = [
                     address.street || address.address || address.logradouro,
                     address.number,
                     address.complement,
                     address.neighborhood || address.district || address.bairro,
                     address.city
              ].filter(Boolean)

              if (parts.length) return parts.join(', ')
       }

       const parts = [
              delivery?.street,
              delivery?.number,
              delivery?.complement,
              delivery?.neighborhood,
              delivery?.city
       ].filter(Boolean)

       return parts.length ? parts.join(', ') : 'Endereço não informado'
}

function getZoneName(delivery) {
       return delivery?.zone?.name ||
              delivery?.zone?.title ||
              delivery?.neighborhood ||
              '—'
}

function getDeliveryFee(delivery) {
       return delivery?.fee ??
              delivery?.deliveryFee ??
              delivery?.zone?.fee ??
              delivery?.zone?.deliveryFee ??
              0
}

function getAvailableTransitions(delivery) {
       return allowedTransitions[delivery?.status] || []
}

function getTransitionLabel(status) {
       const labels = {
              PICKED_UP: 'Marcar como retirado',
              IN_TRANSIT: 'Marcar em rota',
              DELIVERED: 'Finalizar entrega',
              CANCELLED: 'Cancelar entrega'
       }

       return labels[status] || getStatusLabel(status)
}

function getTransitionIcon(status) {
       const icons = {
              PICKED_UP: Package,
              IN_TRANSIT: Truck,
              DELIVERED: CheckCircle2,
              CANCELLED: XCircle
       }

       return icons[status] || Truck
}

function getPaymentSummary(delivery) {
       const payments = delivery?.order?.payments || []

       if (!payments.length) return 'Não informado'

       return payments.map(payment => {
              const method = payment.method || payment.type || 'Pagamento'
              const status = payment.status || ''

              return `${method}${status ? ` (${status})` : ''}`
       }).join(', ')
}

async function loadDeliveries() {
       loading.value = true

       try {
              const params = {
                     page: page.value,
                     limit: limit.value
              }

              if (statusFilter.value) {
                     params.status = statusFilter.value
              }

              if (search.value.trim()) {
                     params.search = search.value.trim()
              }

              const { data } = await api.get('/deliveries', { params })

              deliveries.value = data.data || []
              pagination.value = data.pagination || {
                     page: page.value,
                     limit: limit.value,
                     total: deliveries.value.length,
                     totalPages: 1
              }
       } catch (error) {
              console.error('Erro ao carregar entregas:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar entregas',
                     text: error.response?.data?.message || 'Não foi possível buscar as entregas.'
              })
       } finally {
              loading.value = false
       }
}

async function loadDeliveryPeople() {
       try {
              const { data } = await api.get('/users')

              deliveryPeople.value = (data.data || []).filter(user =>
                     user.isActive &&
                     user.roles?.some(role => role.name === 'DELIVERY')
              )
       } catch (error) {
              console.error('Erro ao carregar entregadores:', error)
       }
}

async function refreshData() {
       await Promise.all([
              loadDeliveries(),
              loadDeliveryPeople()
       ])
}

function handleSearch() {
       page.value = 1
       loadDeliveries()
}

function changePage(nextPage) {
       if (
              nextPage < 1 ||
              nextPage > pagination.value.totalPages
       ) return

       page.value = nextPage
       loadDeliveries()
}

function openDetails(delivery) {
       selectedDelivery.value = delivery
       showDetails.value = true
}

function closeDetails() {
       showDetails.value = false
       selectedDelivery.value = null
}

function openAssign(delivery) {
       assigningDelivery.value = delivery
       selectedPerson.value = delivery.deliveryPersonId || ''
}

function closeAssign() {
       assigningDelivery.value = null
       selectedPerson.value = ''
}

async function assignPerson() {
       if (!assigningDelivery.value || !selectedPerson.value) {
              Swal.fire({
                     icon: 'warning',
                     title: 'Selecione um entregador',
                     text: 'Escolha um entregador antes de continuar.'
              })

              return
       }

       const delivery = assigningDelivery.value

       const confirmation = await Swal.fire({
              title: 'Atribuir entregador?',
              text: 'O entregador selecionado ficará responsável por esta entrega.',
              icon: 'question',
              showCancelButton: true,
              confirmButtonText: 'Confirmar atribuição',
              cancelButtonText: 'Voltar'
       })

       if (!confirmation.isConfirmed) return

       saving.value = true

       try {
              await api.patch(`/deliveries/${delivery.id}/assign`, {
                     deliveryPersonId: selectedPerson.value
              })

              closeAssign()

              await loadDeliveries()

              if (showDetails.value && selectedDelivery.value?.id === delivery.id) {
                     const updated = deliveries.value.find(item => item.id === delivery.id)
                     selectedDelivery.value = updated || null
              }

              Swal.fire({
                     icon: 'success',
                     title: 'Entregador atribuído',
                     text: 'A entrega foi atribuída com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível atribuir',
                     text: error.response?.data?.message || 'Ocorreu um erro ao atribuir o entregador.'
              })
       } finally {
              saving.value = false
       }
}

async function unassignPerson(delivery) {
       const confirmation = await Swal.fire({
              title: 'Remover entregador?',
              text: 'A entrega voltará para o status pendente.',
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: 'Remover entregador',
              cancelButtonText: 'Manter atribuição',
              confirmButtonColor: '#dc4444'
       })

       if (!confirmation.isConfirmed) return

       try {
              await api.patch(`/deliveries/${delivery.id}/unassign`)

              await loadDeliveries()

              if (showDetails.value && selectedDelivery.value?.id === delivery.id) {
                     selectedDelivery.value =
                            deliveries.value.find(item => item.id === delivery.id) || null
              }

              Swal.fire({
                     icon: 'success',
                     title: 'Entregador removido',
                     timer: 1600,
                     showConfirmButton: false
              })
       } catch (error) {
              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível remover',
                     text: error.response?.data?.message || 'Ocorreu um erro ao remover o entregador.'
              })
       }
}

async function updateStatus(delivery, nextStatus) {
       const confirmation = await Swal.fire({
              title: `${getTransitionLabel(nextStatus)}?`,
              text: nextStatus === 'CANCELLED'
                     ? 'Essa ação cancelará a entrega.'
                     : 'Confirma a atualização do status?',
              icon: nextStatus === 'CANCELLED' ? 'warning' : 'question',
              input: 'textarea',
              inputLabel: 'Observações (opcional)',
              inputPlaceholder: 'Adicione uma observação...',
              inputAttributes: {
                     maxlength: 500
              },
              showCancelButton: true,
              confirmButtonText: 'Confirmar',
              cancelButtonText: 'Voltar',
              confirmButtonColor: nextStatus === 'CANCELLED' ? '#dc4444' : '#3478f6'
       })

       if (!confirmation.isConfirmed) return

       try {
              await api.patch(`/deliveries/${delivery.id}/admin-status`, {
                     status: nextStatus,
                     notes: confirmation.value?.trim() || undefined
              })

              await loadDeliveries()

              if (showDetails.value && selectedDelivery.value?.id === delivery.id) {
                     selectedDelivery.value =
                            deliveries.value.find(item => item.id === delivery.id) || null
              }

              Swal.fire({
                     icon: 'success',
                     title: 'Status atualizado',
                     timer: 1600,
                     showConfirmButton: false
              })
       } catch (error) {
              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível atualizar',
                     text: error.response?.data?.message || 'Ocorreu um erro ao atualizar a entrega.'
              })
       }
}

onMounted(refreshData)
</script>

<template>
       <div class="deliveries-page">
              <header class="page-header">
                     <div>
                            <div class="page-eyebrow">
                                   <Truck :size="15" />
                                   LOGÍSTICA
                            </div>

                            <h1>Entregas</h1>
                            <p>Gerencie entregadores e acompanhe os pedidos em entrega.</p>
                     </div>

                     <button class="refresh-button" :disabled="loading" @click="refreshData">
                            <RefreshCw :size="17" :class="{ spinning: loading }" />
                            Atualizar
                     </button>
              </header>

              <section class="stats-grid">
                     <article class="stat-card">
                            <div class="stat-icon blue">
                                   <ClipboardList :size="21" />
                            </div>
                            <div>
                                   <span>Total encontrado</span>
                                   <strong>{{ stats.total }}</strong>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon orange">
                                   <Clock3 :size="21" />
                            </div>
                            <div>
                                   <span>Pendentes nesta página</span>
                                   <strong>{{ stats.pending }}</strong>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon purple">
                                   <UserRound :size="21" />
                            </div>
                            <div>
                                   <span>Atribuídas nesta página</span>
                                   <strong>{{ stats.assigned }}</strong>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon cyan">
                                   <Bike :size="21" />
                            </div>
                            <div>
                                   <span>Em andamento</span>
                                   <strong>{{ stats.transit }}</strong>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon green">
                                   <CheckCircle2 :size="21" />
                            </div>
                            <div>
                                   <span>Entregues nesta página</span>
                                   <strong>{{ stats.delivered }}</strong>
                            </div>
                     </article>
              </section>

              <section class="content-card">
                     <div class="toolbar">
                            <div class="search-box">
                                   <Search :size="18" />
                                   <input v-model="search" placeholder="Buscar por pedido, cliente ou telefone..."
                                          @keyup.enter="handleSearch" />
                                   <button @click="handleSearch">Buscar</button>
                            </div>

                            <select v-model="statusFilter" class="status-filter" @change="handleSearch">
                                   <option value="">Todos os status</option>
                                   <option v-for="status in statusOptions" :key="status.value" :value="status.value">
                                          {{ status.label }}
                                   </option>
                            </select>
                     </div>

                     <div class="table-wrapper">
                            <table>
                                   <thead>
                                          <tr>
                                                 <th>Pedido</th>
                                                 <th>Cliente</th>
                                                 <th>Endereço / Região</th>
                                                 <th>Entregador</th>
                                                 <th>Taxa</th>
                                                 <th>Status</th>
                                                 <th>Data</th>
                                                 <th class="actions-heading">Ações</th>
                                          </tr>
                                   </thead>

                                   <tbody>
                                          <tr v-if="loading">
                                                 <td colspan="8" class="empty-state">
                                                        <RefreshCw class="spinning" :size="22" />
                                                        <span>Carregando entregas...</span>
                                                 </td>
                                          </tr>

                                          <tr v-else-if="!deliveries.length">
                                                 <td colspan="8" class="empty-state">
                                                        <Truck :size="30" />
                                                        <strong>Nenhuma entrega encontrada</strong>
                                                        <span>As entregas aparecerão aqui quando houver pedidos para
                                                               entrega.</span>
                                                 </td>
                                          </tr>

                                          <tr v-for="delivery in deliveries" :key="delivery.id">
                                                 <td>
                                                        <strong class="order-number">
                                                               #{{ getOrderNumber(delivery) }}
                                                        </strong>
                                                 </td>

                                                 <td>
                                                        <div class="customer-cell">
                                                               <strong>{{ getCustomer(delivery).name || 'Cliente não informado' }}</strong>
                                                               <span>{{ getCustomer(delivery).phone || 'Sem telefone'
                                                                      }}</span>
                                                        </div>
                                                 </td>

                                                 <td>
                                                        <div class="address-cell">
                                                               <span>{{ getAddress(delivery) }}</span>
                                                               <small>{{ getZoneName(delivery) }}</small>
                                                        </div>
                                                 </td>

                                                 <td>
                                                        <div v-if="delivery.deliveryPerson" class="person-cell">
                                                               <div class="person-avatar">
                                                                      {{
                                                                      delivery.deliveryPerson.name?.charAt(0)?.toUpperCase()
                                                                      || 'E' }}
                                                               </div>
                                                               <div>
                                                                      <strong>{{ delivery.deliveryPerson.name
                                                                             }}</strong>
                                                                      <span>{{ delivery.deliveryPerson.phone || 'Sem telefone' }}</span>
                                                               </div>
                                                        </div>

                                                        <span v-else class="not-assigned">
                                                               Não atribuído
                                                        </span>
                                                 </td>

                                                 <td class="fee-cell">
                                                        {{ formatCurrency(getDeliveryFee(delivery)) }}
                                                 </td>

                                                 <td>
                                                        <span class="status-badge"
                                                               :class="statusClasses[delivery.status]">
                                                               <span class="status-dot"></span>
                                                               {{ getStatusLabel(delivery.status) }}
                                                        </span>
                                                 </td>

                                                 <td class="date-cell">
                                                        {{ formatDateTime(delivery.createdAt) }}
                                                 </td>

                                                 <td>
                                                        <div class="action-buttons">
                                                               <button class="icon-button" title="Ver detalhes"
                                                                      @click="openDetails(delivery)">
                                                                      <Eye :size="17" />
                                                               </button>

                                                               <button v-if="!['DELIVERED', 'CANCELLED'].includes(delivery.status)"
                                                                      class="icon-button assign-button"
                                                                      title="Atribuir entregador"
                                                                      @click="openAssign(delivery)">
                                                                      <UserPlus :size="17" />
                                                               </button>
                                                        </div>
                                                 </td>
                                          </tr>
                                   </tbody>
                            </table>
                     </div>

                     <footer class="pagination">
                            <span>
                                   {{ pagination.total }} entrega(s) encontrada(s)
                            </span>

                            <div class="pagination-controls">
                                   <button :disabled="page <= 1 || loading" @click="changePage(page - 1)">
                                          <ChevronLeft :size="17" />
                                   </button>

                                   <span>
                                          Página {{ pagination.page }} de {{ Math.max(1, pagination.totalPages) }}
                                   </span>

                                   <button :disabled="page >= pagination.totalPages || loading"
                                          @click="changePage(page + 1)">
                                          <ChevronRight :size="17" />
                                   </button>
                            </div>
                     </footer>
              </section>

              <!-- MODAL DE ATRIBUIÇÃO -->
              <Teleport to="body">
                     <div v-if="assigningDelivery" class="modal-overlay" @click.self="closeAssign">
                            <section class="modal-card assign-modal">
                                   <header class="modal-header">
                                          <div>
                                                 <span class="modal-eyebrow">EQUIPE DE ENTREGA</span>
                                                 <h2>Atribuir entregador</h2>
                                                 <p>Pedido #{{ getOrderNumber(assigningDelivery) }}</p>
                                          </div>

                                          <button class="modal-close" @click="closeAssign">×</button>
                                   </header>

                                   <div class="modal-body">
                                          <label class="field-label">Selecione o entregador</label>

                                          <div v-if="!filteredDeliveryPeople.length" class="no-people">
                                                 <UserRound :size="25" />
                                                 <strong>Nenhum entregador disponível</strong>
                                                 <span>Cadastre um usuário ativo com o perfil DELIVERY.</span>
                                          </div>

                                          <div v-else class="people-list">
                                                 <label v-for="person in filteredDeliveryPeople" :key="person.id"
                                                        class="person-option"
                                                        :class="{ selected: selectedPerson === person.id }">
                                                        <input v-model="selectedPerson" type="radio"
                                                               :value="person.id" />

                                                        <div class="person-avatar">
                                                               {{ person.name?.charAt(0)?.toUpperCase() || 'E' }}
                                                        </div>

                                                        <div class="person-option-info">
                                                               <strong>{{ person.name }}</strong>
                                                               <span>{{ person.phone || person.email }}</span>
                                                        </div>

                                                        <CheckCircle2 v-if="selectedPerson === person.id" :size="19"
                                                               class="selected-check" />
                                                 </label>
                                          </div>
                                   </div>

                                   <footer class="modal-footer">
                                          <button class="secondary-button" @click="closeAssign">
                                                 Cancelar
                                          </button>

                                          <button class="primary-button" :disabled="saving || !selectedPerson"
                                                 @click="assignPerson">
                                                 <UserPlus :size="17" />
                                                 Confirmar atribuição
                                          </button>
                                   </footer>
                            </section>
                     </div>
              </Teleport>

              <!-- MODAL DE DETALHES -->
              <Teleport to="body">
                     <div v-if="showDetails && selectedDelivery" class="modal-overlay" @click.self="closeDetails">
                            <section class="modal-card details-modal">
                                   <header class="modal-header">
                                          <div>
                                                 <span class="modal-eyebrow">DETALHES DA ENTREGA</span>
                                                 <h2>Pedido #{{ getOrderNumber(selectedDelivery) }}</h2>
                                                 <span class="status-badge"
                                                        :class="statusClasses[selectedDelivery.status]">
                                                        <span class="status-dot"></span>
                                                        {{ getStatusLabel(selectedDelivery.status) }}
                                                 </span>
                                          </div>

                                          <button class="modal-close" @click="closeDetails">×</button>
                                   </header>

                                   <div class="details-content">
                                          <section class="detail-section">
                                                 <h3>
                                                        <UserRound :size="17" /> Cliente
                                                 </h3>

                                                 <div class="detail-info">
                                                        <strong>{{ getCustomer(selectedDelivery).name || 'Não informado'
                                                               }}</strong>
                                                        <span>
                                                               <Phone :size="14" />
                                                               {{ getCustomer(selectedDelivery).phone || 'Telefone não informado' }}
                                                        </span>
                                                 </div>
                                          </section>

                                          <section class="detail-section">
                                                 <h3>
                                                        <MapPin :size="17" /> Endereço de entrega
                                                 </h3>

                                                 <div class="detail-info">
                                                        <strong>{{ getAddress(selectedDelivery) }}</strong>
                                                        <span>Região: {{ getZoneName(selectedDelivery) }}</span>
                                                        <span>
                                                               <CircleDollarSign :size="14" />
                                                               Taxa: {{ formatCurrency(getDeliveryFee(selectedDelivery))
                                                               }}
                                                        </span>
                                                 </div>
                                          </section>

                                          <section class="detail-section">
                                                 <h3>
                                                        <Bike :size="17" /> Entregador
                                                 </h3>

                                                 <div v-if="selectedDelivery.deliveryPerson" class="assigned-person">
                                                        <div class="person-avatar">
                                                               {{
                                                               selectedDelivery.deliveryPerson.name?.charAt(0)?.toUpperCase()
                                                               || 'E' }}
                                                        </div>

                                                        <div>
                                                               <strong>{{ selectedDelivery.deliveryPerson.name
                                                                      }}</strong>
                                                               <span>{{ selectedDelivery.deliveryPerson.phone || 'Sem telefone' }}</span>
                                                        </div>
                                                 </div>

                                                 <p v-else class="muted-text">Nenhum entregador atribuído.</p>

                                                 <div class="detail-actions">
                                                        <button v-if="!['DELIVERED', 'CANCELLED'].includes(selectedDelivery.status)"
                                                               class="secondary-button"
                                                               @click="openAssign(selectedDelivery)">
                                                               <UserPlus :size="16" />
                                                               {{ selectedDelivery.deliveryPerson ? 'Trocar entregador'
                                                               : 'Atribuir entregador' }}
                                                        </button>

                                                        <button v-if="selectedDelivery.status === 'ASSIGNED'"
                                                               class="danger-outline-button"
                                                               @click="unassignPerson(selectedDelivery)">
                                                               <UserMinus :size="16" />
                                                               Remover
                                                        </button>
                                                 </div>
                                          </section>

                                          <section class="detail-section">
                                                 <h3>
                                                        <Package :size="17" /> Itens do pedido
                                                 </h3>

                                                 <div v-if="selectedDelivery.order?.items?.length" class="order-items">
                                                        <div v-for="item in selectedDelivery.order.items" :key="item.id"
                                                               class="order-item">
                                                               <div>
                                                                      <strong>{{ item.quantity }}x {{ item.name
                                                                             }}</strong>
                                                                      <span v-if="item.observations">{{
                                                                             item.observations }}</span>
                                                               </div>
                                                        </div>
                                                 </div>

                                                 <p v-else class="muted-text">Nenhum item encontrado.</p>
                                          </section>

                                          <section class="detail-section">
                                                 <h3>
                                                        <CalendarDays :size="17" /> Histórico de horários
                                                 </h3>

                                                 <div class="timeline">
                                                        <div class="timeline-item">
                                                               <span class="timeline-dot"></span>
                                                               <div>
                                                                      <strong>Entrega criada</strong>
                                                                      <span>{{
                                                                             formatDateTime(selectedDelivery.createdAt)
                                                                             }}</span>
                                                               </div>
                                                        </div>

                                                        <div v-if="selectedDelivery.assignedAt" class="timeline-item">
                                                               <span class="timeline-dot"></span>
                                                               <div>
                                                                      <strong>Entregador atribuído</strong>
                                                                      <span>{{
                                                                             formatDateTime(selectedDelivery.assignedAt)
                                                                             }}</span>
                                                               </div>
                                                        </div>

                                                        <div v-if="selectedDelivery.pickedUpAt" class="timeline-item">
                                                               <span class="timeline-dot"></span>
                                                               <div>
                                                                      <strong>Pedido retirado</strong>
                                                                      <span>{{
                                                                             formatDateTime(selectedDelivery.pickedUpAt)
                                                                             }}</span>
                                                               </div>
                                                        </div>

                                                        <div v-if="selectedDelivery.deliveredAt" class="timeline-item">
                                                               <span class="timeline-dot success"></span>
                                                               <div>
                                                                      <strong>Entrega concluída</strong>
                                                                      <span>{{
                                                                             formatDateTime(selectedDelivery.deliveredAt)
                                                                             }}</span>
                                                               </div>
                                                        </div>
                                                 </div>
                                          </section>

                                          <section class="detail-section">
                                                 <h3>
                                                        <CircleDollarSign :size="17" /> Pagamento
                                                 </h3>
                                                 <p class="detail-payment">{{ getPaymentSummary(selectedDelivery) }}</p>
                                          </section>

                                          <section v-if="selectedDelivery.notes" class="detail-section">
                                                 <h3>
                                                        <ClipboardList :size="17" /> Observações
                                                 </h3>
                                                 <p class="detail-payment">{{ selectedDelivery.notes }}</p>
                                          </section>
                                   </div>

                                   <footer class="modal-footer details-footer">
                                          <button class="secondary-button" @click="closeDetails">
                                                 Fechar
                                          </button>

                                          <div class="status-actions">
                                                 <button v-for="nextStatus in getAvailableTransitions(selectedDelivery)"
                                                        :key="nextStatus" class="primary-button"
                                                        :class="{ 'cancel-action': nextStatus === 'CANCELLED' }"
                                                        @click="updateStatus(selectedDelivery, nextStatus)">
                                                        <component :is="getTransitionIcon(nextStatus)" :size="16" />
                                                        {{ getTransitionLabel(nextStatus) }}
                                                 </button>
                                          </div>
                                   </footer>
                            </section>
                     </div>
              </Teleport>
       </div>
</template>

<style scoped>
.deliveries-page {
       color: var(--text-primary, #f1f5f9);
       display: flex;
       flex-direction: column;
       gap: 25px;
       min-width: 0;
}

.page-header {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 20px;
}

.page-eyebrow,
.modal-eyebrow {
       display: flex;
       align-items: center;
       gap: 7px;
       color: #62a0ff;
       font-size: 11px;
       font-weight: 800;
       letter-spacing: 1.4px;
       margin-bottom: 9px;
}

.page-header h1 {
       margin: 0;
       font-size: 29px;
       font-weight: 750;
       letter-spacing: -0.8px;
}

.page-header p {
       color: var(--text-secondary, #94a3b8);
       margin: 7px 0 0;
       font-size: 13px;
}

.refresh-button,
.primary-button,
.secondary-button,
.danger-outline-button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 9px;
       border-radius: 10px;
       padding: 11px 15px;
       font-size: 12px;
       font-weight: 700;
       cursor: pointer;
       transition: .2s ease;
}

.refresh-button {
       background: rgba(59, 130, 246, .1);
       color: #80b3ff;
       border: 1px solid rgba(59, 130, 246, .22);
}

.refresh-button:hover {
       background: rgba(59, 130, 246, .2);
}

button:disabled {
       opacity: .5;
       cursor: not-allowed;
}

.stats-grid {
       display: grid;
       grid-template-columns: repeat(5, minmax(0, 1fr));
       gap: 13px;
}

.stat-card {
       display: flex;
       align-items: center;
       gap: 13px;
       min-width: 0;
       padding: 17px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       border-radius: 14px;
       background: var(--card-bg, rgba(15, 23, 42, .55));
}

.stat-icon {
       width: 42px;
       height: 42px;
       flex-shrink: 0;
       display: grid;
       place-items: center;
       border-radius: 12px;
}

.stat-icon.blue {
       color: #60a5fa;
       background: rgba(59, 130, 246, .13);
}

.stat-icon.orange {
       color: #fbbf24;
       background: rgba(245, 158, 11, .13);
}

.stat-icon.purple {
       color: #c084fc;
       background: rgba(168, 85, 247, .13);
}

.stat-icon.cyan {
       color: #22d3ee;
       background: rgba(6, 182, 212, .13);
}

.stat-icon.green {
       color: #4ade80;
       background: rgba(34, 197, 94, .13);
}

.stat-card span {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
       white-space: nowrap;
}

.stat-card strong {
       display: block;
       margin-top: 5px;
       font-size: 23px;
       font-weight: 750;
}

.content-card {
       overflow: hidden;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       border-radius: 15px;
       background: var(--card-bg, rgba(15, 23, 42, .55));
}

.toolbar {
       display: flex;
       align-items: center;
       gap: 12px;
       padding: 18px;
       border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, .12));
}

.search-box {
       display: flex;
       align-items: center;
       gap: 10px;
       flex: 1;
       min-width: 200px;
       padding: 0 12px;
       height: 42px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
       border-radius: 9px;
       color: var(--text-secondary, #94a3b8);
       background: rgba(0, 0, 0, .12);
}

.search-box input {
       flex: 1;
       min-width: 0;
       height: 100%;
       outline: none;
       border: 0;
       background: transparent;
       color: var(--text-primary, #f1f5f9);
       font-size: 12px;
}

.search-box button {
       border: 0;
       border-radius: 7px;
       padding: 7px 12px;
       background: #3478f6;
       color: white;
       font-size: 11px;
       font-weight: 700;
       cursor: pointer;
}

.status-filter {
       height: 42px;
       min-width: 190px;
       padding: 0 12px;
       border-radius: 9px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
       background: var(--input-bg, #111c30);
       color: var(--text-primary, #f1f5f9);
       outline: none;
       font-size: 12px;
}

.table-wrapper {
       width: 100%;
       overflow-x: auto;
}

table {
       width: 100%;
       min-width: 1100px;
       border-collapse: collapse;
       text-align: left;
}

thead {
       background: rgba(148, 163, 184, .035);
}

th {
       padding: 14px 15px;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
       font-weight: 750;
       text-transform: uppercase;
       letter-spacing: .6px;
       white-space: nowrap;
}

td {
       padding: 14px 15px;
       border-top: 1px solid var(--border-color, rgba(148, 163, 184, .1));
       font-size: 12px;
       vertical-align: middle;
}

tbody tr {
       transition: background .15s ease;
}

tbody tr:hover {
       background: rgba(59, 130, 246, .035);
}

.order-number {
       color: #75aaff;
       font-size: 13px;
}

.customer-cell,
.address-cell,
.person-cell {
       display: flex;
       flex-direction: column;
       gap: 5px;
}

.customer-cell strong,
.person-cell strong {
       color: var(--text-primary, #f1f5f9);
       font-size: 12px;
       font-weight: 650;
}

.customer-cell span,
.person-cell span,
.address-cell small {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.address-cell {
       max-width: 230px;
}

.address-cell>span {
       overflow: hidden;
       text-overflow: ellipsis;
       white-space: nowrap;
}

.person-cell {
       flex-direction: row;
       align-items: center;
       gap: 9px;
}

.person-avatar {
       width: 33px;
       height: 33px;
       flex-shrink: 0;
       display: grid;
       place-items: center;
       border-radius: 10px;
       color: #93c5fd;
       background: rgba(59, 130, 246, .14);
       font-size: 13px;
       font-weight: 800;
}

.not-assigned {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       font-style: italic;
}

.fee-cell {
       font-weight: 700;
       white-space: nowrap;
}

.date-cell {
       color: var(--text-secondary, #94a3b8);
       white-space: nowrap;
       font-size: 11px;
}

.status-badge {
       display: inline-flex;
       align-items: center;
       gap: 7px;
       width: fit-content;
       padding: 6px 9px;
       border-radius: 30px;
       font-size: 10px;
       font-weight: 750;
       white-space: nowrap;
}

.status-dot {
       width: 6px;
       height: 6px;
       border-radius: 50%;
       background: currentColor;
}

.status-pending {
       color: #fbbf24;
       background: rgba(245, 158, 11, .12);
}

.status-assigned {
       color: #a78bfa;
       background: rgba(139, 92, 246, .12);
}

.status-picked {
       color: #38bdf8;
       background: rgba(14, 165, 233, .12);
}

.status-transit {
       color: #60a5fa;
       background: rgba(59, 130, 246, .13);
}

.status-delivered {
       color: #4ade80;
       background: rgba(34, 197, 94, .12);
}

.status-cancelled {
       color: #f87171;
       background: rgba(239, 68, 68, .12);
}

.action-buttons {
       display: flex;
       align-items: center;
       gap: 6px;
}

.icon-button {
       display: grid;
       place-items: center;
       width: 32px;
       height: 32px;
       border-radius: 8px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
       background: rgba(148, 163, 184, .05);
       color: var(--text-secondary, #94a3b8);
       cursor: pointer;
       transition: .2s ease;
}

.icon-button:hover {
       color: #93c5fd;
       border-color: rgba(59, 130, 246, .35);
       background: rgba(59, 130, 246, .1);
}

.assign-button {
       color: #60a5fa;
}

.empty-state {
       height: 180px;
       text-align: center;
       color: var(--text-secondary, #94a3b8);
}

.empty-state svg {
       display: block;
       margin: 0 auto 10px;
       opacity: .6;
}

.empty-state strong,
.empty-state span {
       display: block;
}

.empty-state strong {
       color: var(--text-primary, #f1f5f9);
       margin-bottom: 5px;
}

.empty-state span {
       font-size: 11px;
}

.pagination {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 15px;
       padding: 15px 18px;
       border-top: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.pagination-controls {
       display: flex;
       align-items: center;
       gap: 12px;
}

.pagination-controls button {
       width: 31px;
       height: 31px;
       display: grid;
       place-items: center;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
       border-radius: 8px;
       background: transparent;
       color: var(--text-primary, #f1f5f9);
       cursor: pointer;
}

.pagination-controls button:disabled {
       opacity: .35;
       cursor: not-allowed;
}

/* MODAIS */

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
}

.modal-card {
       width: 100%;
       max-width: 520px;
       max-height: 90vh;
       overflow: hidden;
       display: flex;
       flex-direction: column;
       border: 1px solid rgba(148, 163, 184, .2);
       border-radius: 17px;
       background: var(--card-bg, #101a2d);
       box-shadow: 0 25px 80px rgba(0, 0, 0, .4);
}

.details-modal {
       max-width: 650px;
}

.modal-header {
       display: flex;
       align-items: flex-start;
       justify-content: space-between;
       gap: 15px;
       padding: 22px;
       border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, .12));
}

.modal-header h2 {
       margin: 0 0 6px;
       font-size: 20px;
}

.modal-header p {
       margin: 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
}

.modal-close {
       width: 31px;
       height: 31px;
       border: 0;
       border-radius: 8px;
       background: rgba(148, 163, 184, .1);
       color: var(--text-primary, #f1f5f9);
       font-size: 22px;
       cursor: pointer;
}

.modal-body {
       padding: 22px;
       overflow-y: auto;
}

.field-label {
       display: block;
       margin-bottom: 12px;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       font-weight: 700;
}

.people-list {
       display: flex;
       flex-direction: column;
       gap: 9px;
}

.person-option {
       display: flex;
       align-items: center;
       gap: 11px;
       padding: 12px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
       border-radius: 11px;
       cursor: pointer;
       transition: .2s ease;
}

.person-option.selected {
       border-color: #478af6;
       background: rgba(59, 130, 246, .09);
}

.person-option input {
       accent-color: #3478f6;
}

.person-option-info {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 4px;
}

.person-option-info strong {
       font-size: 12px;
}

.person-option-info span {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.selected-check {
       color: #60a5fa;
}

.no-people {
       display: flex;
       flex-direction: column;
       align-items: center;
       gap: 9px;
       padding: 30px 15px;
       color: var(--text-secondary, #94a3b8);
       text-align: center;
}

.no-people strong {
       color: var(--text-primary, #f1f5f9);
       font-size: 13px;
}

.no-people span {
       font-size: 11px;
}

.modal-footer {
       display: flex;
       justify-content: flex-end;
       gap: 9px;
       padding: 17px 22px;
       border-top: 1px solid var(--border-color, rgba(148, 163, 184, .12));
}

.primary-button {
       border: 1px solid #3478f6;
       background: #3478f6;
       color: white;
}

.primary-button:hover:not(:disabled) {
       background: #2563eb;
}

.secondary-button {
       border: 1px solid var(--border-color, rgba(148, 163, 184, .2));
       background: rgba(148, 163, 184, .06);
       color: var(--text-primary, #f1f5f9);
}

.secondary-button:hover {
       background: rgba(148, 163, 184, .13);
}

.danger-outline-button {
       border: 1px solid rgba(239, 68, 68, .35);
       background: rgba(239, 68, 68, .08);
       color: #f87171;
}

.details-content {
       overflow-y: auto;
       padding: 5px 22px 20px;
}

.detail-section {
       padding: 17px 0;
       border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, .1));
}

.detail-section h3 {
       display: flex;
       align-items: center;
       gap: 8px;
       margin: 0 0 12px;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       font-weight: 750;
       text-transform: uppercase;
       letter-spacing: .6px;
}

.detail-section h3 svg {
       color: #70a8ff;
}

.detail-info {
       display: flex;
       flex-direction: column;
       gap: 8px;
       font-size: 12px;
}

.detail-info>strong {
       color: var(--text-primary, #f1f5f9);
}

.detail-info span {
       display: flex;
       align-items: center;
       gap: 7px;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.assigned-person {
       display: flex;
       align-items: center;
       gap: 10px;
}

.assigned-person>div:last-child {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.assigned-person strong {
       font-size: 12px;
}

.assigned-person span {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.detail-actions {
       display: flex;
       flex-wrap: wrap;
       gap: 8px;
       margin-top: 13px;
}

.muted-text {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.order-items {
       display: flex;
       flex-direction: column;
       gap: 10px;
}

.order-item {
       display: flex;
       justify-content: space-between;
       gap: 10px;
       font-size: 12px;
}

.order-item>div {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.order-item span {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.timeline {
       display: flex;
       flex-direction: column;
       gap: 15px;
}

.timeline-item {
       display: flex;
       align-items: flex-start;
       gap: 10px;
}

.timeline-dot {
       width: 9px;
       height: 9px;
       margin-top: 3px;
       border-radius: 50%;
       background: #60a5fa;
       box-shadow: 0 0 0 4px rgba(59, 130, 246, .12);
}

.timeline-dot.success {
       background: #4ade80;
       box-shadow: 0 0 0 4px rgba(34, 197, 94, .12);
}

.timeline-item div {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.timeline-item strong {
       font-size: 11px;
}

.timeline-item span {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.detail-payment {
       margin: 0;
       color: var(--text-primary, #f1f5f9);
       font-size: 12px;
}

.details-footer {
       align-items: center;
       justify-content: space-between;
       flex-wrap: wrap;
}

.status-actions {
       display: flex;
       flex-wrap: wrap;
       justify-content: flex-end;
       gap: 8px;
}

.cancel-action {
       border-color: #dc4444;
       background: #dc4444;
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
       .stats-grid {
              grid-template-columns: repeat(3, minmax(0, 1fr));
       }
}

@media (max-width: 700px) {
       .page-header {
              align-items: flex-start;
       }

       .stats-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }

       .toolbar {
              align-items: stretch;
              flex-direction: column;
       }

       .search-box {
              min-width: 0;
       }

       .status-filter {
              width: 100%;
       }

       .pagination {
              align-items: flex-start;
              flex-direction: column;
       }

       .details-footer {
              align-items: stretch;
              flex-direction: column-reverse;
       }

       .status-actions {
              justify-content: stretch;
       }

       .status-actions button {
              flex: 1;
       }
}
</style>
