<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import Swal from 'sweetalert2'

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

// ==========================================
// ESTADO
// ==========================================

const orders = ref([])

const pagination = ref({
       page: 1,
       limit: 10,
       total: 0,
       totalPages: 1
})

const loading = ref(false)
const updating = ref(false)
const confirmingPaymentId = ref(null)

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

// ==========================================
// CONFIGURAÇÕES
// ==========================================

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
       ONLINE: 'Online',
       WHATSAPP: 'WhatsApp'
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

// ==========================================
// COMPUTED
// ==========================================

const availableTransitions = computed(() => {
       if (!selectedOrder.value) return []

       return (allowedTransitions[selectedOrder.value.status] || [])
              .map(value => statusOptions.find(option => option.value === value))
              .filter(Boolean)
})

const pendingPayments = computed(() => {
       return (selectedOrder.value?.payments || []).filter(
              payment => String(payment.status).toUpperCase() === 'PENDING'
       )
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

// ==========================================
// FORMATAÇÃO
// ==========================================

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

function escapeHtml(value) {
       return String(value ?? '').replace(/[&<>"']/g, character => {
              const entities = {
                     '&': '&amp;',
                     '<': '&lt;',
                     '>': '&gt;',
                     '"': '&quot;',
                     "'": '&#039;'
              }

              return entities[character]
       })
}

// ==========================================
// STATUS
// ==========================================

function statusLabel(status) {
       return statusLabels[status] || status || '—'
}

function statusClass(status) {
       return `status-${String(status || '').toLowerCase().replaceAll('_', '-')}`
}

function getPaymentStatus(payment) {
       const statuses = {
              PENDING: 'Pendente',
              PAID: 'Pago',
              CONFIRMED: 'Confirmado',
              REJECTED: 'Rejeitado',
              FAILED: 'Falhou',
              REFUNDED: 'Estornado',
              PARTIALLY_REFUNDED: 'Parcialmente estornado',
              CANCELLED: 'Cancelado'
       }

       return statuses[String(payment.status || '').toUpperCase()] ||
              payment.status ||
              '—'
}

function getPaymentStatusClass(payment) {
       return `payment-status-${String(payment.status || '')
              .toLowerCase()
              .replaceAll('_', '-')}`
}

// ==========================================
// RESUMO DE PAGAMENTO NA LISTAGEM
// ==========================================

function getOrderPaymentSummary(order) {
       const payments = Array.isArray(order?.payments)
              ? order.payments
              : null

       if (payments === null) {
              return {
                     label: 'Não carregado',
                     class: 'order-payment-unknown'
              }
       }

       if (!payments.length) {
              return {
                     label: 'Sem pagamento',
                     class: 'order-payment-empty'
              }
       }

       if (order.status === 'CANCELLED') {
              return {
                     label: 'Cancelado',
                     class: 'order-payment-cancelled'
              }
       }

       const statuses = payments.map(payment =>
              String(payment.status || '').toUpperCase()
       )

       const paid = statuses.filter(status =>
              ['PAID', 'CONFIRMED'].includes(status)
       ).length

       const pending = statuses.filter(status =>
              status === 'PENDING'
       ).length

       const refunded = statuses.filter(status =>
              ['REFUNDED', 'PARTIALLY_REFUNDED'].includes(status)
       ).length

       const failed = statuses.filter(status =>
              ['FAILED', 'REJECTED', 'CANCELLED'].includes(status)
       ).length

       if (refunded > 0) {
              const allRefunded = statuses.every(status =>
                     status === 'REFUNDED'
              )

              return {
                     label: allRefunded ? 'Estornado' : 'Parcial',
                     class: allRefunded
                            ? 'order-payment-refunded'
                            : 'order-payment-partial'
              }
       }

       if (pending > 0 && paid > 0) {
              return {
                     label: 'Parcial',
                     class: 'order-payment-partial'
              }
       }

       if (pending > 0) {
              return {
                     label: 'Pendente',
                     class: 'order-payment-pending'
              }
       }

       if (paid === payments.length) {
              return {
                     label: 'Pago',
                     class: 'order-payment-paid'
              }
       }

       if (failed === payments.length) {
              return {
                     label: 'Não recebido',
                     class: 'order-payment-failed'
              }
       }

       if (paid > 0) {
              return {
                     label: 'Parcial',
                     class: 'order-payment-partial'
              }
       }

       return {
              label: 'Verificar',
              class: 'order-payment-unknown'
       }
}

// ==========================================
// PEDIDOS E PAGAMENTOS PENDENTES
// ==========================================

function getPendingOrderPayments(order) {
       if (!Array.isArray(order?.payments)) return []

       if (order.status === 'CANCELLED') return []

       return order.payments.filter(payment =>
              String(payment.status || '').toUpperCase() === 'PENDING'
       )
}

function getOrderNumber(order) {
       return order.orderNumber ??
              order.number ??
              order.id?.slice(0, 8) ??
              '—'
}

function getCustomerName(order) {
       return order.customer?.name ||
              order.customerName ||
              'Cliente não identificado'
}

function getCustomerPhone(order) {
       return order.customer?.phone ||
              order.customerPhone ||
              'Telefone não informado'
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
       return Number(
              item.total ??
              item.subtotal ??
              getItemPrice(item) * getItemQuantity(item)
       )
}

function getOrderAddress(order) {
       const delivery = order.delivery

       if (!delivery) return null

       const address = order.address ||
              order.deliveryAddress ||
              delivery.address ||
              delivery.customerAddress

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

// ==========================================
// PAGAMENTOS
// ==========================================

function getPaymentLabel(payment) {
       const methods = {
              PIX: 'Pix',
              CASH: 'Dinheiro',
              CREDIT_CARD: 'Cartão de crédito',
              DEBIT_CARD: 'Cartão de débito',
              CARD: 'Cartão',
              OTHER: 'Outro'
       }

       return methods[payment.method] || payment.method || 'Pagamento'
}

function canConfirmPayment(payment, order = selectedOrder.value) {
       return (
              String(payment?.status || '').toUpperCase() === 'PENDING' &&
              order?.status !== 'CANCELLED' &&
              Boolean(payment?.id)
       )
}

// ==========================================
// CONFIRMAR PAGAMENTO
// ==========================================

const paymentAlertClass = {
       popup: 'payment-swal-popup',
       title: 'payment-swal-title',
       htmlContainer: 'payment-swal-content',
       confirmButton: 'payment-swal-confirm',
       cancelButton: 'payment-swal-cancel'
}

async function confirmPayment(payment, order = selectedOrder.value) {
       if (
              !payment?.id ||
              !canConfirmPayment(payment, order) ||
              confirmingPaymentId.value !== null
       ) {
              return
       }

       let cashReceivedByDeliveryPerson = false

       if (payment.method === 'CASH') {
              let selectedReceiver = null

              const result = await Swal.fire({
                     title: 'Quem recebeu o dinheiro?',

                     html: `
                            <p class="payment-swal-subtitle">
                                   Identifique onde o valor foi recebido para registrar
                                   corretamente a movimentação financeira.
                            </p>

                            <div class="payment-receiver-options">

                                   <button
                                          type="button"
                                          class="payment-receiver-option"
                                          data-value="CAIXA"
                                   >
                                          <span class="payment-receiver-icon">▣</span>
                                          <strong>Recebido no caixa</strong>
                                          <small>
                                                 O pagamento foi recebido diretamente
                                                 no caixa da lanchonete.
                                          </small>
                                   </button>

                                   <button
                                          type="button"
                                          class="payment-receiver-option"
                                          data-value="ENTREGADOR"
                                   >
                                          <span class="payment-receiver-icon">➜</span>
                                          <strong>Recebido pelo entregador</strong>
                                          <small>
                                                 O entregador recebeu o dinheiro
                                                 durante a entrega.
                                          </small>
                                   </button>

                            </div>
                     `,

                     showCancelButton: true,
                     confirmButtonText: 'Confirmar recebimento',
                     cancelButtonText: 'Voltar',
                     reverseButtons: true,
                     focusConfirm: false,

                     customClass: paymentAlertClass,
                     buttonsStyling: false,

                     didOpen: () => {
                            const popup = Swal.getPopup()

                            const options = popup.querySelectorAll(
                                   '.payment-receiver-option'
                            )

                            options.forEach(option => {
                                   option.addEventListener('click', () => {
                                          options.forEach(item => {
                                                 item.classList.remove('is-selected')
                                          })

                                          option.classList.add('is-selected')

                                          selectedReceiver = option.dataset.value

                                          Swal.resetValidationMessage()
                                   })
                            })
                     },

                     preConfirm: () => {
                            if (!selectedReceiver) {
                                   Swal.showValidationMessage(
                                          'Selecione quem recebeu o dinheiro.'
                                   )

                                   return false
                            }

                            return selectedReceiver === 'ENTREGADOR'
                     }
              })

              if (!result.isConfirmed) return

              cashReceivedByDeliveryPerson = result.value

       } else {
              const result = await Swal.fire({
                     title: 'Confirmar pagamento?',

                     html: `
                            <div class="payment-swal-details">
                                   <span>Valor do pagamento</span>
                                   <strong>${formatCurrency(payment.amount)}</strong>
                                   <small>${escapeHtml(getPaymentLabel(payment))}</small>
                            </div>

                            <p class="payment-swal-warning">
                                   Confirme somente se o pagamento foi realmente
                                   recebido ou aprovado.
                            </p>
                     `,

                     icon: 'question',

                     showCancelButton: true,
                     confirmButtonText: 'Sim, confirmar',
                     cancelButtonText: 'Cancelar',
                     reverseButtons: true,

                     customClass: paymentAlertClass,
                     buttonsStyling: false
              })

              if (!result.isConfirmed) return
       }

       confirmingPaymentId.value = payment.id
       detailError.value = ''

       try {
              await api.patch(`/payments/${payment.id}/confirm`, {
                     cashReceivedByDeliveryPerson
              })

              // Se o modal do mesmo pedido estiver aberto,
              // atualiza os detalhes sem precisar fechá-lo.
              if (selectedOrder.value?.id === order?.id) {
                     const response = await api.get(`/orders/${order.id}`)

                     selectedOrder.value = response.data.data
              }

              // Atualiza a listagem nos dois cenários:
              // confirmação rápida ou confirmação pelo modal.
              await loadOrders()

              await Swal.fire({
                     title: 'Pagamento confirmado!',
                     text: 'O recebimento foi registrado no financeiro.',
                     icon: 'success',
                     confirmButtonText: 'Continuar',
                     customClass: paymentAlertClass,
                     buttonsStyling: false
              })

       } catch (err) {
              console.error('[ORDERS] Erro ao confirmar pagamento:', err)

              const message =
                     err.response?.data?.message ||
                     'Não foi possível confirmar o pagamento.'

              if (selectedOrder.value?.id === order?.id) {
                     detailError.value = message
              }

              await Swal.fire({
                     title: 'Erro ao confirmar',
                     text: message,
                     icon: 'error',
                     confirmButtonText: 'Entendi',
                     customClass: paymentAlertClass,
                     buttonsStyling: false
              })

       } finally {
              confirmingPaymentId.value = null
       }
}

// ==========================================
// CARREGAMENTO
// ==========================================

async function loadOrders() {
       loading.value = true
       error.value = ''

       try {
              const params = {
                     page: currentPage.value,
                     limit: pagination.value.limit
              }

              if (search.value.trim()) {
                     params.search = search.value.trim()
              }

              if (statusFilter.value) {
                     params.status = statusFilter.value
              }

              if (typeFilter.value) {
                     params.type = typeFilter.value
              }

              if (startDate.value) {
                     params.startDate = startDate.value
              }

              if (endDate.value) {
                     params.endDate = endDate.value
              }

              const response = await api.get('/orders', { params })

              orders.value = response.data.data || []

              pagination.value = {
                     ...pagination.value,
                     ...(response.data.pagination || {})
              }

       } catch (err) {
              error.value =
                     err.response?.data?.message ||
                     'Não foi possível carregar os pedidos.'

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

// ==========================================
// DETALHES DO PEDIDO
// ==========================================

async function openOrder(order) {
       if (!order?.id) return

       selectedOrder.value = order
       detailError.value = ''
       detailLoading.value = true

       try {
              const response = await api.get(`/orders/${order.id}`)

              selectedOrder.value = response.data.data

       } catch (err) {
              detailError.value =
                     err.response?.data?.message ||
                     'Não foi possível carregar os detalhes.'

       } finally {
              detailLoading.value = false
       }
}

function closeOrder() {
       if (updating.value || confirmingPaymentId.value !== null) return

       selectedOrder.value = null
       detailError.value = ''
}

// ==========================================
// ATUALIZAÇÃO DE STATUS
// ==========================================

async function updateOrderStatus(status) {
       if (!selectedOrder.value || updating.value) return

       const result = await Swal.fire({
              title: 'Alterar status do pedido?',
              text: `Deseja alterar o pedido #${getOrderNumber(selectedOrder.value)} para "${statusLabel(status)}"?`,
              icon: status === 'CANCELLED' ? 'warning' : 'question',

              showCancelButton: true,
              confirmButtonText: 'Sim, alterar',
              cancelButtonText: 'Voltar',
              reverseButtons: true,

              customClass: paymentAlertClass,
              buttonsStyling: false
       })

       if (!result.isConfirmed) return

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

              await openOrder(selectedOrder.value)

              await loadOrders()

              await Swal.fire({
                     title: 'Status atualizado!',
                     text: 'O pedido foi atualizado com sucesso.',
                     icon: 'success',
                     confirmButtonText: 'Continuar',
                     customClass: paymentAlertClass,
                     buttonsStyling: false
              })

       } catch (err) {
              detailError.value =
                     err.response?.data?.message ||
                     'Não foi possível atualizar o status.'

              await Swal.fire({
                     title: 'Erro ao atualizar',
                     text: detailError.value,
                     icon: 'error',
                     confirmButtonText: 'Entendi',
                     customClass: paymentAlertClass,
                     buttonsStyling: false
              })

       } finally {
              updating.value = false
       }
}

// ==========================================
// BUSCA AUTOMÁTICA
// ==========================================

watch(search, () => {
       clearTimeout(searchTimeout)

       searchTimeout = setTimeout(() => {
              currentPage.value = 1
              loadOrders()
       }, 450)
})

// ==========================================
// CICLO DE VIDA
// ==========================================

onMounted(loadOrders)

onUnmounted(() => {
       clearTimeout(searchTimeout)
})
</script>

<template>
       <div class="orders-view">

              <!-- CABEÇALHO -->

              <section class="orders-welcome">
                     <div>
                            <div class="eyebrow">
                                   <ShoppingBag :size="14" />
                                   CENTRAL DE OPERAÇÕES
                            </div>

                            <h2>Pedidos <span>da lanchonete</span></h2>

                            <p>
                                   Acompanhe, organize e gerencie todos os pedidos.
                            </p>
                     </div>

                     <button
                            class="orders-refresh"
                            :disabled="loading"
                            @click="loadOrders"
                     >
                            <RefreshCw
                                   :size="16"
                                   :class="{ spinning: loading }"
                            />
                            Atualizar
                     </button>
              </section>

              <!-- INDICADORES -->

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

              <!-- FILTROS -->

              <section class="glass-card orders-toolbar">

                     <div class="orders-search">
                            <Search :size="17" />

                            <input
                                   v-model="search"
                                   type="text"
                                   placeholder="Buscar por número, cliente ou telefone..."
                            />
                     </div>

                     <div class="orders-filters">

                            <select
                                   v-model="statusFilter"
                                   @change="applyFilters"
                            >
                                   <option value="">Todos os status</option>

                                   <option
                                          v-for="status in statusOptions"
                                          :key="status.value"
                                          :value="status.value"
                                   >
                                          {{ status.label }}
                                   </option>
                            </select>

                            <select
                                   v-model="typeFilter"
                                   @change="applyFilters"
                            >
                                   <option value="">Todos os tipos</option>
                                   <option value="COUNTER">Balcão</option>
                                   <option value="ONLINE">Online</option>
                            </select>

                            <input
                                   v-model="startDate"
                                   type="date"
                                   aria-label="Data inicial"
                                   @change="applyFilters"
                            />

                            <input
                                   v-model="endDate"
                                   type="date"
                                   aria-label="Data final"
                                   @change="applyFilters"
                            />

                            <button
                                   class="orders-clear"
                                   title="Limpar filtros"
                                   @click="clearFilters"
                            >
                                   <X :size="16" />
                            </button>

                     </div>
              </section>

              <!-- ERRO -->

              <div v-if="error" class="orders-error">
                     <AlertCircle :size="17" />
                     {{ error }}

                     <button @click="loadOrders">
                            Tentar novamente
                     </button>
              </div>

              <!-- TABELA -->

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
                                                 <th>Pagamento</th>
                                                 <th>Status</th>
                                                 <th>Ações</th>
                                          </tr>
                                   </thead>

                                   <tbody>

                                          <tr v-if="loading">
                                                 <td colspan="8" class="orders-loading">
                                                        <LoaderCircle
                                                               :size="22"
                                                               class="spinning"
                                                        />
                                                        Carregando pedidos...
                                                 </td>
                                          </tr>

                                          <tr v-else-if="!orders.length">
                                                 <td colspan="8">
                                                        <div class="orders-empty">
                                                               <div class="empty-panel__icon">
                                                                      <ShoppingBag :size="21" />
                                                               </div>

                                                               <strong>
                                                                      Nenhum pedido encontrado
                                                               </strong>

                                                               <span>
                                                                      Experimente alterar os filtros da busca.
                                                               </span>
                                                        </div>
                                                 </td>
                                          </tr>

                                          <tr
                                                 v-for="order in orders"
                                                 :key="order.id"
                                          >

                                                 <td>
                                                        <strong class="order-number">
                                                               #{{ getOrderNumber(order) }}
                                                        </strong>

                                                        <span class="table-subtitle">
                                                               {{ order.items?.length || 0 }} itens
                                                        </span>
                                                 </td>

                                                 <td>
                                                        <strong>
                                                               {{ getCustomerName(order) }}
                                                        </strong>

                                                        <span class="table-subtitle">
                                                               {{ getCustomerPhone(order) }}
                                                        </span>
                                                 </td>

                                                 <td>
                                                        {{ formatDateTime(order.createdAt) }}
                                                 </td>

                                                 <td>
                                                        <span class="order-type">
                                                               {{ typeLabels[order.type] || order.type || '—' }}
                                                        </span>
                                                 </td>

                                                 <td>
                                                        <strong>
                                                               {{ formatCurrency(order.total) }}
                                                        </strong>
                                                 </td>

                                                 <!-- STATUS DO PAGAMENTO -->

                                                 <td>
                                                        <span
                                                               class="order-payment-badge"
                                                               :class="getOrderPaymentSummary(order).class"
                                                        >
                                                               <span class="order-payment-dot"></span>

                                                               {{ getOrderPaymentSummary(order).label }}
                                                        </span>
                                                 </td>

                                                 <!-- STATUS DO PEDIDO -->

                                                 <td>
                                                        <span
                                                               class="order-status"
                                                               :class="statusClass(order.status)"
                                                        >
                                                               {{ statusLabel(order.status) }}
                                                        </span>
                                                 </td>

                                                 <!-- AÇÕES -->

                                                 <td>
                                                        <div class="order-actions">

                                                               <!-- CONFIRMAR PAGAMENTO SEM ABRIR O PEDIDO -->

                                                               <button
                                                                      v-if="getPendingOrderPayments(order).length"
                                                                      class="orders-confirm-button"
                                                                      type="button"
                                                                      title="Confirmar pagamento pendente"
                                                                      :disabled="confirmingPaymentId !== null"
                                                                      @click="confirmPayment(
                                                                             getPendingOrderPayments(order)[0],
                                                                             order
                                                                      )"
                                                               >

                                                                      <LoaderCircle
                                                                             v-if="confirmingPaymentId === getPendingOrderPayments(order)[0]?.id"
                                                                             :size="15"
                                                                             class="spinning"
                                                                      />

                                                                      <CheckCircle2
                                                                             v-else
                                                                             :size="16"
                                                                      />

                                                               </button>

                                                               <!-- VISUALIZAR PEDIDO -->

                                                               <button
                                                                      class="orders-view-button"
                                                                      type="button"
                                                                      title="Ver detalhes do pedido"
                                                                      @click="openOrder(order)"
                                                               >
                                                                      <Eye :size="16" />
                                                               </button>

                                                        </div>
                                                 </td>

                                          </tr>

                                   </tbody>
                            </table>

                     </div>

                     <!-- PAGINAÇÃO -->

                     <footer class="orders-pagination">

                            <span>
                                   Mostrando {{ firstItem }}–{{ lastItem }}
                                   de {{ pagination.total }}
                            </span>

                            <div>
                                   <button
                                          :disabled="currentPage <= 1 || loading"
                                          @click="changePage(currentPage - 1)"
                                   >
                                          <ChevronLeft :size="16" />
                                   </button>

                                   <strong>{{ currentPage }}</strong>

                                   <button
                                          :disabled="currentPage >= totalPages || loading"
                                          @click="changePage(currentPage + 1)"
                                   >
                                          <ChevronRight :size="16" />
                                   </button>
                            </div>

                     </footer>

              </section>

              <!-- MODAL DE DETALHES -->

              <Teleport to="body">

                     <div
                            v-if="selectedOrder"
                            class="order-modal-overlay"
                            @click.self="closeOrder"
                            @keydown.esc="closeOrder"
                     >

                            <section class="order-modal">

                                   <header class="order-modal__header">

                                          <div>
                                                 <span class="eyebrow">
                                                        DETALHES DO PEDIDO
                                                 </span>

                                                 <h2>
                                                        Pedido #{{ getOrderNumber(selectedOrder) }}
                                                 </h2>

                                                 <p>
                                                        {{ formatDateTime(selectedOrder.createdAt) }}
                                                 </p>
                                          </div>

                                          <button
                                                 class="orders-view-button"
                                                 @click="closeOrder"
                                          >
                                                 <X :size="19" />
                                          </button>

                                   </header>

                                   <div
                                          v-if="detailLoading"
                                          class="order-modal-loading"
                                   >
                                          <LoaderCircle
                                                 :size="25"
                                                 class="spinning"
                                          />
                                          Carregando detalhes...
                                   </div>

                                   <template v-else>

                                          <div
                                                 v-if="detailError"
                                                 class="orders-error"
                                          >
                                                 <AlertCircle :size="16" />
                                                 {{ detailError }}
                                          </div>

                                          <div class="order-modal__body">

                                                 <!-- RESUMO -->

                                                 <div class="order-detail-status">

                                                        <span
                                                               class="order-status"
                                                               :class="statusClass(selectedOrder.status)"
                                                        >
                                                               {{ statusLabel(selectedOrder.status) }}
                                                        </span>

                                                        <strong>
                                                               {{ formatCurrency(selectedOrder.total) }}
                                                        </strong>

                                                 </div>

                                                 <!-- CLIENTE -->

                                                 <section class="order-detail-section">

                                                        <h3>
                                                               <UserRound :size="16" />
                                                               Cliente
                                                        </h3>

                                                        <div class="order-detail-info">

                                                               <strong>
                                                                      {{ getCustomerName(selectedOrder) }}
                                                               </strong>

                                                               <span>
                                                                      <Phone :size="13" />
                                                                      {{ getCustomerPhone(selectedOrder) }}
                                                               </span>

                                                        </div>

                                                 </section>

                                                 <!-- ITENS -->

                                                 <section class="order-detail-section">

                                                        <h3>
                                                               <Package :size="16" />
                                                               Itens do pedido
                                                        </h3>

                                                        <div
                                                               v-for="(item, index) in selectedOrder.items || []"
                                                               :key="item.id || index"
                                                               class="order-item"
                                                        >

                                                               <div>
                                                                      <strong>
                                                                             {{ getItemQuantity(item) }}x
                                                                             {{ getItemName(item) }}
                                                                      </strong>

                                                                      <span v-if="item.variant?.name">
                                                                             {{ item.variant.name }}
                                                                      </span>

                                                                      <span v-if="item.observations || item.notes">
                                                                             {{ item.observations || item.notes }}
                                                                      </span>
                                                               </div>

                                                               <strong>
                                                                      {{ formatCurrency(getItemTotal(item)) }}
                                                               </strong>

                                                        </div>

                                                 </section>

                                                 <!-- FINANCEIRO -->

                                                 <section class="order-detail-section payment-glass-section">

                                                        <div class="payment-section-heading">

                                                               <div class="payment-heading-icon">
                                                                      <CreditCard :size="17" />
                                                               </div>

                                                               <div>
                                                                      <h3>Resumo financeiro</h3>
                                                                      <span>Valores e recebimentos do pedido</span>
                                                               </div>

                                                        </div>

                                                        <div class="payment-total-card">

                                                               <div class="payment-total-row">
                                                                      <span>Subtotal</span>

                                                                      <strong>
                                                                             {{ formatCurrency(selectedOrder.subtotal) }}
                                                                      </strong>
                                                               </div>

                                                               <div class="payment-total-row">
                                                                      <span>Taxa de entrega</span>

                                                                      <strong>
                                                                             {{ formatCurrency(selectedOrder.deliveryFee) }}
                                                                      </strong>
                                                               </div>

                                                               <div class="payment-total-divider"></div>

                                                               <div class="payment-total-final">
                                                                      <span>Total do pedido</span>

                                                                      <strong>
                                                                             {{ formatCurrency(selectedOrder.total) }}
                                                                      </strong>
                                                               </div>

                                                        </div>

                                                        <div
                                                               v-if="pendingPayments.length"
                                                               class="payment-pending-warning"
                                                        >

                                                               <div class="payment-warning-icon">
                                                                      <AlertCircle :size="17" />
                                                               </div>

                                                               <div>
                                                                      <strong>Recebimento pendente</strong>

                                                                      <span>
                                                                             {{ pendingPayments.length }}
                                                                             pagamento(s) aguardando confirmação.
                                                                             A receita ainda não foi registrada no
                                                                             financeiro.
                                                                      </span>
                                                               </div>

                                                        </div>

                                                        <div class="payment-list-heading">

                                                               <strong>Pagamentos registrados</strong>

                                                               <span>
                                                                      {{ selectedOrder.payments?.length || 0 }}
                                                                      {{
                                                                             selectedOrder.payments?.length === 1
                                                                                    ? 'pagamento'
                                                                                    : 'pagamentos'
                                                                      }}
                                                               </span>

                                                        </div>

                                                        <div
                                                               v-if="selectedOrder.payments?.length"
                                                               class="payment-list"
                                                        >

                                                               <article
                                                                      v-for="payment in selectedOrder.payments"
                                                                      :key="payment.id"
                                                                      class="payment-glass-card"
                                                               >

                                                                      <div class="payment-card-main">

                                                                             <div class="payment-method-icon">
                                                                                    <CreditCard :size="19" />
                                                                             </div>

                                                                             <div class="payment-method-info">
                                                                                    <strong>
                                                                                           {{ getPaymentLabel(payment) }}
                                                                                    </strong>

                                                                                    <span>
                                                                                           Forma de pagamento
                                                                                    </span>
                                                                             </div>

                                                                             <div class="payment-card-value">

                                                                                    <strong>
                                                                                           {{ formatCurrency(payment.amount) }}
                                                                                    </strong>

                                                                                    <span
                                                                                           class="payment-status"
                                                                                           :class="getPaymentStatusClass(payment)"
                                                                                    >
                                                                                           {{ getPaymentStatus(payment) }}
                                                                                    </span>

                                                                             </div>

                                                                      </div>

                                                                      <!-- CONFIRMAÇÃO TAMBÉM DENTRO DOS DETALHES -->

                                                                      <button
                                                                             v-if="canConfirmPayment(payment, selectedOrder)"
                                                                             type="button"
                                                                             class="confirm-payment-btn"
                                                                             :disabled="confirmingPaymentId !== null"
                                                                             @click="confirmPayment(payment, selectedOrder)"
                                                                      >

                                                                             <LoaderCircle
                                                                                    v-if="confirmingPaymentId === payment.id"
                                                                                    :size="15"
                                                                                    class="spinning"
                                                                             />

                                                                             <CheckCircle2
                                                                                    v-else
                                                                                    :size="15"
                                                                             />

                                                                             {{
                                                                                    confirmingPaymentId === payment.id
                                                                                           ? 'Confirmando recebimento...'
                                                                                           : 'Confirmar recebimento'
                                                                             }}

                                                                      </button>

                                                               </article>

                                                        </div>

                                                        <div v-else class="payment-empty">

                                                               <CreditCard :size="22" />

                                                               <strong>
                                                                      Nenhum pagamento registrado
                                                               </strong>

                                                               <span>
                                                                      Os pagamentos deste pedido aparecerão aqui.
                                                               </span>

                                                        </div>

                                                        <p
                                                               v-if="selectedOrder.status === 'CANCELLED'"
                                                               class="payment-cancelled-info"
                                                        >
                                                               <XCircle :size="14" />

                                                               Pedido cancelado. Os pagamentos pendentes
                                                               não podem ser confirmados.
                                                        </p>

                                                 </section>

                                                 <!-- ENTREGA / RETIRADA -->

                                                 <section
                                                        v-if="selectedOrder.delivery || selectedOrder.fulfillment"
                                                        class="order-detail-section"
                                                 >

                                                        <h3>
                                                               <MapPin :size="16" />
                                                               Entrega / retirada
                                                        </h3>

                                                        <div class="order-detail-info">

                                                               <strong>
                                                                      {{
                                                                             fulfillmentLabels[selectedOrder.fulfillment] ||
                                                                             selectedOrder.fulfillment ||
                                                                             '—'
                                                                      }}
                                                               </strong>

                                                               <span v-if="getOrderAddress(selectedOrder)">
                                                                      {{ getOrderAddress(selectedOrder) }}
                                                               </span>

                                                               <span v-if="selectedOrder.delivery?.neighborhood">
                                                                      Bairro:
                                                                      {{ selectedOrder.delivery.neighborhood }}
                                                               </span>

                                                        </div>

                                                 </section>

                                                 <!-- INFORMAÇÕES -->

                                                 <section class="order-detail-section">

                                                        <h3>
                                                               <CalendarDays :size="16" />
                                                               Informações
                                                        </h3>

                                                        <div class="order-total-line">
                                                               <span>Tipo</span>

                                                               <strong>
                                                                      {{ typeLabels[selectedOrder.type] || selectedOrder.type }}
                                                               </strong>
                                                        </div>

                                                        <div class="order-total-line">
                                                               <span>Última atualização</span>

                                                               <strong>
                                                                      {{ formatDateTime(selectedOrder.updatedAt) }}
                                                               </strong>
                                                        </div>

                                                        <div
                                                               v-if="selectedOrder.notes"
                                                               class="order-notes"
                                                        >
                                                               {{ selectedOrder.notes }}
                                                        </div>

                                                 </section>

                                          </div>

                                          <!-- AÇÕES DO PEDIDO -->

                                          <footer class="order-modal__footer">

                                                 <span>Atualizar status</span>

                                                 <div v-if="availableTransitions.length">

                                                        <button
                                                               v-for="transition in availableTransitions"
                                                               :key="transition.value"
                                                               class="order-transition-button"
                                                               :class="{
                                                                      'order-transition-button--danger':
                                                                             transition.value === 'CANCELLED'
                                                               }"
                                                               :disabled="updating || confirmingPaymentId !== null"
                                                               @click="updateOrderStatus(transition.value)"
                                                        >

                                                               <LoaderCircle
                                                                      v-if="updating"
                                                                      :size="14"
                                                                      class="spinning"
                                                               />

                                                               <component
                                                                      v-else
                                                                      :is="transition.value === 'CANCELLED'
                                                                             ? XCircle
                                                                             : transition.value === 'COMPLETED'
                                                                                    ? CheckCircle2
                                                                                    : transition.value === 'OUT_FOR_DELIVERY'
                                                                                           ? Truck
                                                                                           : Clock3
                                                                      "
                                                                      :size="14"
                                                               />

                                                               {{ transition.label }}

                                                        </button>

                                                 </div>

                                                 <p
                                                        v-else
                                                        class="order-terminal-status"
                                                 >
                                                        Este pedido não possui novas transições disponíveis.
                                                 </p>

                                          </footer>

                                   </template>

                            </section>

                     </div>

              </Teleport>

       </div>
</template>

<style scoped>
/* ==========================================
   PAYMENT GLASS
========================================== */

.payment-glass-section {
       display: flex;
       flex-direction: column;
       gap: 15px;
       padding: 17px;
       overflow: hidden;
       border: 1px solid rgba(255, 255, 255, 0.09);
       border-radius: 16px;
       background: linear-gradient(145deg,
                     rgba(255, 255, 255, 0.065),
                     rgba(255, 255, 255, 0.025));
       backdrop-filter: blur(18px);
       -webkit-backdrop-filter: blur(18px);
}

.payment-section-heading {
       display: flex;
       align-items: center;
       gap: 11px;
}

.payment-heading-icon,
.payment-method-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       color: #91baff;
       background: rgba(90, 145, 255, 0.12);
       border: 1px solid rgba(110, 165, 255, 0.16);
}

.payment-heading-icon {
       width: 36px;
       height: 36px;
       border-radius: 11px;
}

.payment-section-heading h3 {
       margin: 0;
       font-size: 13px;
       font-weight: 750;
}

.payment-section-heading>div:last-child {
       display: flex;
       flex-direction: column;
       gap: 3px;
}

.payment-section-heading span {
       color: var(--text-muted, rgba(255, 255, 255, .48));
       font-size: 10px;
}

/* ==========================================
   TOTAL DO PEDIDO
========================================== */

.payment-total-card {
       display: flex;
       flex-direction: column;
       gap: 12px;
       padding: 15px;
       border: 1px solid rgba(255, 255, 255, .08);
       border-radius: 13px;
       background: rgba(0, 0, 0, .13);
}

.payment-total-row,
.payment-total-final {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 12px;
}

.payment-total-row {
       font-size: 11px;
}

.payment-total-row span {
       color: var(--text-muted, rgba(255, 255, 255, .48));
}

.payment-total-row strong {
       font-weight: 650;
}

.payment-total-divider {
       height: 1px;
       background: rgba(255, 255, 255, .09);
}

.payment-total-final span {
       font-size: 12px;
       font-weight: 700;
}

.payment-total-final strong {
       color: #8db8ff;
       font-size: 20px;
       font-weight: 800;
       letter-spacing: -.5px;
}

/* ==========================================
   AVISO DE PENDÊNCIA
========================================== */

.payment-pending-warning {
       display: flex;
       align-items: flex-start;
       gap: 11px;
       padding: 12px;
       margin: 0;
       border: 1px solid rgba(255, 184, 77, .2);
       border-radius: 12px;
       background: rgba(255, 184, 77, .075);
       color: #ffc875;
}

.payment-warning-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       width: 31px;
       height: 31px;
       border-radius: 9px;
       background: rgba(255, 184, 77, .12);
}

