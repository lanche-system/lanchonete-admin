<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import {
       Search, Plus, ShoppingCart, Package, Truck, CheckCircle2,
       Clock3, XCircle, Eye, Trash2, RefreshCw, ChevronLeft,
       ChevronRight, X, CalendarDays, DollarSign, ClipboardList,
       ArrowDownToLine, AlertCircle, LoaderCircle, Boxes
} from 'lucide-vue-next'
import Swal from 'sweetalert2'
import api from '../services/api'

const purchases = ref([])
const products = ref([])
const variants = ref([])
const selectedPurchase = ref(null)

const loading = ref(false)
const saving = ref(false)
const loadingDetails = ref(false)
const loadingVariants = ref(false)

const search = ref('')
const statusFilter = ref('')
const page = ref(1)
const pagination = ref({
       page: 1,
       limit: 20,
       total: 0,
       totalPages: 0
})

const showPurchaseModal = ref(false)
const showDetailsModal = ref(false)
const showReceiveModal = ref(false)

const purchaseForm = ref({
       supplierName: '',
       description: '',
       purchaseDate: new Date().toISOString().slice(0, 10),
       paymentMethod: '',
       items: []
})

const itemForm = ref({
       type: 'product',
       productId: '',
       variantId: '',
       quantity: 1,
       unitCost: '',
       description: ''
})

const receiveForm = ref({
       items: []
})

const paymentMethods = [
       { value: 'PIX', label: 'Pix' },
       { value: 'CASH', label: 'Dinheiro' },
       { value: 'CREDIT_CARD', label: 'Cartão de crédito' },
       { value: 'DEBIT_CARD', label: 'Cartão de débito' },
       { value: 'OTHER', label: 'Outro' }
]

const statusOptions = [
       { value: '', label: 'Todos os status' },
       { value: 'PENDING', label: 'Pendente' },
       { value: 'PARTIALLY_RECEIVED', label: 'Recebimento parcial' },
       { value: 'RECEIVED', label: 'Recebida' },
       { value: 'CANCELLED', label: 'Cancelada' }
]

const statusMap = {
       PENDING: { label: 'Pendente', class: 'pending' },
       PARTIALLY_RECEIVED: { label: 'Parcial', class: 'partial' },
       RECEIVED: { label: 'Recebida', class: 'received' },
       CANCELLED: { label: 'Cancelada', class: 'cancelled' }
}

function extractData(response) {
       return response?.data?.data ?? response?.data ?? null
}

function formatCurrency(value) {
       return Number(value || 0).toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL'
       })
}

function formatDate(value) {
       if (!value) return '—'

       return new Date(value).toLocaleDateString('pt-BR', {
              timeZone: 'UTC'
       })
}

function formatDateTime(value) {
       if (!value) return '—'

       return new Date(value).toLocaleString('pt-BR')
}

function formatQuantity(value) {
       return Number(value || 0).toLocaleString('pt-BR', {
              maximumFractionDigits: 3
       })
}

function getStatus(status) {
       return statusMap[status] || {
              label: status || 'Desconhecido',
              class: 'pending'
       }
}

function getProductName(item) {
       if (item.description) return item.description

       if (item.variant) {
              return `${item.variant.product?.name || ''} - ${item.variant.name}`
       }

       return item.product?.name || item.ingredient?.name || 'Item sem identificação'
}

const totalPages = computed(() => pagination.value.totalPages || 1)

const totalPending = computed(() =>
       purchases.value.filter(p => p.status === 'PENDING').length
)

const totalPartial = computed(() =>
       purchases.value.filter(p => p.status === 'PARTIALLY_RECEIVED').length
)

const totalReceived = computed(() =>
       purchases.value.filter(p => p.status === 'RECEIVED').length
)

const currentPurchaseTotal = computed(() =>
       purchaseForm.value.items.reduce((sum, item) => {
              return sum + Number(item.quantity || 0) * Number(item.unitCost || 0)
       }, 0)
)

const selectedProduct = computed(() =>
       products.value.find(product => product.id === itemForm.value.productId)
)

const availableVariants = computed(() =>
       variants.value.filter(variant => variant.isActive)
)

const pendingReceiveItems = computed(() => {
       if (!selectedPurchase.value?.items) return []

       return selectedPurchase.value.items.filter(item => {
              return Number(item.quantity) - Number(item.receivedQuantity) > 0
       })
})

async function loadPurchases() {
       loading.value = true

       try {
              const response = await api.get('/purchases', {
                     params: {
                            page: page.value,
                            limit: 20,
                            status: statusFilter.value || undefined,
                            search: search.value.trim() || undefined
                     }
              })

              const result = response.data

              purchases.value = result.data || []
              pagination.value = result.pagination || {
                     page: 1,
                     limit: 20,
                     total: purchases.value.length,
                     totalPages: 1
              }
       } catch (error) {
              console.error('Erro ao carregar compras:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar compras',
                     text: error.response?.data?.message || 'Não foi possível buscar as compras.'
              })
       } finally {
              loading.value = false
       }
}

async function loadProducts() {
       try {
              const response = await api.get('/products/manage')
              products.value = extractData(response) || []
       } catch (error) {
              console.error('Erro ao carregar produtos:', error)
              products.value = []
       }
}

async function loadVariants(productId) {
       variants.value = []
       itemForm.value.variantId = ''

       if (!productId) return

       loadingVariants.value = true

       try {
              const response = await api.get(`/products/${productId}/variants/manage`)
              variants.value = extractData(response) || []
       } catch (error) {
              console.error('Erro ao carregar variantes:', error)
              variants.value = []

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar variantes',
                     text: error.response?.data?.message || 'Não foi possível carregar as variantes do produto.'
              })
       } finally {
              loadingVariants.value = false
       }
}

watch(() => itemForm.value.productId, async (productId) => {
       if (itemForm.value.type === 'variant') {
              await loadVariants(productId)
       }
})

watch([search, statusFilter], () => {
       page.value = 1
       loadPurchases()
})

function changePage(nextPage) {
       if (nextPage < 1 || nextPage > totalPages.value) return

       page.value = nextPage
       loadPurchases()
}

