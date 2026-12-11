<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '../services/api'
import Swal from 'sweetalert2'
import {
       Truck, Search, RefreshCw, MapPin, UserRound, Phone,
       Clock3, Package, CheckCircle2, XCircle, Bike,
       ClipboardList, ChevronLeft, ChevronRight, Eye,
       UserPlus, UserMinus, CalendarDays, CircleDollarSign,
       Plus, Pencil, Power, X, MapPinned, Settings2
} from 'lucide-vue-next'

// ==========================================
// ENTREGAS
// ==========================================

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

// ==========================================
// REGIÕES E TAXAS
// ==========================================

const activeTab = ref('deliveries')

const deliveryZones = ref([])
const loadingZones = ref(false)
const savingZone = ref(false)

const showZoneModal = ref(false)
const editingZone = ref(null)

const zoneForm = ref({
       name: '',
       neighborhood: '',
       city: '',
       fee: '',
       isActive: true
})

const activeZonesCount = computed(() =>
       deliveryZones.value.filter(zone => zone.isActive).length
)

const inactiveZonesCount = computed(() =>
       deliveryZones.value.filter(zone => !zone.isActive).length
)

function resetZoneForm() {
       zoneForm.value = {
              name: '',
              neighborhood: '',
              city: '',
              fee: '',
              isActive: true
       }

       editingZone.value = null
}

function openCreateZone() {
       resetZoneForm()
       showZoneModal.value = true
}

function openEditZone(zone) {
       editingZone.value = zone

       zoneForm.value = {
              name: zone.name || '',
              neighborhood: zone.neighborhood || '',
              city: zone.city || '',
              fee: Number(zone.fee ?? 0),
              isActive: Boolean(zone.isActive)
       }

       showZoneModal.value = true
}

function closeZoneModal() {
       if (savingZone.value) return

       showZoneModal.value = false
       resetZoneForm()
}

async function loadDeliveryZones() {
       loadingZones.value = true

       try {
              const { data } = await api.get('/delivery-zones')

              deliveryZones.value = data.data || []
       } catch (error) {
              console.error('Erro ao carregar regiões:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar regiões',
                     text: error.response?.data?.message ||
                            'Não foi possível carregar as regiões de entrega.'
              })
       } finally {
              loadingZones.value = false
       }
}

async function saveZone() {
       const payload = {
              name: zoneForm.value.name.trim(),
              neighborhood: zoneForm.value.neighborhood.trim(),
              city: zoneForm.value.city.trim(),
              fee: Number(zoneForm.value.fee),
              isActive: zoneForm.value.isActive
       }

       if (
              !payload.name ||
              !payload.neighborhood ||
              !payload.city ||
              zoneForm.value.fee === '' ||
              !Number.isFinite(payload.fee) ||
              payload.fee < 0
       ) {
              Swal.fire({
                     icon: 'warning',
                     title: 'Confira os dados',
                     text: 'Preencha todos os campos e informe uma taxa válida.'
              })

              return
       }

       const wasEditing = Boolean(editingZone.value)
       savingZone.value = true

       try {
              if (wasEditing) {
                     await api.patch(
                            `/delivery-zones/${editingZone.value.id}`,
                            payload
                     )
              } else {
                     await api.post('/delivery-zones', payload)
              }

              showZoneModal.value = false
              resetZoneForm()

              await loadDeliveryZones()

              Swal.fire({
                     icon: 'success',
                     title: wasEditing ? 'Região atualizada' : 'Região cadastrada',
                     text: wasEditing
                            ? 'As informações da região foram atualizadas.'
                            : 'A nova região foi cadastrada com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao salvar região:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível salvar',
                     text: error.response?.data?.message ||
                            'Ocorreu um erro ao salvar a região.'
              })
       } finally {
              savingZone.value = false
       }
}