.payment-pending-warning>div:last-child {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.payment-pending-warning strong {
       font-size: 11px;
       font-weight: 750;
}

.payment-pending-warning span {
       color: rgba(255, 220, 165, .75);
       font-size: 10px;
       line-height: 1.5;
}

/* ==========================================
   LISTA DE PAGAMENTOS
========================================== */

.payment-list-heading {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 10px;
       margin-top: 2px;
}

.payment-list-heading strong {
       font-size: 11px;
       font-weight: 750;
}

.payment-list-heading span {
       color: var(--text-muted, rgba(255, 255, 255, .45));
       font-size: 10px;
}

.payment-list {
       display: flex;
       flex-direction: column;
       gap: 9px;
}

.payment-glass-card {
       display: flex;
       flex-direction: column;
       gap: 11px;
       padding: 12px;
       border: 1px solid rgba(255, 255, 255, .085);
       border-radius: 13px;
       background: rgba(255, 255, 255, .035);
       transition: background .2s ease, border-color .2s ease;
}

.payment-glass-card:hover {
       background: rgba(255, 255, 255, .065);
       border-color: rgba(255, 255, 255, .14);
}

.payment-card-main {
       display: flex;
       align-items: center;
       gap: 11px;
       min-width: 0;
}

.payment-method-icon {
       width: 39px;
       height: 39px;
       border-radius: 11px;
}

.payment-method-info {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 4px;
       min-width: 0;
}

.payment-method-info strong {
       font-size: 12px;
       font-weight: 700;
}

.payment-method-info span {
       color: var(--text-muted, rgba(255, 255, 255, .42));
       font-size: 10px;
}

.payment-card-value {
       display: flex;
       flex-direction: column;
       align-items: flex-end;
       gap: 6px;
}

.payment-card-value>strong {
       font-size: 13px;
       font-weight: 750;
       white-space: nowrap;
}

/* ==========================================
   STATUS DOS PAGAMENTOS
========================================== */

.payment-status {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       width: fit-content;
       padding: 4px 8px;
       border: 1px solid transparent;
       border-radius: 7px;
       font-size: 9px;
       font-weight: 750;
       white-space: nowrap;
}

.payment-status-pending {
       color: #ffc875;
       background: rgba(255, 184, 77, .10);
       border-color: rgba(255, 184, 77, .16);
}

.payment-status-confirmed,
.payment-status-paid {
       color: #75dda0;
       background: rgba(61, 200, 119, .10);
       border-color: rgba(61, 200, 119, .17);
}

.payment-status-cancelled,
.payment-status-rejected,
.payment-status-failed {
       color: #ff8585;
       background: rgba(255, 85, 85, .10);
       border-color: rgba(255, 85, 85, .17);
}

.payment-status-refunded,
.payment-status-partially-refunded {
       color: #c3a0ff;
       background: rgba(157, 110, 255, .10);
       border-color: rgba(157, 110, 255, .17);
}

/* ==========================================
   SELOS DA LISTAGEM
========================================== */

.order-payment-badge {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 7px;
       width: fit-content;
       padding: 6px 10px;
       border: 1px solid transparent;
       border-radius: 8px;
       font-size: 10px;
       font-weight: 750;
       white-space: nowrap;
}

.order-payment-dot {
       width: 6px;
       height: 6px;
       flex-shrink: 0;
       border-radius: 50%;
       background: currentColor;
}

.order-payment-paid {
       color: #75dda0;
       background: rgba(61, 200, 119, .10);
       border-color: rgba(61, 200, 119, .18);
}

.order-payment-pending {
       color: #ffc875;
       background: rgba(255, 184, 77, .10);
       border-color: rgba(255, 184, 77, .18);
}

.order-payment-partial {
       color: #91baff;
       background: rgba(90, 145, 255, .10);
       border-color: rgba(90, 145, 255, .18);
}

.order-payment-refunded {
       color: #c3a0ff;
       background: rgba(157, 110, 255, .10);
       border-color: rgba(157, 110, 255, .18);
}

.order-payment-cancelled,
.order-payment-failed {
       color: #ff9292;
       background: rgba(255, 85, 85, .10);
       border-color: rgba(255, 85, 85, .18);
}

.order-payment-empty,
.order-payment-unknown {
       color: #aab3c2;
       background: rgba(160, 170, 190, .08);
       border-color: rgba(160, 170, 190, .13);
}

/* ==========================================
   AÇÕES NA LISTAGEM
========================================== */

.order-actions {
       display: flex;
       align-items: center;
       justify-content: flex-end;
       gap: 7px;
}

.orders-confirm-button,
.orders-view-button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       width: 34px;
       height: 34px;
       flex-shrink: 0;
       border-radius: 9px;
       cursor: pointer;
       transition: all .2s ease;
}