function resetItemForm() {
       itemForm.value = {
              type: 'product',
              productId: '',
              variantId: '',
              quantity: 1,
              unitCost: '',
              description: ''
       }

       variants.value = []
}

function openCreateModal() {
       purchaseForm.value = {
              supplierName: '',
              description: '',
              purchaseDate: new Date().toISOString().slice(0, 10),
              paymentMethod: '',
              items: []
       }

       resetItemForm()
       showPurchaseModal.value = true
}

function addPurchaseItem() {
       const quantity = Number(itemForm.value.quantity)
       const unitCost = Number(itemForm.value.unitCost)

       if (!Number.isFinite(quantity) || quantity <= 0) {
              return Swal.fire('Quantidade inválida', 'Informe uma quantidade maior que zero.', 'warning')
       }

       if (!Number.isFinite(unitCost) || unitCost <= 0) {
              return Swal.fire('Custo inválido', 'Informe um custo unitário maior que zero.', 'warning')
       }

       if (itemForm.value.type === 'product' && !itemForm.value.productId) {
              return Swal.fire('Produto obrigatório', 'Selecione um produto.', 'warning')
       }

       if (itemForm.value.type === 'variant' && !itemForm.value.variantId) {
              return Swal.fire('Variante obrigatória', 'Selecione uma variante.', 'warning')
       }

       let item = {
              quantity,
              unitCost,
              productId: null,
              variantId: null,
              description: itemForm.value.description.trim() || null,
              displayName: ''
       }

       if (itemForm.value.type === 'product') {
              const product = products.value.find(p => p.id === itemForm.value.productId)

              item.productId = product.id
              item.displayName = item.description || product.name
       } else {
              const variant = variants.value.find(v => v.id === itemForm.value.variantId)

              if (!variant) {
                     return Swal.fire('Variante inválida', 'Selecione uma variante válida.', 'warning')
              }

              item.variantId = variant.id
              item.displayName = item.description || `${selectedProduct.value?.name || ''} - ${variant.name}`
       }

       purchaseForm.value.items.push(item)
       resetItemForm()
}

function removePurchaseItem(index) {
       purchaseForm.value.items.splice(index, 1)
}

async function createPurchaseAction() {
       if (!purchaseForm.value.supplierName.trim()) {
              return Swal.fire('Fornecedor obrigatório', 'Informe o nome do fornecedor.', 'warning')
       }

       if (purchaseForm.value.items.length === 0) {
              return Swal.fire('Compra sem itens', 'Adicione pelo menos um item à compra.', 'warning')
       }

       const payload = {
              supplierName: purchaseForm.value.supplierName.trim(),
              description: purchaseForm.value.description.trim() || null,
              purchaseDate: purchaseForm.value.purchaseDate || undefined,
              paymentMethod: purchaseForm.value.paymentMethod || null,
              items: purchaseForm.value.items.map(item => ({
                     productId: item.productId,
                     variantId: item.variantId,
                     quantity: item.quantity,
                     unitCost: item.unitCost,
                     description: item.description
              }))
       }

       saving.value = true

       try {
              await api.post('/purchases', payload)

              showPurchaseModal.value = false

              await Swal.fire({
                     icon: 'success',
                     title: 'Compra registrada!',
                     text: 'A compra foi cadastrada. O estoque será atualizado quando os itens forem recebidos.',
                     timer: 2600,
                     showConfirmButton: false
              })

              await loadPurchases()
       } catch (error) {
              console.error('Erro ao criar compra:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível registrar',
                     text: error.response?.data?.message || 'Ocorreu um erro ao cadastrar a compra.'
              })
       } finally {
              saving.value = false
       }
}

async function openDetails(purchase) {
       showDetailsModal.value = true
       loadingDetails.value = true
       selectedPurchase.value = purchase

       try {
              const response = await api.get(`/purchases/${purchase.id}`)
              selectedPurchase.value = extractData(response)
       } catch (error) {
              console.error('Erro ao consultar compra:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao consultar compra',
                     text: error.response?.data?.message || 'Não foi possível carregar os detalhes.'
              })

              showDetailsModal.value = false
       } finally {
              loadingDetails.value = false
       }
}

function openReceiveModal() {
       if (!selectedPurchase.value) return

       receiveForm.value.items = pendingReceiveItems.value.map(item => ({
              purchaseItemId: item.id,
              description: getProductName(item),
              orderedQuantity: Number(item.quantity),
              receivedQuantity: Number(item.receivedQuantity || 0),
              remaining: Number(item.quantity) - Number(item.receivedQuantity || 0),
              quantity: Number(item.quantity) - Number(item.receivedQuantity || 0)
       }))

       showReceiveModal.value = true
}

async function receivePurchaseAction() {
       const items = receiveForm.value.items
              .filter(item => Number(item.quantity) > 0)
              .map(item => ({
                     purchaseItemId: item.purchaseItemId,
                     quantity: Number(item.quantity)
              }))

       if (items.length === 0) {
              return Swal.fire('Nenhum recebimento', 'Informe a quantidade recebida de pelo menos um item.', 'warning')
       }

       const invalidItem = receiveForm.value.items.find(item => {
              const quantity = Number(item.quantity)
              return !Number.isFinite(quantity) || quantity < 0 || quantity > item.remaining
       })

       if (invalidItem) {
              return Swal.fire(
                     'Quantidade inválida',
                     `A quantidade recebida de "${invalidItem.description}" não pode ultrapassar ${formatQuantity(invalidItem.remaining)}.`,
                     'warning'
              )
       }

       const confirmation = await Swal.fire({
              icon: 'question',
              title: 'Confirmar recebimento?',
              text: 'As quantidades informadas serão adicionadas ao estoque.',
              showCancelButton: true,
              confirmButtonText: 'Confirmar recebimento',
              cancelButtonText: 'Voltar'
       })

       if (!confirmation.isConfirmed) return

       saving.value = true

       try {
              await api.post(`/purchases/${selectedPurchase.value.id}/receive`, { items })

              showReceiveModal.value = false
              showDetailsModal.value = false

              await Swal.fire({
                     icon: 'success',
                     title: 'Recebimento registrado!',
                     text: 'O estoque foi atualizado com as quantidades recebidas.',
                     timer: 2200,
                     showConfirmButton: false
              })

              await loadPurchases()
       } catch (error) {
              console.error('Erro ao receber compra:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro no recebimento',
                     text: error.response?.data?.message || 'Não foi possível registrar o recebimento.'
              })
       } finally {
              saving.value = false
       }
}

