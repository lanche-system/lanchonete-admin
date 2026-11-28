<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
       Search,
       RefreshCw,
       ShoppingBag,
       Clock3,
       CheckCircle2,
       Truck,
       XCircle,
       Eye,
       ChevronLeft,
       ChevronRight,
       X,
       Package,
       MapPin,
       Phone,
       UserRound,
       CreditCard,
       CalendarDays,
       Filter,
       LoaderCircle,
       AlertCircle
} from 'lucide-vue-next'

import api from '../services/api'

const orders = ref([])
const pagination = ref({
       page: 1,
       limit: 10,
       total: 0,
       totalPages: 1
})

const loading = ref(false)
const updating = ref(false)
const error = ref('')

const search = ref('')
const statusFilter = ref('')
const typeFilter = ref('')
const startDate = ref('')
const endDate = ref('')
const currentPage = ref(1)

const selectedOrder = ref(null)
const detailLoading = ref(false)
const detailError = ref('')

let searchTimeout = null

const statusOptions = [
       { value: 'PENDING', label: 'Pendente' },
       { value: 'CONFIRMED', label: 'Confirmado' },
       { value: 'PREPARING', label: 'Em preparo' },
       { value: 'READY', label: 'Pronto' },
       { value: 'OUT_FOR_DELIVERY', label: 'Saiu para entrega' },
       { value: 'COMPLETED', label: 'Concluído' },
       { value: 'CANCELLED', label: 'Cancelado' }
]

const statusLabels = {
       PENDING: 'Pendente',
       CONFIRMED: 'Confirmado',
       PREPARING: 'Em preparo',
       READY: 'Pronto',
       OUT_FOR_DELIVERY: 'Saiu para entrega',
       COMPLETED: 'Concluído',
       CANCELLED: 'Cancelado'
}

const typeLabels = {
       COUNTER: 'Balcão',
       ONLINE: 'Online'
}

const fulfillmentLabels = {
       PICKUP: 'Retirada',
       DELIVERY: 'Entrega'
}

const allowedTransitions = {
       PENDING: ['CONFIRMED', 'CANCELLED'],
       CONFIRMED: ['PREPARING', 'CANCELLED'],
       PREPARING: ['READY', 'CANCELLED'],
       READY: ['OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'],
       OUT_FOR_DELIVERY: ['COMPLETED', 'CANCELLED'],
       COMPLETED: [],
       CANCELLED: []
}

const availableTransitions = computed(() => {
       if (!selectedOrder.value) return []

       return (allowedTransitions[selectedOrder.value.status] || [])
              .map(value => statusOptions.find(option => option.value === value))
              .filter(Boolean)
})

const totalPages = computed(() => {
       return Math.max(1, pagination.value.totalPages || 1)
})

const firstItem = computed(() => {
       if (!pagination.value.total) return 0

       return (currentPage.value - 1) * pagination.value.limit + 1
})

const lastItem = computed(() => {
       return Math.min(
              currentPage.value * pagination.value.limit,
              pagination.value.total
       )
})

function formatCurrency(value) {
       const number = Number(value || 0)

       return number.toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL'
       })
}

function formatDate(value) {
       if (!value) return '—'

       const date = new Date(value)

       if (Number.isNaN(date.getTime())) return '—'

       return date.toLocaleDateString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric'
       })
}

function formatDateTime(value) {
       if (!value) return '—'

       const date = new Date(value)

       if (Number.isNaN(date.getTime())) return '—'

       return date.toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit'
       })
}

function statusLabel(status) {
       return statusLabels[status] || status || '—'
}

function statusClass(status) {
       return `status-${String(status || '').toLowerCase().replaceAll('_', '-')}`
}

function getOrderNumber(order) {
       return order.orderNumber ?? order.number ?? order.id?.slice(0, 8) ?? '—'
}

function getCustomerName(order) {
       return order.customer?.name || order.customerName || 'Cliente não identificado'
}

function getCustomerPhone(order) {
       return order.customer?.phone || order.customerPhone || 'Telefone não informado'
}

function getItemName(item) {
       return (
              item.product?.name ||
              item.productName ||
              item.name ||
              item.variant?.name ||
              'Item do pedido'
       )
}