.orders-confirm-button {
       color: #75dda0;
       background: rgba(61, 200, 119, .10);
       border: 1px solid rgba(61, 200, 119, .20);
}

.orders-confirm-button:hover:not(:disabled) {
       color: #a0f0bd;
       background: rgba(61, 200, 119, .19);
       border-color: rgba(61, 200, 119, .40);
       transform: translateY(-1px);
}

.orders-confirm-button:disabled {
       opacity: .45;
       cursor: not-allowed;
       transform: none;
}

.orders-view-button {
       display: grid;
       place-items: center;
       border: 1px solid var(--border);
       background: rgba(255, 255, 255, .04);
       color: #9cb4d3;
       transition: .2s;
}

.orders-view-button:hover {
       border-color: rgba(83, 157, 255, .3);
       background: rgba(35, 136, 255, .13);
       color: #80baff;
}

/* ==========================================
   BOTÃO DE CONFIRMAÇÃO NO MODAL
========================================== */

.confirm-payment-btn {
       display: flex;
       align-items: center;
       justify-content: center;
       gap: 8px;
       width: 100%;
       min-height: 38px;
       padding: 9px 12px;
       border: 1px solid rgba(79, 210, 137, .2);
       border-radius: 9px;
       background: rgba(55, 190, 112, .09);
       color: #80e4a8;
       font-size: 11px;
       font-weight: 750;
       cursor: pointer;
       transition: .2s ease;
}