async function toggleZoneStatus(zone) {
       const nextStatus = !zone.isActive

       const confirmation = await Swal.fire({
              title: nextStatus ? 'Ativar região?' : 'Desativar região?',
              text: nextStatus
                     ? 'Essa região ficará disponível para novos pedidos.'
                     : 'Essa região deixará de ficar disponível para novos pedidos.',
              icon: 'question',
              showCancelButton: true,
              confirmButtonText: nextStatus ? 'Ativar região' : 'Desativar região',
              cancelButtonText: 'Voltar',
              confirmButtonColor: nextStatus ? '#3478f6' : '#dc4444'
       })

       if (!confirmation.isConfirmed) return

       try {
              await api.patch(`/delivery-zones/${zone.id}`, {
                     isActive: nextStatus
              })

              await loadDeliveryZones()

              Swal.fire({
                     icon: 'success',
                     title: nextStatus ? 'Região ativada' : 'Região desativada',
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao alterar região:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível alterar',
                     text: error.response?.data?.message ||
                            'Ocorreu um erro ao atualizar a região.'
              })
       }
}

// ==========================================
// FORMATAÇÃO
// ==========================================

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

       if (typeof address === 'string') return address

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

// ==========================================
// CARREGAMENTO DE DADOS
// ==========================================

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
                     text: error.response?.data?.message ||
                            'Não foi possível buscar as entregas.'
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
              loadDeliveryPeople(),
              loadDeliveryZones()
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

// ==========================================
// ATRIBUIÇÃO DE ENTREGADORES
// ==========================================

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
                     selectedDelivery.value =
                            deliveries.value.find(item => item.id === delivery.id) || null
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
                     text: error.response?.data?.message ||
                            'Ocorreu um erro ao atribuir o entregador.'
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
                     text: error.response?.data?.message ||
                            'Ocorreu um erro ao remover o entregador.'
              })
       }
}

// ==========================================
// STATUS DA ENTREGA
// ==========================================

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
                     text: error.response?.data?.message ||
                            'Ocorreu um erro ao atualizar a entrega.'
              })
       }
}

onMounted(refreshData)
</script>