async function cancelPurchaseAction(purchase) {
       const confirmation = await Swal.fire({
              icon: 'warning',
              title: 'Cancelar compra?',
              html: `A compra de <strong>${purchase.supplierName}</strong> será cancelada.`,
              showCancelButton: true,
              confirmButtonText: 'Sim, cancelar',
              cancelButtonText: 'Voltar',
              confirmButtonColor: '#dc5353'
       })

       if (!confirmation.isConfirmed) return

       try {
              await api.patch(`/purchases/${purchase.id}/cancel`)

              showDetailsModal.value = false

              await Swal.fire({
                     icon: 'success',
                     title: 'Compra cancelada',
                     timer: 1800,
                     showConfirmButton: false
              })

              await loadPurchases()
       } catch (error) {
              console.error('Erro ao cancelar compra:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível cancelar',
                     text: error.response?.data?.message || 'Ocorreu um erro ao cancelar a compra.'
              })
       }
}

function closeModals() {
       showPurchaseModal.value = false
       showDetailsModal.value = false
       showReceiveModal.value = false
}

onMounted(async () => {
       await Promise.all([
              loadPurchases(),
              loadProducts()
       ])
})
</script>

<template>
       <div class="purchases-page">
              <header class="page-heading">
                     <div>
                            <div class="heading-eyebrow">
                                   <ShoppingCart :size="15" />
                                   GESTÃO DE ESTOQUE
                            </div>

                            <h1>Compras</h1>
                            <p>Registre compras, acompanhe pedidos e controle os recebimentos.</p>
                     </div>

                     <button class="primary-button" @click="openCreateModal">
                            <Plus :size="18" />
                            Nova compra
                     </button>
              </header>

              <section class="purchase-metrics">
                     <article class="metric-card">
                            <div class="metric-icon blue">
                                   <ShoppingCart :size="20" />
                            </div>
                            <div>
                                   <span>Total nesta página</span>
                                   <strong>{{ purchases.length }}</strong>
                            </div>
                     </article>

                     <article class="metric-card">
                            <div class="metric-icon orange">
                                   <Clock3 :size="20" />
                            </div>
                            <div>
                                   <span>Pendentes</span>
                                   <strong>{{ totalPending }}</strong>
                            </div>
                     </article>

                     <article class="metric-card">
                            <div class="metric-icon purple">
                                   <ArrowDownToLine :size="20" />
                            </div>
                            <div>
                                   <span>Parciais</span>
                                   <strong>{{ totalPartial }}</strong>
                            </div>
                     </article>

                     <article class="metric-card">
                            <div class="metric-icon green">
                                   <CheckCircle2 :size="20" />
                            </div>
                            <div>
                                   <span>Recebidas</span>
                                   <strong>{{ totalReceived }}</strong>
                            </div>
                     </article>
              </section>

              <section class="content-panel">
                     <div class="panel-toolbar">
                            <div class="search-field">
                                   <Search :size="18" />
                                   <input v-model="search" type="text"
                                          placeholder="Buscar por fornecedor ou descrição..." />
                            </div>

                            <select v-model="statusFilter" class="filter-select">
                                   <option v-for="option in statusOptions" :key="option.value" :value="option.value">
                                          {{ option.label }}
                                   </option>
                            </select>

                            <button class="icon-button" title="Atualizar" @click="loadPurchases">
                                   <RefreshCw :size="17" :class="{ spinning: loading }" />
                            </button>
                     </div>

                     <div v-if="loading" class="loading-state">
                            <LoaderCircle :size="28" class="spinning" />
                            <span>Carregando compras...</span>
                     </div>

                     <div v-else-if="purchases.length === 0" class="empty-state">
                            <div class="empty-icon">
                                   <ClipboardList :size="30" />
                            </div>
                            <h3>Nenhuma compra encontrada</h3>
                            <p>As compras registradas aparecerão aqui.</p>
                            <button class="primary-button" @click="openCreateModal">
                                   <Plus :size="17" />
                                   Registrar compra
                            </button>
                     </div>

                     <div v-else class="table-wrapper">
                            <table class="purchase-table">
                                   <thead>
                                          <tr>
                                                 <th>Fornecedor</th>
                                                 <th>Data</th>
                                                 <th>Itens</th>
                                                 <th>Valor total</th>
                                                 <th>Status</th>
                                                 <th class="actions-column">Ações</th>
                                          </tr>
                                   </thead>

                                   <tbody>
                                          <tr v-for="purchase in purchases" :key="purchase.id">
                                                 <td>
                                                        <div class="supplier-cell">
                                                               <div class="supplier-avatar">
                                                                      <Truck :size="17" />
                                                               </div>
                                                               <div>
                                                                      <strong>{{ purchase.supplierName }}</strong>
                                                                      <small>{{ purchase.description || 'Sem descrição'
                                                                             }}</small>
                                                               </div>
                                                        </div>
                                                 </td>

                                                 <td>{{ formatDate(purchase.purchaseDate) }}</td>

                                                 <td>
                                                        <span class="items-count">
                                                               <Package :size="15" />
                                                               {{ purchase.items?.length || 0 }} itens
                                                        </span>
                                                 </td>

                                                 <td class="price-cell">{{ formatCurrency(purchase.total) }}</td>

                                                 <td>
                                                        <span class="status-badge"
                                                               :class="getStatus(purchase.status).class">
                                                               <span class="status-dot"></span>
                                                               {{ getStatus(purchase.status).label }}
                                                        </span>
                                                 </td>

                                                 <td>
                                                        <div class="table-actions">
                                                               <button class="icon-button" title="Ver detalhes"
                                                                      @click="openDetails(purchase)">
                                                                      <Eye :size="17" />
                                                               </button>

                                                               <button v-if="purchase.status === 'PENDING' || purchase.status === 'PARTIALLY_RECEIVED'"
                                                                      class="icon-button danger-action"
                                                                      title="Cancelar compra"
                                                                      @click="cancelPurchaseAction(purchase)">
                                                                      <Trash2 :size="16" />
                                                               </button>
                                                        </div>
                                                 </td>
                                          </tr>
                                   </tbody>
                            </table>
                     </div>

                     <footer v-if="pagination.totalPages > 1" class="pagination">
                            <span>
                                   {{ pagination.total }} compras encontradas
                            </span>

                            <div class="pagination-controls">
                                   <button class="icon-button" :disabled="page <= 1" @click="changePage(page - 1)">
                                          <ChevronLeft :size="18" />
                                   </button>

                                   <span>Página {{ page }} de {{ totalPages }}</span>

                                   <button class="icon-button" :disabled="page >= totalPages"
                                          @click="changePage(page + 1)">
                                          <ChevronRight :size="18" />
                                   </button>
                            </div>
                     </footer>
              </section>

              <!-- NOVA COMPRA -->
              <div v-if="showPurchaseModal" class="modal-overlay" @click.self="closeModals">
                     <section class="modal-box purchase-modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">GESTÃO DE COMPRAS</span>
                                          <h2>Nova compra</h2>
                                          <p>Informe o fornecedor e adicione os produtos comprados.</p>
                                   </div>
                                   <button class="icon-button" @click="closeModals">
                                          <X :size="19" />
                                   </button>
                            </header>

                            <form class="modal-content" @submit.prevent="createPurchaseAction">
                                   <div class="form-grid">
                                          <label class="form-group">
                                                 <span>Fornecedor *</span>
                                                 <input v-model="purchaseForm.supplierName" required maxlength="150"
                                                        placeholder="Nome do fornecedor" />
                                          </label>

                                          <label class="form-group">
                                                 <span>Data da compra</span>
                                                 <input v-model="purchaseForm.purchaseDate" type="date" />
                                          </label>

                                          <label class="form-group">
                                                 <span>Forma de pagamento</span>
                                                 <select v-model="purchaseForm.paymentMethod">
                                                        <option value="">Não informado</option>
                                                        <option v-for="method in paymentMethods" :key="method.value"
                                                               :value="method.value">
                                                               {{ method.label }}
                                                        </option>
                                                 </select>
                                          </label>

                                          <label class="form-group full-width">
                                                 <span>Descrição</span>
                                                 <textarea v-model="purchaseForm.description" rows="2" maxlength="500"
                                                        placeholder="Observações sobre esta compra..."></textarea>
                                          </label>
                                   </div>

                                   <div class="section-divider"></div>

                                   <div class="section-heading">
                                          <div>
                                                 <h3>Itens da compra</h3>
                                                 <p>Adicione os produtos e seus respectivos custos.</p>
                                          </div>
                                          <span class="section-counter">{{ purchaseForm.items.length }} itens</span>
                                   </div>

                                   <div class="item-builder">
                                          <div class="form-grid">
                                                 <label class="form-group">
                                                        <span>Tipo de item</span>
                                                        <select v-model="itemForm.type" @change="resetItemForm">
                                                               <option value="product">Produto</option>
                                                               <option value="variant">Variante</option>
                                                        </select>
                                                 </label>

                                                 <label class="form-group">
                                                        <span>Produto *</span>
                                                        <select v-model="itemForm.productId" required>
                                                               <option value="">Selecione um produto</option>
                                                               <option v-for="product in products.filter(p => p.isActive)"
                                                                      :key="product.id" :value="product.id">
                                                                      {{ product.name }}
                                                               </option>
                                                        </select>
                                                 </label>

                                                 <label v-if="itemForm.type === 'variant'"
                                                        class="form-group full-width">
                                                        <span>Variante *</span>
                                                        <select v-model="itemForm.variantId"
                                                               :disabled="!itemForm.productId || loadingVariants">
                                                               <option value="">
                                                                      {{ loadingVariants ? 'Carregando...' : 'Selecione uma variante' }}
                                                               </option>
                                                               <option v-for="variant in availableVariants"
                                                                      :key="variant.id" :value="variant.id">
                                                                      {{ variant.name }}
                                                               </option>
                                                        </select>
                                                 </label>

                                                 <label class="form-group">
                                                        <span>Quantidade *</span>
                                                        <input v-model.number="itemForm.quantity" type="number"
                                                               min="0.001" step="0.001" required />
                                                 </label>

                                                 <label class="form-group">
                                                        <span>Custo unitário (R$) *</span>
                                                        <input v-model.number="itemForm.unitCost" type="number"
                                                               min="0.01" step="0.01" required placeholder="0,00" />
                                                 </label>

                                                 <label class="form-group full-width">
                                                        <span>Descrição personalizada (opcional)</span>
                                                        <input v-model="itemForm.description" maxlength="255"
                                                               placeholder="Ex.: Caixa com 12 unidades" />
                                                 </label>
                                          </div>

                                          <button type="button" class="secondary-button add-item-button"
                                                 @click="addPurchaseItem">
                                                 <Plus :size="17" />
                                                 Adicionar item
                                          </button>
                                   </div>

                                   <div v-if="purchaseForm.items.length" class="added-items">
                                          <div v-for="(item, index) in purchaseForm.items" :key="index"
                                                 class="added-item">
                                                 <div class="added-item-icon">
                                                        <Package :size="18" />
                                                 </div>

                                                 <div class="added-item-info">
                                                        <strong>{{ item.displayName }}</strong>
                                                        <small>
                                                               {{ formatQuantity(item.quantity) }} × {{
                                                               formatCurrency(item.unitCost) }}
                                                        </small>
                                                 </div>

                                                 <strong class="added-item-total">
                                                        {{ formatCurrency(item.quantity * item.unitCost) }}
                                                 </strong>

                                                 <button type="button" class="remove-item-button" title="Remover item"
                                                        @click="removePurchaseItem(index)">
                                                        <X :size="16" />
                                                 </button>
                                          </div>
                                   </div>

                                   <div class="purchase-total">
                                          <span>Total da compra</span>
                                          <strong>{{ formatCurrency(currentPurchaseTotal) }}</strong>
                                   </div>

                                   <div class="modal-footer">
                                          <button type="button" class="secondary-button" @click="closeModals">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="primary-button" :disabled="saving">
                                                 <LoaderCircle v-if="saving" :size="17" class="spinning" />
                                                 <Plus v-else :size="17" />
                                                 {{ saving ? 'Salvando...' : 'Registrar compra' }}
                                          </button>
                                   </div>
                            </form>
                     </section>
              </div>

              <!-- DETALHES DA COMPRA -->
              <div v-if="showDetailsModal" class="modal-overlay" @click.self="closeModals">
                     <section class="modal-box details-modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">DETALHES DA COMPRA</span>
                                          <h2>Compra</h2>
                                          <p>Consulte os itens, valores e situação do recebimento.</p>
                                   </div>
                                   <button class="icon-button" @click="closeModals">
                                          <X :size="19" />
                                   </button>
                            </header>

                            <div v-if="loadingDetails" class="loading-state">
                                   <LoaderCircle :size="28" class="spinning" />
                                   <span>Carregando detalhes...</span>
                            </div>

                            <div v-else-if="selectedPurchase" class="modal-content">
                                   <div class="details-summary">
                                          <div>
                                                 <span>Fornecedor</span>
                                                 <strong>{{ selectedPurchase.supplierName }}</strong>
                                          </div>

                                          <div>
                                                 <span>Data da compra</span>
                                                 <strong>{{ formatDate(selectedPurchase.purchaseDate) }}</strong>
                                          </div>

                                          <div>
                                                 <span>Status</span>
                                                 <span class="status-badge"
                                                        :class="getStatus(selectedPurchase.status).class">
                                                        <span class="status-dot"></span>
                                                        {{ getStatus(selectedPurchase.status).label }}
                                                 </span>
                                          </div>

                                          <div>
                                                 <span>Pagamento</span>
                                                 <strong>
                                                        {{paymentMethods.find(m => m.value ===
                                                        selectedPurchase.paymentMethod)?.label || 'Não informado' }}
                                                 </strong>
                                          </div>
                                   </div>

                                   <div v-if="selectedPurchase.description" class="purchase-description">
                                          {{ selectedPurchase.description }}
                                   </div>

                                   <div class="section-heading">
                                          <div>
                                                 <h3>Itens registrados</h3>
                                                 <p>Acompanhe as quantidades compradas e recebidas.</p>
                                          </div>
                                   </div>

                                   <div class="details-items">
                                          <div v-for="item in selectedPurchase.items" :key="item.id"
                                                 class="details-item">
                                                 <div class="details-item-main">
                                                        <strong>{{ getProductName(item) }}</strong>
                                                        <small>
                                                               {{ formatCurrency(item.unitCost) }} por unidade
                                                        </small>
                                                 </div>

                                                 <div class="quantity-progress">
                                                        <div>
                                                               <span>Recebido</span>
                                                               <strong>
                                                                      {{ formatQuantity(item.receivedQuantity) }} /
                                                                      {{ formatQuantity(item.quantity) }}
                                                               </strong>
                                                        </div>

                                                        <div class="progress-track">
                                                               <div class="progress-fill" :style="{
                                                                      width: `${Math.min(100, Number(item.receivedQuantity) / Number(item.quantity) * 100)}%`
                                                               }"></div>
                                                        </div>
                                                 </div>

                                                 <strong class="details-item-total">
                                                        {{ formatCurrency(item.total) }}
                                                 </strong>
                                          </div>
                                   </div>

                                   <div class="purchase-total">
                                          <span>Total da compra</span>
                                          <strong>{{ formatCurrency(selectedPurchase.total) }}</strong>
                                   </div>

                                   <div class="purchase-metadata">
                                          <span>
                                                 Criada por:
                                                 <strong>{{ selectedPurchase.createdBy?.name || '—' }}</strong>
                                          </span>

                                          <span>
                                                 Recebida por:
                                                 <strong>{{ selectedPurchase.receivedBy?.name || '—' }}</strong>
                                          </span>

                                          <span v-if="selectedPurchase.receivedAt">
                                                 Recebida em:
                                                 <strong>{{ formatDateTime(selectedPurchase.receivedAt) }}</strong>
                                          </span>
                                   </div>

                                   <div class="modal-footer">
                                          <button v-if="selectedPurchase.status === 'PENDING' || selectedPurchase.status === 'PARTIALLY_RECEIVED'"
                                                 class="secondary-button danger-button"
                                                 @click="cancelPurchaseAction(selectedPurchase)">
                                                 <XCircle :size="17" />
                                                 Cancelar compra
                                          </button>

                                          <button v-if="selectedPurchase.status === 'PENDING' || selectedPurchase.status === 'PARTIALLY_RECEIVED'"
                                                 class="primary-button" @click="openReceiveModal">
                                                 <ArrowDownToLine :size="17" />
                                                 Registrar recebimento
                                          </button>

                                          <button v-else class="secondary-button" @click="closeModals">
                                                 Fechar
                                          </button>
                                   </div>
                            </div>
                     </section>
              </div>

              <!-- RECEBER COMPRA -->
              <div v-if="showReceiveModal" class="modal-overlay receive-overlay" @click.self="showReceiveModal = false">
                     <section class="modal-box receive-modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">ENTRADA NO ESTOQUE</span>
                                          <h2>Receber compra</h2>
                                          <p>Informe a quantidade que chegou de cada item.</p>
                                   </div>
                                   <button class="icon-button" @click="showReceiveModal = false">
                                          <X :size="19" />
                                   </button>
                            </header>

                            <div class="modal-content">
                                   <div class="receive-alert">
                                          <AlertCircle :size="19" />
                                          <p>
                                                 Somente as quantidades informadas serão adicionadas ao estoque.
                                                 Você pode receber o restante em outro momento.
                                          </p>
                                   </div>

                                   <div class="receive-items">
                                          <div v-for="item in receiveForm.items" :key="item.purchaseItemId"
                                                 class="receive-item">
                                                 <div class="receive-item-info">
                                                        <strong>{{ item.description }}</strong>
                                                        <small>
                                                               Comprado: {{ formatQuantity(item.orderedQuantity) }}
                                                               · Já recebido: {{ formatQuantity(item.receivedQuantity)
                                                               }}
                                                               · Pendente: {{ formatQuantity(item.remaining) }}
                                                        </small>
                                                 </div>

                                                 <label class="receive-quantity">
                                                        <span>Recebido agora</span>
                                                        <input v-model.number="item.quantity" type="number" min="0"
                                                               :max="item.remaining" step="0.001" />
                                                 </label>
                                          </div>
                                   </div>

                                   <div class="modal-footer">
                                          <button class="secondary-button" @click="showReceiveModal = false">
                                                 Voltar
                                          </button>

                                          <button class="primary-button" :disabled="saving"
                                                 @click="receivePurchaseAction">
                                                 <LoaderCircle v-if="saving" :size="17" class="spinning" />
                                                 <ArrowDownToLine v-else :size="17" />
                                                 {{ saving ? 'Registrando...' : 'Confirmar recebimento' }}
                                          </button>
                                   </div>
                            </div>
                     </section>
              </div>
       </div>