.confirm-payment-btn:hover:not(:disabled) {
       background: rgba(55, 190, 112, .17);
       border-color: rgba(79, 210, 137, .38);
       transform: translateY(-1px);
}

.confirm-payment-btn:disabled {
       opacity: .5;
       cursor: not-allowed;
       transform: none;
}

/* ==========================================
   ESTADO VAZIO
========================================== */

.payment-empty {
       display: flex;
       flex-direction: column;
       align-items: center;
       gap: 7px;
       padding: 22px 12px;
       border: 1px dashed rgba(255, 255, 255, .13);
       border-radius: 12px;
       color: var(--text-muted, rgba(255, 255, 255, .45));
       text-align: center;
}

.payment-empty strong {
       color: inherit;
       font-size: 11px;
}

.payment-empty span {
       font-size: 10px;
}

/* ==========================================
   PEDIDO CANCELADO
========================================== */

.payment-cancelled-info {
       display: flex;
       align-items: flex-start;
       gap: 7px;
       margin: 0;
       color: #ff9292;
       font-size: 10px;
       line-height: 1.5;
}

.payment-cancelled-info svg {
       flex-shrink: 0;
}

/* ==========================================
   SWEETALERT2
========================================== */

:global(.payment-swal-popup) {
       width: min(420px, calc(100vw - 30px)) !important;
       padding: 25px !important;
       border: 1px solid rgba(255, 255, 255, .12) !important;
       border-radius: 18px !important;
       background: rgba(20, 25, 36, .96) !important;
       color: #f4f6fb !important;
       box-shadow: 0 24px 80px rgba(0, 0, 0, .45) !important;
       backdrop-filter: blur(22px);
}