<template>
       <div class="deliveries-page">

              <!-- CABEÇALHO -->
              <header class="page-header">
                     <div>
                            <div class="page-eyebrow">
                                   <Truck :size="15" />
                                   LOGÍSTICA
                            </div>

                            <h1>Entregas</h1>
                            <p>Gerencie entregadores, regiões e taxas de entrega.</p>
                     </div>

                     <button class="refresh-button" :disabled="loading || loadingZones" @click="refreshData">
                            <RefreshCw :size="17" :class="{ spinning: loading || loadingZones }" />
                            Atualizar
                     </button>
              </header>

              <!-- NAVEGAÇÃO -->
              <nav class="delivery-tabs">
                     <button :class="{ active: activeTab === 'deliveries' }" @click="activeTab = 'deliveries'">
                            <Truck :size="17" />
                            Entregas
                     </button>

                     <button :class="{ active: activeTab === 'zones' }" @click="activeTab = 'zones'">
                            <MapPinned :size="17" />
                            Regiões e taxas
                            <span class="tab-count">{{ deliveryZones.length }}</span>
                     </button>
              </nav>

              <!-- ====================================== -->
              <!-- ABA: ENTREGAS -->
              <!-- ====================================== -->

              <template v-if="activeTab === 'deliveries'">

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
                                          <input v-model="search"
                                                 placeholder="Buscar por pedido, cliente ou telefone..."
                                                 @keyup.enter="handleSearch" />
                                          <button @click="handleSearch">Buscar</button>
                                   </div>

                                   <select v-model="statusFilter" class="status-filter" @change="handleSearch">
                                          <option value="">Todos os status</option>
                                          <option v-for="status in statusOptions" :key="status.value"
                                                 :value="status.value">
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
                                                        <th>Ações</th>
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
                                                               <span>
                                                                      As entregas aparecerão aqui quando houver pedidos
                                                                      para entrega.
                                                               </span>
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
                                                                      <strong>
                                                                             {{ getCustomer(delivery).name || 'Cliente não informado' }}
                                                                      </strong>
                                                                      <span>
                                                                             {{ getCustomer(delivery).phone || 'Sem telefone' }}
                                                                      </span>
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
                                                                             <span>
                                                                                    {{ delivery.deliveryPerson.phone ||
                                                                                    'Sem telefone' }}
                                                                             </span>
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
                                                 Página {{ pagination.page }} de {{ Math.max(1, pagination.totalPages)
                                                 }}
                                          </span>

                                          <button :disabled="page >= pagination.totalPages || loading"
                                                 @click="changePage(page + 1)">
                                                 <ChevronRight :size="17" />
                                          </button>
                                   </div>
                            </footer>
                     </section>
              </template>

              <!-- ====================================== -->
              <!-- ABA: REGIÕES E TAXAS -->
              <!-- ====================================== -->

              <template v-else-if="activeTab === 'zones'">

                     <section class="zone-stats">
                            <article class="zone-stat-card">
                                   <div class="zone-stat-icon blue">
                                          <MapPinned :size="21" />
                                   </div>
                                   <div>
                                          <span>Total de regiões</span>
                                          <strong>{{ deliveryZones.length }}</strong>
                                   </div>
                            </article>

                            <article class="zone-stat-card">
                                   <div class="zone-stat-icon green">
                                          <CheckCircle2 :size="21" />
                                   </div>
                                   <div>
                                          <span>Regiões ativas</span>
                                          <strong>{{ activeZonesCount }}</strong>
                                   </div>
                            </article>

                            <article class="zone-stat-card">
                                   <div class="zone-stat-icon orange">
                                          <Power :size="21" />
                                   </div>
                                   <div>
                                          <span>Regiões inativas</span>
                                          <strong>{{ inactiveZonesCount }}</strong>
                                   </div>
                            </article>
                     </section>

                     <section class="zones-card">
                            <header class="zones-card-header">
                                   <div>
                                          <div class="section-eyebrow">
                                                 <Settings2 :size="15" />
                                                 CONFIGURAÇÃO DE ENTREGA
                                          </div>

                                          <h2>Regiões e taxas</h2>
                                          <p>
                                                 Configure os bairros atendidos e o valor cobrado pela entrega em cada
                                                 região.
                                          </p>
                                   </div>

                                   <button class="primary-button" @click="openCreateZone">
                                          <Plus :size="17" />
                                          Nova região
                                   </button>
                            </header>

                            <div class="zone-info-banner">
                                   <MapPin :size="19" />
                                   <p>
                                          As regiões ativas poderão ser selecionadas pelos clientes no cardápio.
                                          O valor da taxa será definido por esta configuração.
                                   </p>
                            </div>

                            <div v-if="loadingZones" class="zones-empty">
                                   <RefreshCw :size="25" class="spinning" />
                                   <strong>Carregando regiões...</strong>
                            </div>

                            <div v-else-if="!deliveryZones.length" class="zones-empty">
                                   <MapPinned :size="34" />
                                   <strong>Nenhuma região cadastrada</strong>
                                   <span>
                                          Cadastre a primeira região para começar a configurar suas taxas de entrega.
                                   </span>
                                   <button class="primary-button" @click="openCreateZone">
                                          <Plus :size="17" />
                                          Cadastrar região
                                   </button>
                            </div>

                            <div v-else class="zones-table-wrapper">
                                   <table class="zones-table">
                                          <thead>
                                                 <tr>
                                                        <th>Região</th>
                                                        <th>Bairro</th>
                                                        <th>Cidade</th>
                                                        <th>Taxa de entrega</th>
                                                        <th>Status</th>
                                                        <th>Ações</th>
                                                 </tr>
                                          </thead>

                                          <tbody>
                                                 <tr v-for="zone in deliveryZones" :key="zone.id">
                                                        <td>
                                                               <div class="zone-name-cell">
                                                                      <div class="zone-avatar">
                                                                             <MapPin :size="17" />
                                                                      </div>
                                                                      <strong>{{ zone.name }}</strong>
                                                               </div>
                                                        </td>

                                                        <td>{{ zone.neighborhood }}</td>
                                                        <td>{{ zone.city }}</td>

                                                        <td>
                                                               <strong class="zone-fee">
                                                                      {{ formatCurrency(zone.fee) }}
                                                               </strong>
                                                        </td>

                                                        <td>
                                                               <span class="zone-status"
                                                                      :class="zone.isActive ? 'active' : 'inactive'">
                                                                      <span></span>
                                                                      {{ zone.isActive ? 'Ativa' : 'Inativa' }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <div class="action-buttons">
                                                                      <button class="icon-button" title="Editar região"
                                                                             @click="openEditZone(zone)">
                                                                             <Pencil :size="16" />
                                                                      </button>

                                                                      <button class="icon-button"
                                                                             :class="zone.isActive ? 'deactivate-button' : 'activate-button'"
                                                                             :title="zone.isActive ? 'Desativar região' : 'Ativar região'"
                                                                             @click="toggleZoneStatus(zone)">
                                                                             <Power :size="16" />
                                                                      </button>
                                                               </div>
                                                        </td>
                                                 </tr>
                                          </tbody>
                                   </table>
                            </div>

                            <footer v-if="deliveryZones.length" class="zones-footer">
                                   <span>
                                          {{ deliveryZones.length }}
                                          região(ões) cadastrada(s)
                                   </span>
                                   <span>
                                          {{ activeZonesCount }} disponível(is) para pedidos
                                   </span>
                            </footer>
                     </section>
              </template>

              <!-- ====================================== -->
              <!-- MODAL: CADASTRAR / EDITAR REGIÃO -->
              <!-- ====================================== -->

              <Teleport to="body">
                     <div v-if="showZoneModal" class="modal-overlay" @click.self="closeZoneModal">
                            <form class="modal-card zone-modal" @submit.prevent="saveZone">
                                   <header class="modal-header">
                                          <div>
                                                 <span class="modal-eyebrow">
                                                        CONFIGURAÇÃO DE ENTREGA
                                                 </span>
                                                 <h2>
                                                        {{ editingZone ? 'Editar região' : 'Nova região' }}
                                                 </h2>
                                                 <p>
                                                        Informe os dados e o valor da taxa de entrega.
                                                 </p>
                                          </div>

                                          <button type="button" class="modal-close" @click="closeZoneModal">
                                                 <X :size="19" />
                                          </button>
                                   </header>

                                   <div class="zone-form-body">
                                          <div class="form-field">
                                                 <label for="zone-name">Nome da região</label>
                                                 <input id="zone-name" v-model="zoneForm.name" type="text"
                                                        maxlength="100" placeholder="Ex.: Região Central" required />
                                          </div>

                                          <div class="form-field">
                                                 <label for="zone-neighborhood">Bairro</label>
                                                 <input id="zone-neighborhood" v-model="zoneForm.neighborhood"
                                                        type="text" maxlength="100" placeholder="Ex.: Centro"
                                                        required />
                                          </div>

                                          <div class="form-field">
                                                 <label for="zone-city">Cidade</label>
                                                 <input id="zone-city" v-model="zoneForm.city" type="text"
                                                        maxlength="100" placeholder="Ex.: Eusébio" required />
                                          </div>

                                          <div class="form-field">
                                                 <label for="zone-fee">Taxa de entrega (R$)</label>
                                                 <div class="fee-input-wrapper">
                                                        <span>R$</span>
                                                        <input id="zone-fee" v-model="zoneForm.fee" type="number"
                                                               min="0" step="0.01" placeholder="0,00" required />
                                                 </div>
                                          </div>

                                          <label class="zone-active-toggle">
                                                 <input v-model="zoneForm.isActive" type="checkbox" />
                                                 <span class="toggle-visual"></span>
                                                 <span class="toggle-text">
                                                        <strong>Região ativa</strong>
                                                        <small>
                                                               Disponibilizar esta região para novos pedidos.
                                                        </small>
                                                 </span>
                                          </label>
                                   </div>

                                   <footer class="modal-footer">
                                          <button type="button" class="secondary-button" :disabled="savingZone"
                                                 @click="closeZoneModal">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="primary-button" :disabled="savingZone">
                                                 <RefreshCw v-if="savingZone" :size="16" class="spinning" />
                                                 <CheckCircle2 v-else :size="17" />

                                                 {{ savingZone
                                                        ? 'Salvando...'
                                                        : editingZone
                                                               ? 'Salvar alterações'
                                                               : 'Cadastrar região'
                                                 }}
                                          </button>
                                   </footer>
                            </form>
                     </div>
              </Teleport>

              <!-- ====================================== -->
              <!-- MODAL: ATRIBUIÇÃO -->
              <!-- ====================================== -->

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
                                                 <span>
                                                        Cadastre um usuário ativo com o perfil DELIVERY.
                                                 </span>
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

              <!-- ====================================== -->
              <!-- MODAL: DETALHES DA ENTREGA -->
              <!-- ====================================== -->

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
                                                        <strong>
                                                               {{ getCustomer(selectedDelivery).name || 'Não informado'
                                                               }}
                                                        </strong>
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
                                                               ||
                                                               'E' }}
                                                        </div>

                                                        <div>
                                                               <strong>{{ selectedDelivery.deliveryPerson.name
                                                                      }}</strong>
                                                               <span>
                                                                      {{ selectedDelivery.deliveryPerson.phone || 'Sem telefone' }}
                                                               </span>
                                                        </div>
                                                 </div>

                                                 <p v-else class="muted-text">
                                                        Nenhum entregador atribuído.
                                                 </p>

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
                                                                      <span v-if="item.observations">
                                                                             {{ item.observations }}
                                                                      </span>
                                                               </div>
                                                        </div>
                                                 </div>

                                                 <p v-else class="muted-text">
                                                        Nenhum item encontrado.
                                                 </p>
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
                                                 <p class="detail-payment">
                                                        {{ getPaymentSummary(selectedDelivery) }}
                                                 </p>
                                          </section>

                                          <section v-if="selectedDelivery.notes" class="detail-section">
                                                 <h3>
                                                        <ClipboardList :size="17" /> Observações
                                                 </h3>
                                                 <p class="detail-payment">
                                                        {{ selectedDelivery.notes }}
                                                 </p>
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
       display: flex;
       flex-direction: column;
       gap: 22px;
       min-width: 0;
       color: var(--text-primary, #f1f5f9);
}