function getItemQuantity(item) {
       return Number(item.quantity || 0)
}

function getItemPrice(item) {
       return Number(item.unitPrice ?? item.price ?? 0)
}

function getItemTotal(item) {
       return Number(item.total ?? item.subtotal ?? getItemPrice(item) * getItemQuantity(item))
}

function getPaymentLabel(payment) {
       const methods = {
              PIX: 'Pix',
              CASH: 'Dinheiro',
              CREDIT_CARD: 'Cartão de crédito',
              DEBIT_CARD: 'Cartão de débito',
              CARD: 'Cartão'
       }

       return methods[payment.method] || payment.method || 'Pagamento'
}

function getPaymentStatus(payment) {
       const statuses = {
              PENDING: 'Pendente',
              PAID: 'Pago',
              CONFIRMED: 'Confirmado',
              FAILED: 'Falhou',
              REFUNDED: 'Estornado',
              CANCELLED: 'Cancelado'
       }

       return statuses[payment.status] || payment.status || '—'
}

function getOrderAddress(order) {
       const delivery = order.delivery

       if (!delivery) return null

       const address = delivery.address || delivery.customerAddress

       if (typeof address === 'string') return address

       if (!address) return null

       return [
              address.street,
              address.number,
              address.complement,
              address.neighborhood,
              address.city
       ].filter(Boolean).join(', ')
}

async function loadOrders() {
       loading.value = true
       error.value = ''

       try {
              const params = {
                     page: currentPage.value,
                     limit: pagination.value.limit
              }

              if (search.value.trim()) params.search = search.value.trim()
              if (statusFilter.value) params.status = statusFilter.value
              if (typeFilter.value) params.type = typeFilter.value
              if (startDate.value) params.startDate = startDate.value
              if (endDate.value) params.endDate = endDate.value

              const response = await api.get('/orders', { params })

              orders.value = response.data.data || []

              pagination.value = {
                     ...pagination.value,
                     ...(response.data.pagination || {})
              }
       } catch (err) {
              error.value = err.response?.data?.message || 'Não foi possível carregar os pedidos.'
       } finally {
              loading.value = false
       }
}

function applyFilters() {
       currentPage.value = 1
       loadOrders()
}

function clearFilters() {
       search.value = ''
       statusFilter.value = ''
       typeFilter.value = ''
       startDate.value = ''
       endDate.value = ''
       currentPage.value = 1
       loadOrders()
}

function changePage(page) {
       if (page < 1 || page > totalPages.value || loading.value) return

       currentPage.value = page
       loadOrders()
}

async function openOrder(order) {
       selectedOrder.value = order
       detailError.value = ''
       detailLoading.value = true

       try {
              const response = await api.get(`/orders/${order.id}`)
              selectedOrder.value = response.data.data
       } catch (err) {
              detailError.value = err.response?.data?.message || 'Não foi possível carregar os detalhes.'
       } finally {
              detailLoading.value = false
       }
}

function closeOrder() {
       if (updating.value) return

       selectedOrder.value = null
       detailError.value = ''
}

async function updateOrderStatus(status) {
       if (!selectedOrder.value || updating.value) return

       const confirmed = window.confirm(
              `Deseja realmente alterar o pedido #${getOrderNumber(selectedOrder.value)} para "${statusLabel(status)}"?`
       )

       if (!confirmed) return

       updating.value = true
       detailError.value = ''

       try {
              const response = await api.patch(
                     `/orders/${selectedOrder.value.id}/status`,
                     { status }
              )

              if (response.data.data) {
                     selectedOrder.value = response.data.data
              } else {
                     selectedOrder.value.status = status
              }

              await loadOrders()
       } catch (err) {
              detailError.value = err.response?.data?.message || 'Não foi possível atualizar o status.'
       } finally {
              updating.value = false
       }
}

watch(search, () => {
       clearTimeout(searchTimeout)

       searchTimeout = setTimeout(() => {
              currentPage.value = 1
              loadOrders()
       }, 450)
})

onMounted(loadOrders)

onUnmounted(() => {
       clearTimeout(searchTimeout)
})
</script>