:global(.payment-swal-title) {
       color: #f4f6fb !important;
       font-size: 19px !important;
       font-weight: 750 !important;
}

:global(.payment-swal-content) {
       color: rgba(230, 235, 245, .68) !important;
       font-size: 12px !important;
}

:global(.payment-swal-confirm),
:global(.payment-swal-cancel) {
       min-height: 38px;
       padding: 9px 16px;
       border-radius: 9px;
       font-size: 12px;
       font-weight: 750;
       cursor: pointer;
       transition: .2s ease;
}

:global(.payment-swal-confirm) {
       border: 1px solid rgba(80, 190, 125, .3);
       background: rgba(55, 190, 112, .16);
       color: #83e5aa;
}

:global(.payment-swal-confirm:hover) {
       background: rgba(55, 190, 112, .26);
}

:global(.payment-swal-cancel) {
       border: 1px solid rgba(255, 255, 255, .1);
       background: rgba(255, 255, 255, .06);
       color: #c5cad5;
}

:global(.payment-swal-cancel:hover) {
       background: rgba(255, 255, 255, .11);
}

:global(.payment-swal-details) {
       display: flex;
       flex-direction: column;
       align-items: center;
       gap: 7px;
       padding: 13px;
       margin: 12px 0;
       border: 1px solid rgba(255, 255, 255, .09);
       border-radius: 12px;
       background: rgba(255, 255, 255, .045);
}