.page-header {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 20px;
}

.page-eyebrow,
.modal-eyebrow,
.section-eyebrow {
       display: flex;
       align-items: center;
       gap: 7px;
       color: #62a0ff;
       font-size: 11px;
       font-weight: 800;
       letter-spacing: 1.3px;
       margin-bottom: 9px;
}

.page-header h1 {
       margin: 0;
       font-size: 29px;
       font-weight: 750;
       letter-spacing: -.8px;
}

.page-header p {
       color: var(--text-secondary, #94a3b8);
       margin: 7px 0 0;
       font-size: 13px;
}

button {
       font-family: inherit;
}

button:disabled {
       opacity: .5;
       cursor: not-allowed;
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

/* ABAS */

.delivery-tabs {
       display: flex;
       align-items: center;
       gap: 7px;
       padding: 5px;
       width: fit-content;
       max-width: 100%;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       border-radius: 12px;
       background: var(--card-bg, rgba(15, 23, 42, .55));
}

.delivery-tabs button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 9px;
       padding: 11px 16px;
       border: 0;
       border-radius: 8px;
       background: transparent;
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
       font-weight: 700;
       cursor: pointer;
       transition: .2s ease;
       white-space: nowrap;
}

.delivery-tabs button:hover {
       color: var(--text-primary, #f1f5f9);
       background: rgba(148, 163, 184, .08);
}

.delivery-tabs button.active {
       background: rgba(59, 130, 246, .15);
       color: #80b3ff;
}

.tab-count {
       display: grid;
       place-items: center;
       min-width: 20px;
       height: 20px;
       padding: 0 5px;
       border-radius: 20px;
       background: rgba(59, 130, 246, .17);
       font-size: 10px;
}

/* ESTATÍSTICAS */

.stats-grid,
.zone-stats {
       display: grid;
       grid-template-columns: repeat(5, minmax(0, 1fr));
       gap: 13px;
}

.stat-card,
.zone-stat-card {
       display: flex;
       align-items: center;
       gap: 13px;
       min-width: 0;
       padding: 17px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       border-radius: 14px;
       background: var(--card-bg, rgba(15, 23, 42, .55));
}

.stat-icon,
.zone-stat-icon {
       width: 42px;
       height: 42px;
       flex-shrink: 0;
       display: grid;
       place-items: center;
       border-radius: 12px;
}

.stat-icon.blue,
.zone-stat-icon.blue {
       color: #60a5fa;
       background: rgba(59, 130, 246, .13);
}

.stat-icon.orange,
.zone-stat-icon.orange {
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

.stat-icon.green,
.zone-stat-icon.green {
       color: #4ade80;
       background: rgba(34, 197, 94, .13);
}

.stat-card span,
.zone-stat-card span {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
       white-space: nowrap;
}

.stat-card strong,
.zone-stat-card strong {
       display: block;
       margin-top: 5px;
       font-size: 23px;
       font-weight: 750;
}

/* TABELA DE ENTREGAS */

.content-card,
.zones-card {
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

.table-wrapper,
.zones-table-wrapper {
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

.assign-button,
.activate-button {
       color: #60a5fa;
}

.deactivate-button {
       color: #f87171;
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

/* REGIÕES */

.zone-stats {
       grid-template-columns: repeat(3, minmax(0, 1fr));
}

.zones-card {
       padding: 0;
}

.zones-card-header {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 18px;
       padding: 22px;
       border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, .12));
}

.zones-card-header h2 {
       margin: 0;
       font-size: 19px;
       font-weight: 750;
}

.zones-card-header p {
       margin: 7px 0 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
       line-height: 1.6;
}

.zones-card-header .section-eyebrow {
       margin-bottom: 8px;
}

.zone-info-banner {
       display: flex;
       align-items: flex-start;
       gap: 12px;
       margin: 18px 20px;
       padding: 14px 16px;
       border: 1px solid rgba(59, 130, 246, .2);
       border-radius: 11px;
       background: rgba(59, 130, 246, .07);
       color: #80b3ff;
}

.zone-info-banner svg {
       flex-shrink: 0;
       margin-top: 1px;
}

.zone-info-banner p {
       margin: 0;
       color: var(--text-secondary, #a9bad0);
       font-size: 11px;
       line-height: 1.6;
}

.zones-empty {
       min-height: 230px;
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 12px;
       padding: 30px 20px;
       text-align: center;
       color: var(--text-secondary, #94a3b8);
}

.zones-empty>svg {
       color: #70a8ff;
       opacity: .8;
}

.zones-empty strong {
       color: var(--text-primary, #f1f5f9);
       font-size: 14px;
}

.zones-empty span {
       max-width: 360px;
       font-size: 11px;
       line-height: 1.6;
}

.zones-empty .primary-button {
       margin-top: 6px;
}

.zones-table {
       min-width: 750px;
}

.zone-name-cell {
       display: flex;
       align-items: center;
       gap: 10px;
}

.zone-name-cell strong {
       font-size: 12px;
}

.zone-avatar {
       width: 34px;
       height: 34px;
       display: grid;
       place-items: center;
       flex-shrink: 0;
       border-radius: 10px;
       background: rgba(59, 130, 246, .12);
       color: #70a8ff;
}

.zone-fee {
       color: #4ade80;
       white-space: nowrap;
}

.zone-status {
       display: inline-flex;
       align-items: center;
       gap: 7px;
       padding: 6px 9px;
       border-radius: 30px;
       font-size: 10px;
       font-weight: 750;
}

.zone-status>span {
       width: 6px;
       height: 6px;
       border-radius: 50%;
       background: currentColor;
}

.zone-status.active {
       color: #4ade80;
       background: rgba(34, 197, 94, .12);
}

.zone-status.inactive {
       color: #fbbf24;
       background: rgba(245, 158, 11, .12);
}

.zones-footer {
       display: flex;
       justify-content: space-between;
       gap: 12px;
       padding: 15px 20px;
       border-top: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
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

.zone-modal {
       max-width: 550px;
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
       display: grid;
       place-items: center;
       flex-shrink: 0;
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

.zone-form-body {
       display: flex;
       flex-direction: column;
       gap: 17px;
       padding: 22px;
       overflow-y: auto;
}

.form-field {
       display: flex;
       flex-direction: column;
       gap: 8px;
}

.form-field label {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       font-weight: 700;
}

.form-field input {
       width: 100%;
       height: 43px;
       box-sizing: border-box;
       padding: 0 13px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .17));
       border-radius: 9px;
       outline: none;
       background: rgba(0, 0, 0, .13);
       color: var(--text-primary, #f1f5f9);
       font-family: inherit;
       font-size: 12px;
       transition: .2s ease;
}

.form-field input:focus {
       border-color: #478af6;
       box-shadow: 0 0 0 3px rgba(59, 130, 246, .1);
}

.form-field input::placeholder {
       color: #64748b;
}

.fee-input-wrapper {
       display: flex;
       align-items: center;
       gap: 9px;
       height: 43px;
       padding: 0 12px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .17));
       border-radius: 9px;
       background: rgba(0, 0, 0, .13);
}

.fee-input-wrapper:focus-within {
       border-color: #478af6;
       box-shadow: 0 0 0 3px rgba(59, 130, 246, .1);
}

.fee-input-wrapper>span {
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
       font-weight: 700;
}

.fee-input-wrapper input {
       flex: 1;
       min-width: 0;
       height: 100%;
       padding: 0;
       border: 0;
       outline: 0;
       background: transparent;
       color: var(--text-primary, #f1f5f9);
       font-size: 13px;
}

.fee-input-wrapper input:focus {
       box-shadow: none;
}

.zone-active-toggle {
       display: flex;
       align-items: center;
       gap: 12px;
       padding: 14px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
       border-radius: 10px;
       cursor: pointer;
}

.zone-active-toggle input {
       position: absolute;
       opacity: 0;
       pointer-events: none;
}

.toggle-visual {
       position: relative;
       width: 36px;
       height: 20px;
       flex-shrink: 0;
       border-radius: 20px;
       background: #475569;
       transition: .2s ease;
}

.toggle-visual::after {
       content: '';
       position: absolute;
       top: 3px;
       left: 3px;
       width: 14px;
       height: 14px;
       border-radius: 50%;
       background: white;
       transition: .2s ease;
}

.zone-active-toggle input:checked+.toggle-visual {
       background: #3478f6;
}

.zone-active-toggle input:checked+.toggle-visual::after {
       transform: translateX(16px);
}

.toggle-text {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.toggle-text strong {
       font-size: 12px;
}

.toggle-text small {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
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

/* DETALHES */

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

       .zone-stats {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }

       .delivery-tabs {
              width: 100%;
       }

       .delivery-tabs button {
              flex: 1;
              padding: 10px 8px;
              font-size: 11px;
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

       .zones-card-header {
              align-items: flex-start;
              flex-direction: column;
       }

       .zones-card-header .primary-button {
              width: 100%;
       }

       .zones-footer {
              flex-direction: column;
       }

       .modal-overlay {
              padding: 12px;
       }

       .modal-footer {
              flex-wrap: wrap;
       }

       .modal-footer>button {
              flex: 1;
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

@media (max-width: 420px) {
       .zone-stats {
              grid-template-columns: 1fr;
       }

       .page-header h1 {
              font-size: 24px;
       }

       .refresh-button {
              padding: 10px;
              font-size: 0;
       }

       .refresh-button svg {
              width: 18px;
              height: 18px;
       }
}
</style>