</template>

<style scoped>
.purchases-page {
       display: flex;
       flex-direction: column;
       gap: 25px;
       color: var(--text-primary, #f1f5f9);
}

.page-heading {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 20px;
}

.heading-eyebrow,
.modal-eyebrow {
       display: flex;
       align-items: center;
       gap: 7px;
       color: #6ea8ff;
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.4px;
}

.page-heading h1 {
       margin: 8px 0 5px;
       font-size: 28px;
       font-weight: 750;
       letter-spacing: -0.8px;
}

.page-heading p,
.modal-header p {
       margin: 0;
       color: var(--text-secondary, #929bad);
       font-size: 13px;
}

.primary-button,
.secondary-button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 9px;
       min-height: 42px;
       padding: 0 17px;
       border: 1px solid transparent;
       border-radius: 10px;
       font-size: 12px;
       font-weight: 700;
       cursor: pointer;
       transition: 0.2s ease;
}

.primary-button {
       color: white;
       background: linear-gradient(135deg, #397fe9, #2863c9);
       box-shadow: 0 5px 18px #2863c933;
}

.primary-button:hover {
       filter: brightness(1.12);
       transform: translateY(-1px);
}

.primary-button:disabled {
       opacity: 0.6;
       cursor: not-allowed;
       transform: none;
}

.secondary-button {
       color: var(--text-primary, #e5eaf2);
       background: #ffffff08;
       border-color: var(--border-color, #ffffff12);
}

.secondary-button:hover {
       background: #ffffff12;
}

.purchase-metrics {
       display: grid;
       grid-template-columns: repeat(4, minmax(0, 1fr));
       gap: 14px;
}

.metric-card {
       display: flex;
       align-items: center;
       gap: 14px;
       min-height: 92px;
       padding: 18px;
       border: 1px solid var(--border-color, #ffffff12);
       border-radius: 14px;
       background: var(--card-bg, #151b27);
}

.metric-icon {
       display: grid;
       width: 43px;
       height: 43px;
       flex-shrink: 0;
       place-items: center;
       border-radius: 12px;
}

.metric-icon.blue {
       color: #70a9ff;
       background: #397fe91c;
}

.metric-icon.orange {
       color: #f5b45e;
       background: #e99b351c;
}

.metric-icon.purple {
       color: #b39aff;
       background: #9368ed1c;
}

.metric-icon.green {
       color: #61d6a0;
       background: #28b77c1c;
}

.metric-card span {
       display: block;
       margin-bottom: 5px;
       color: var(--text-secondary, #929bad);
       font-size: 11px;
}

.metric-card strong {
       font-size: 23px;
       font-weight: 750;
}

.content-panel {
       overflow: hidden;
       border: 1px solid var(--border-color, #ffffff12);
       border-radius: 15px;
       background: var(--card-bg, #151b27);
}

.panel-toolbar {
       display: flex;
       align-items: center;
       gap: 11px;
       padding: 17px;
       border-bottom: 1px solid var(--border-color, #ffffff12);
}

.search-field {
       display: flex;
       align-items: center;
       flex: 1;
       gap: 10px;
       min-width: 180px;
       height: 40px;
       padding: 0 12px;
       border: 1px solid var(--border-color, #ffffff15);
       border-radius: 9px;
       color: var(--text-secondary, #929bad);
       background: #ffffff06;
}

.search-field input {
       width: 100%;
       border: 0;
       outline: 0;
       color: var(--text-primary, #f1f5f9);
       background: transparent;
       font-size: 12px;
}

.search-field input::placeholder {
       color: var(--text-secondary, #929bad);
}

.filter-select,
.form-group input,
.form-group select,
.form-group textarea,
.receive-quantity input {
       width: 100%;
       min-height: 40px;
       padding: 0 12px;
       border: 1px solid var(--border-color, #ffffff15);
       border-radius: 9px;
       outline: none;
       color: var(--text-primary, #f1f5f9);
       background: #111722;
       font: inherit;
       font-size: 12px;
}

.filter-select {
       width: 190px;
}

.filter-select:focus,
.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus,
.receive-quantity input:focus {
       border-color: #478cf0;
}

select option {
       color: #f1f5f9;
       background: #111722;
}

.icon-button {
       display: inline-grid;
       width: 36px;
       height: 36px;
       flex-shrink: 0;
       place-items: center;
       border: 1px solid var(--border-color, #ffffff15);
       border-radius: 9px;
       color: var(--text-secondary, #a4adbd);
       background: #ffffff06;
       cursor: pointer;
       transition: 0.2s ease;
}

.icon-button:hover {
       color: white;
       border-color: #478cf066;
       background: #478cf018;
}

.icon-button:disabled {
       opacity: 0.35;
       cursor: not-allowed;
}

.spinning {
       animation: spin 1s linear infinite;
}

@keyframes spin {
       to {
              transform: rotate(360deg);
       }
}

.loading-state,
.empty-state {
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 12px;
       min-height: 250px;
       color: var(--text-secondary, #929bad);
       font-size: 12px;
}

.empty-icon {
       display: grid;
       width: 62px;
       height: 62px;
       place-items: center;
       border: 1px solid #478cf033;
       border-radius: 18px;
       color: #6ea8ff;
       background: #478cf012;
}

.empty-state h3 {
       margin: 3px 0 0;
       color: var(--text-primary, #f1f5f9);
       font-size: 16px;
}

.empty-state p {
       margin: 0 0 8px;
}

.table-wrapper {
       overflow-x: auto;
}

.purchase-table {
       width: 100%;
       border-collapse: collapse;
       white-space: nowrap;
}

.purchase-table th {
       padding: 14px 17px;
       color: var(--text-secondary, #929bad);
       background: #ffffff03;
       font-size: 10px;
       font-weight: 750;
       letter-spacing: 0.7px;
       text-align: left;
       text-transform: uppercase;
}

.purchase-table td {
       padding: 15px 17px;
       border-top: 1px solid var(--border-color, #ffffff0d);
       font-size: 12px;
}

.purchase-table tbody tr:hover {
       background: #ffffff04;
}

.supplier-cell {
       display: flex;
       align-items: center;
       gap: 11px;
}

.supplier-avatar {
       display: grid;
       width: 37px;
       height: 37px;
       flex-shrink: 0;
       place-items: center;
       border-radius: 10px;
       color: #79adff;
       background: #478cf01a;
}

.supplier-cell strong,
.supplier-cell small {
       display: block;
}

.supplier-cell strong {
       font-size: 12px;
       font-weight: 700;
}

.supplier-cell small {
       max-width: 230px;
       overflow: hidden;
       margin-top: 4px;
       color: var(--text-secondary, #929bad);
       font-size: 10px;
       text-overflow: ellipsis;
}

.items-count {
       display: inline-flex;
       align-items: center;
       gap: 6px;
       color: var(--text-secondary, #a8b1c1);
}

.price-cell {
       font-weight: 750;
}

.status-badge {
       display: inline-flex;
       align-items: center;
       gap: 7px;
       padding: 6px 9px;
       border-radius: 20px;
       font-size: 10px;
       font-weight: 700;
}

.status-dot {
       width: 6px;
       height: 6px;
       border-radius: 50%;
       background: currentColor;
}

.status-badge.pending {
       color: #efb45e;
       background: #efb45e18;
}

.status-badge.partial {
       color: #b49aff;
       background: #9874f01b;
}

.status-badge.received {
       color: #58d39a;
       background: #31bd7b18;
}

.status-badge.cancelled {
       color: #f08080;
       background: #e45c5c18;
}

.actions-column {
       text-align: right !important;
}

.table-actions {
       display: flex;
       justify-content: flex-end;
       gap: 7px;
}

.danger-action:hover {
       color: #ff8585;
       border-color: #f05b5b55;
       background: #f05b5b14;
}

.pagination {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       padding: 15px 17px;
       border-top: 1px solid var(--border-color, #ffffff12);
       color: var(--text-secondary, #929bad);
       font-size: 11px;
}

.pagination-controls {
       display: flex;
       align-items: center;
       gap: 12px;
}

.modal-overlay {
       position: fixed;
       z-index: 1000;
       inset: 0;
       display: flex;
       align-items: center;
       justify-content: center;
       overflow-y: auto;
       padding: 25px;
       background: #050811c9;
       backdrop-filter: blur(9px);
}

.modal-box {
       width: min(100%, 700px);
       max-height: calc(100vh - 50px);
       overflow-y: auto;
       border: 1px solid #ffffff19;
       border-radius: 17px;
       background: #151c29;
       box-shadow: 0 25px 90px #0008;
}

.purchase-modal {
       width: min(100%, 760px);
}

.details-modal {
       width: min(100%, 720px);
}

.receive-modal {
       width: min(100%, 600px);
}

.modal-header {
       display: flex;
       align-items: flex-start;
       justify-content: space-between;
       gap: 15px;
       padding: 23px;
       border-bottom: 1px solid #ffffff12;
}

.modal-header h2 {
       margin: 7px 0 5px;
       font-size: 21px;
       font-weight: 750;
}

.modal-header p {
       font-size: 11px;
}

.modal-content {
       padding: 22px;
}

.form-grid {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 15px;
}

.form-group {
       display: flex;
       flex-direction: column;
       gap: 7px;
       min-width: 0;
}

.form-group>span {
       color: #b9c3d2;
       font-size: 11px;
       font-weight: 650;
}

.form-group input,
.form-group select,
.form-group textarea {
       min-height: 41px;
       background: #0e1520;
}

.form-group textarea {
       padding: 11px 12px;
       resize: vertical;
}

.form-group input::placeholder,
.form-group textarea::placeholder {
       color: #667286;
}

.full-width {
       grid-column: 1 / -1;
}

.section-divider {
       height: 1px;
       margin: 23px 0;
       background: #ffffff12;
}

.section-heading {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 12px;
       margin-bottom: 15px;
}

.section-heading h3 {
       margin: 0 0 5px;
       font-size: 14px;
}

.section-heading p {
       margin: 0;
       color: #929bad;
       font-size: 10px;
}

.section-counter {
       padding: 6px 9px;
       border-radius: 7px;
       color: #7eafff;
       background: #478cf01a;
       font-size: 10px;
       font-weight: 700;
}

.item-builder {
       padding: 15px;
       border: 1px solid #ffffff12;
       border-radius: 12px;
       background: #ffffff04;
}

.add-item-button {
       width: 100%;
       margin-top: 15px;
}

.added-items {
       display: flex;
       flex-direction: column;
       gap: 8px;
       margin-top: 15px;
}

.added-item {
       display: flex;
       align-items: center;
       gap: 11px;
       padding: 12px;
       border: 1px solid #ffffff10;
       border-radius: 10px;
       background: #ffffff04;
}

.added-item-icon {
       display: grid;
       width: 35px;
       height: 35px;
       flex-shrink: 0;
       place-items: center;
       border-radius: 9px;
       color: #7eafff;
       background: #478cf01a;
}

.added-item-info {
       flex: 1;
       min-width: 0;
}

.added-item-info strong,
.added-item-info small {
       display: block;
       overflow: hidden;
       text-overflow: ellipsis;
}

.added-item-info strong {
       font-size: 11px;
}

.added-item-info small {
       margin-top: 4px;
       color: #929bad;
       font-size: 10px;
}

.added-item-total {
       font-size: 11px;
       white-space: nowrap;
}

.remove-item-button {
       display: grid;
       width: 30px;
       height: 30px;
       flex-shrink: 0;
       place-items: center;
       border: 0;
       border-radius: 8px;
       color: #ed8181;
       background: #ed818114;
       cursor: pointer;
}

.purchase-total {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 12px;
       margin-top: 17px;
       padding: 16px;
       border: 1px solid #478cf02b;
       border-radius: 11px;
       background: #478cf010;
}

.purchase-total span {
       color: #aab6c9;
       font-size: 12px;
}

.purchase-total strong {
       color: #8db9ff;
       font-size: 20px;
       font-weight: 800;
}

.modal-footer {
       display: flex;
       justify-content: flex-end;
       flex-wrap: wrap;
       gap: 9px;
       margin-top: 20px;
       padding-top: 17px;
       border-top: 1px solid #ffffff12;
}

.details-summary {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 17px;
       padding: 16px;
       border: 1px solid #ffffff12;
       border-radius: 12px;
       background: #ffffff04;
}

.details-summary>div {
       display: flex;
       flex-direction: column;
       align-items: flex-start;
       gap: 7px;
}

.details-summary>div>span:first-child {
       color: #929bad;
       font-size: 10px;
}

.details-summary strong {
       font-size: 12px;
}

.purchase-description {
       margin-top: 12px;
       padding: 12px;
       border-radius: 9px;
       color: #b5c0d0;
       background: #ffffff06;
       font-size: 11px;
}

.details-items {
       display: flex;
       flex-direction: column;
       gap: 9px;
}

.details-item {
       display: grid;
       grid-template-columns: minmax(0, 1fr) minmax(130px, 0.8fr) auto;
       align-items: center;
       gap: 15px;
       padding: 13px;
       border: 1px solid #ffffff10;
       border-radius: 10px;
       background: #ffffff04;
}

.details-item-main strong,
.details-item-main small {
       display: block;
}

.details-item-main strong {
       font-size: 11px;
}

.details-item-main small {
       margin-top: 5px;
       color: #929bad;
       font-size: 10px;
}

.quantity-progress>div:first-child {
       display: flex;
       justify-content: space-between;
       gap: 5px;
       margin-bottom: 7px;
       font-size: 9px;
}

.quantity-progress span {
       color: #929bad;
}

.progress-track {
       height: 5px;
       overflow: hidden;
       border-radius: 5px;
       background: #ffffff14;
}

.progress-fill {
       height: 100%;
       border-radius: inherit;
       background: linear-gradient(90deg, #397fe9, #62b1ff);
}

.details-item-total {
       font-size: 11px;
       white-space: nowrap;
}

.purchase-metadata {
       display: flex;
       flex-wrap: wrap;
       gap: 9px 20px;
       margin-top: 17px;
       color: #929bad;
       font-size: 10px;
}

.purchase-metadata strong {
       color: #d8e0ed;
}

.danger-button {
       color: #f08080;
       border-color: #f080802b;
}

.receive-alert {
       display: flex;
       align-items: flex-start;
       gap: 10px;
       padding: 13px;
       border: 1px solid #e5aa4933;
       border-radius: 10px;
       color: #eab765;
       background: #e5aa4910;
}

.receive-alert svg {
       flex-shrink: 0;
}

.receive-alert p {
       margin: 0;
       font-size: 11px;
       line-height: 1.6;
}

.receive-items {
       display: flex;
       flex-direction: column;
       gap: 10px;
       margin-top: 17px;
}

.receive-item {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       padding: 13px;
       border: 1px solid #ffffff12;
       border-radius: 10px;
       background: #ffffff04;
}

.receive-item-info {
       flex: 1;
       min-width: 0;
}

.receive-item-info strong,
.receive-item-info small {
       display: block;
}

.receive-item-info strong {
       font-size: 11px;
}

.receive-item-info small {
       margin-top: 6px;
       color: #929bad;
       font-size: 9px;
       line-height: 1.5;
}

.receive-quantity {
       width: 125px;
       flex-shrink: 0;
}

.receive-quantity span {
       display: block;
       margin-bottom: 6px;
       color: #aab6c9;
       font-size: 9px;
}

.receive-quantity input {
       background: #0e1520;
}

@media (max-width: 900px) {
       .purchase-metrics {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }
}

@media (max-width: 600px) {
       .page-heading {
              align-items: flex-start;
              flex-direction: column;
       }

       .page-heading .primary-button {
              width: 100%;
       }

       .panel-toolbar {
              flex-wrap: wrap;
       }

       .search-field {
              flex-basis: 100%;
       }

       .filter-select {
              flex: 1;
              width: auto;
       }

       .purchase-metrics {
              gap: 9px;
       }

       .metric-card {
              gap: 9px;
              min-height: 78px;
              padding: 11px;
       }

       .metric-icon {
              width: 35px;
              height: 35px;
       }

       .metric-card span {
              font-size: 9px;
       }

       .metric-card strong {
              font-size: 19px;
       }

       .form-grid,
       .details-summary {
              grid-template-columns: 1fr;
       }

       .details-item {
              grid-template-columns: 1fr auto;
       }

       .quantity-progress {
              grid-column: 1 / -1;
              grid-row: 2;
       }

       .modal-overlay {
              align-items: flex-start;
              padding: 12px;
       }

       .modal-box {
              max-height: calc(100vh - 24px);
       }

       .modal-header,
       .modal-content {
              padding: 16px;
       }

       .pagination {
              align-items: flex-start;
              flex-direction: column;
       }

       .receive-item {
              align-items: flex-start;
              flex-direction: column;
       }

       .receive-quantity {
              width: 100%;
       }
}
</style>