:global(.payment-swal-details span) {
       color: rgba(230, 235, 245, .55);
       font-size: 11px;
}

:global(.payment-swal-details strong) {
       color: #8db8ff;
       font-size: 25px;
       font-weight: 800;
}

:global(.payment-swal-details small) {
       color: rgba(230, 235, 245, .65);
       font-size: 11px;
}

:global(.payment-swal-warning) {
       color: #ffc875;
       font-size: 11px;
       line-height: 1.5;
}

/* ==========================================
   RECEBIMENTO EM DINHEIRO
========================================== */

:global(.payment-swal-subtitle) {
       margin: 0 0 18px;
       color: rgba(230, 235, 245, .62);
       font-size: 12px;
       line-height: 1.6;
       text-align: center;
}

:global(.payment-receiver-options) {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 12px;
       width: 100%;
       margin-bottom: 12px;
}

:global(.payment-receiver-option) {
       display: flex;
       flex-direction: column;
       align-items: flex-start;
       gap: 10px;
       min-width: 0;
       min-height: 160px;
       padding: 17px;
       border: 1px solid rgba(255, 255, 255, .09);
       border-radius: 15px;
       background: #1c2432 !important;
       color: #e2e8f0 !important;
       text-align: left;
       cursor: pointer;
       transition: all .2s ease;
}