<template>
       <div class="orders-view">
              <section class="orders-welcome">
                     <div>
                            <div class="eyebrow">
                                   <ShoppingBag :size="14" />
                                   CENTRAL DE OPERAÇÕES
                            </div>

                            <h2>Pedidos <span>da lanchonete</span></h2>
                            <p>Acompanhe, organize e gerencie todos os pedidos.</p>
                     </div>

                     <button class="orders-refresh" :disabled="loading" @click="loadOrders">
                            <RefreshCw :size="16" :class="{ spinning: loading }" />
                            Atualizar
                     </button>
              </section>

              <section class="orders-stats">
                     <article class="glass-card orders-stat">
                            <div class="orders-stat__icon tone-blue">
                                   <ShoppingBag :size="19" />
                            </div>
                            <div>
                                   <span>Total encontrado</span>
                                   <strong>{{ pagination.total }}</strong>
                            </div>
                     </article>

                     <article class="glass-card orders-stat">
                            <div class="orders-stat__icon tone-orange">
                                   <Clock3 :size="19" />
                            </div>
                            <div>
                                   <span>Página atual</span>
                                   <strong>{{ currentPage }} / {{ totalPages }}</strong>
                            </div>
                     </article>

                     <article class="glass-card orders-stat">
                            <div class="orders-stat__icon tone-purple">
                                   <Filter :size="19" />
                            </div>
                            <div>
                                   <span>Pedidos exibidos</span>
                                   <strong>{{ orders.length }}</strong>
                            </div>
                     </article>
              </section>

              <section class="glass-card orders-toolbar">
                     <div class="orders-search">
                            <Search :size="17" />
                            <input v-model="search" type="text"
                                   placeholder="Buscar por número, cliente ou telefone..." />
                     </div>

                     <div class="orders-filters">
                            <select v-model="statusFilter" @change="applyFilters">
                                   <option value="">Todos os status</option>
                                   <option v-for="status in statusOptions" :key="status.value" :value="status.value">
                                          {{ status.label }}
                                   </option>
                            </select>

                            <select v-model="typeFilter" @change="applyFilters">
                                   <option value="">Todos os tipos</option>
                                   <option value="COUNTER">Balcão</option>
                                   <option value="ONLINE">Online</option>
                            </select>

                            <input v-model="startDate" type="date" aria-label="Data inicial" @change="applyFilters" />

                            <input v-model="endDate" type="date" aria-label="Data final" @change="applyFilters" />

                            <button class="orders-clear" @click="clearFilters" title="Limpar filtros">
                                   <X :size="16" />
                            </button>
                     </div>
              </section>

              <div v-if="error" class="orders-error">
                     <AlertCircle :size="17" />
                     {{ error }}
                     <button @click="loadOrders">Tentar novamente</button>
              </div>

              <section class="glass-card orders-table-card">
                     <div class="orders-table-heading">
                            <div>
                                   <h3>Todos os pedidos</h3>
                                   <p>Pedidos registrados no sistema</p>
                            </div>

                            <span class="orders-count">
                                   {{ pagination.total }} registros
                            </span>
                     </div>

                     <div class="orders-table-wrapper">
                            <table class="orders-table">
                                   <thead>
                                          <tr>
                                                 <th>Pedido</th>
                                                 <th>Cliente</th>
                                                 <th>Data</th>
                                                 <th>Tipo</th>
                                                 <th>Valor</th>
                                                 <th>Status</th>
                                                 <th></th>
                                          </tr>
                                   </thead>

                                   <tbody>
                                          <tr v-if="loading">
                                                 <td colspan="7" class="orders-loading">
                                                        <LoaderCircle :size="22" class="spinning" />
                                                        Carregando pedidos...
                                                 </td>
                                          </tr>

                                          <tr v-else-if="!orders.length">
                                                 <td colspan="7">
                                                        <div class="orders-empty">
                                                               <div class="empty-panel__icon">
                                                                      <ShoppingBag :size="21" />
                                                               </div>
                                                               <strong>Nenhum pedido encontrado</strong>
                                                               <span>Experimente alterar os filtros da busca.</span>
                                                        </div>
                                                 </td>
                                          </tr>

                                          <tr v-for="order in orders" :key="order.id">
                                                 <td>
                                                        <strong class="order-number">#{{ getOrderNumber(order)
                                                               }}</strong>
                                                        <span class="table-subtitle">{{ order.items?.length || 0 }}
                                                               itens</span>
                                                 </td>

                                                 <td>
                                                        <strong>{{ getCustomerName(order) }}</strong>
                                                        <span class="table-subtitle">{{ getCustomerPhone(order)
                                                               }}</span>
                                                 </td>

                                                 <td>{{ formatDateTime(order.createdAt) }}</td>

                                                 <td>
                                                        <span class="order-type">
                                                               {{ typeLabels[order.type] || order.type || '—' }}
                                                        </span>
                                                 </td>

                                                 <td>
                                                        <strong>{{ formatCurrency(order.total) }}</strong>
                                                 </td>

                                                 <td>
                                                        <span class="order-status" :class="statusClass(order.status)">
                                                               {{ statusLabel(order.status) }}
                                                        </span>
                                                 </td>

                                                 <td>
                                                        <button class="orders-view-button" title="Ver pedido"
                                                               @click="openOrder(order)">
                                                               <Eye :size="16" />
                                                        </button>
                                                 </td>
                                          </tr>
                                   </tbody>
                            </table>
                     </div>

                     <footer class="orders-pagination">
                            <span>
                                   Mostrando {{ firstItem }}–{{ lastItem }} de {{ pagination.total }}
                            </span>

                            <div>
                                   <button :disabled="currentPage <= 1 || loading" @click="changePage(currentPage - 1)">
                                          <ChevronLeft :size="16" />
                                   </button>

                                   <strong>{{ currentPage }}</strong>

                                   <button :disabled="currentPage >= totalPages || loading"
                                          @click="changePage(currentPage + 1)">
                                          <ChevronRight :size="16" />
                                   </button>
                            </div>
                     </footer>
              </section>

              <!-- DETALHES DO PEDIDO -->
              <Teleport to="body">
                     <div v-if="selectedOrder" class="order-modal-overlay" @click.self="closeOrder"
                            @keydown.esc="closeOrder">
                            <section class="order-modal">
                                   <header class="order-modal__header">
                                          <div>
                                                 <span class="eyebrow">DETALHES DO PEDIDO</span>
                                                 <h2>Pedido #{{ getOrderNumber(selectedOrder) }}</h2>
                                                 <p>{{ formatDateTime(selectedOrder.createdAt) }}</p>
                                          </div>

                                          <button class="orders-view-button" @click="closeOrder">
                                                 <X :size="19" />
                                          </button>
                                   </header>

                                   <div v-if="detailLoading" class="order-modal-loading">
                                          <LoaderCircle :size="25" class="spinning" />
                                          Carregando detalhes...
                                   </div>

                                   <template v-else>
                                          <div v-if="detailError" class="orders-error">
                                                 <AlertCircle :size="16" />
                                                 {{ detailError }}
                                          </div>

                                          <div class="order-modal__body">
                                                 <div class="order-detail-status">
                                                        <span class="order-status"
                                                               :class="statusClass(selectedOrder.status)">
                                                               {{ statusLabel(selectedOrder.status) }}
                                                        </span>

                                                        <strong>{{ formatCurrency(selectedOrder.total) }}</strong>
                                                 </div>

                                                 <section class="order-detail-section">
                                                        <h3>
                                                               <UserRound :size="16" /> Cliente
                                                        </h3>

                                                        <div class="order-detail-info">
                                                               <strong>{{ getCustomerName(selectedOrder) }}</strong>
                                                               <span>
                                                                      <Phone :size="13" /> {{
                                                                      getCustomerPhone(selectedOrder) }}
                                                               </span>
                                                        </div>
                                                 </section>

                                                 <section class="order-detail-section">
                                                        <h3>
                                                               <Package :size="16" /> Itens do pedido
                                                        </h3>

                                                        <div v-for="(item, index) in selectedOrder.items || []"
                                                               :key="item.id || index" class="order-item">
                                                               <div>
                                                                      <strong>{{ getItemQuantity(item) }}x {{
                                                                             getItemName(item) }}</strong>
                                                                      <span v-if="item.variant?.name">{{
                                                                             item.variant.name }}</span>
                                                                      <span v-if="item.notes">{{ item.notes }}</span>
                                                               </div>

                                                               <strong>{{ formatCurrency(getItemTotal(item)) }}</strong>
                                                        </div>
                                                 </section>

                                                 <section class="order-detail-section">
                                                        <h3>
                                                               <CreditCard :size="16" /> Resumo financeiro
                                                        </h3>

                                                        <div class="order-total-line">
                                                               <span>Subtotal</span>
                                                               <strong>{{ formatCurrency(selectedOrder.subtotal)
                                                                      }}</strong>
                                                        </div>

                                                        <div class="order-total-line">
                                                               <span>Taxa de entrega</span>
                                                               <strong>{{ formatCurrency(selectedOrder.deliveryFee)
                                                                      }}</strong>
                                                        </div>

                                                        <div class="order-total-line order-total-line--final">
                                                               <span>Total</span>
                                                               <strong>{{ formatCurrency(selectedOrder.total)
                                                                      }}</strong>
                                                        </div>

                                                        <div v-for="payment in selectedOrder.payments || []"
                                                               :key="payment.id" class="order-payment">
                                                               <span>{{ getPaymentLabel(payment) }}</span>
                                                               <strong>{{ formatCurrency(payment.amount) }}</strong>
                                                               <small>{{ getPaymentStatus(payment) }}</small>
                                                        </div>
                                                 </section>

                                                 <section v-if="selectedOrder.delivery || selectedOrder.fulfillment"
                                                        class="order-detail-section">
                                                        <h3>
                                                               <MapPin :size="16" /> Entrega / retirada
                                                        </h3>

                                                        <div class="order-detail-info">
                                                               <strong>
                                                                      {{ fulfillmentLabels[selectedOrder.fulfillment] ||
                                                                      selectedOrder.fulfillment || '—' }}
                                                               </strong>

                                                               <span v-if="getOrderAddress(selectedOrder)">
                                                                      {{ getOrderAddress(selectedOrder) }}
                                                               </span>

                                                               <span v-if="selectedOrder.delivery?.neighborhood">
                                                                      Bairro: {{ selectedOrder.delivery.neighborhood }}
                                                               </span>
                                                        </div>
                                                 </section>

                                                 <section class="order-detail-section">
                                                        <h3>
                                                               <CalendarDays :size="16" /> Informações
                                                        </h3>

                                                        <div class="order-total-line">
                                                               <span>Tipo</span>
                                                               <strong>{{ typeLabels[selectedOrder.type] ||
                                                                      selectedOrder.type }}</strong>
                                                        </div>

                                                        <div class="order-total-line">
                                                               <span>Última atualização</span>
                                                               <strong>{{ formatDateTime(selectedOrder.updatedAt)
                                                                      }}</strong>
                                                        </div>

                                                        <div v-if="selectedOrder.notes" class="order-notes">
                                                               {{ selectedOrder.notes }}
                                                        </div>
                                                 </section>
                                          </div>

                                          <footer class="order-modal__footer">
                                                 <span>Atualizar status</span>

                                                 <div v-if="availableTransitions.length">
                                                        <button v-for="transition in availableTransitions"
                                                               :key="transition.value" class="order-transition-button"
                                                               :class="{ 'order-transition-button--danger': transition.value === 'CANCELLED' }"
                                                               :disabled="updating"
                                                               @click="updateOrderStatus(transition.value)">
                                                               <LoaderCircle v-if="updating" :size="14"
                                                                      class="spinning" />
                                                               <component v-else :is="transition.value === 'CANCELLED'
                                                                      ? XCircle
                                                                      : transition.value === 'COMPLETED'
                                                                             ? CheckCircle2
                                                                             : transition.value === 'OUT_FOR_DELIVERY'
                                                                                    ? Truck
                                                                                    : Clock3" :size="14" />
                                                               {{ transition.label }}
                                                        </button>
                                                 </div>

                                                 <p v-else class="order-terminal-status">
                                                        Este pedido não possui novas transições disponíveis.
                                                 </p>
                                          </footer>
                                   </template>
                            </section>
                     </div>
              </Teleport>
       </div>
</template>