:global(.payment-receiver-option:hover) {
       border-color: rgba(96, 165, 250, .5);
       background: #222f43 !important;
       transform: translateY(-2px);
}

:global(.payment-receiver-option.is-selected) {
       border-color: #60a5fa !important;
       background: rgba(59, 130, 246, .15) !important;
       box-shadow: 0 0 0 2px rgba(59, 130, 246, .12);
}

:global(.payment-receiver-icon) {
       display: flex;
       align-items: center;
       justify-content: center;
       width: 39px;
       height: 39px;
       border-radius: 11px;
       background: rgba(96, 165, 250, .13);
       color: #60a5fa;
       font-size: 21px;
       font-weight: 700;
}

:global(.payment-receiver-option strong) {
       color: #f1f5f9;
       font-size: 12px;
       font-weight: 700;
}

:global(.payment-receiver-option small) {
       color: #94a3b8;
       font-size: 10px;
       line-height: 1.5;
}

:global(.payment-receiver-option.is-selected .payment-receiver-icon) {
       background: rgba(96, 165, 250, .22);
       color: #93c5fd;
}

/* ==========================================
   RESPONSIVIDADE
========================================== */

@media (max-width: 650px) {
       .order-actions {
              gap: 5px;
       }

       .orders-confirm-button,
       .orders-view-button {
              width: 32px;
              height: 32px;
       }

       .orders-table th,
       .orders-table td {
              padding-right: 11px;
              padding-left: 11px;
       }
}

@media (max-width: 480px) {
       .payment-glass-section {
              padding: 13px;
       }

       .payment-total-card {
              padding: 12px;
       }

       .payment-card-main {
              gap: 9px;
       }

       .payment-method-icon {
              width: 35px;
              height: 35px;
       }

       .payment-method-info strong {
              font-size: 11px;
       }

       .payment-card-value>strong {
              font-size: 12px;
       }
}

@media (max-width: 420px) {
       :global(.payment-swal-popup) {
              padding: 22px 16px !important;
       }

       :global(.payment-receiver-options) {
              grid-template-columns: 1fr;
       }

       :global(.payment-receiver-option) {
              min-height: 120px;
       }
}
</style>