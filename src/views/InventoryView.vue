<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
       Search, Plus, RefreshCw, Package, AlertTriangle, Boxes,
       ArrowDownToLine, ArrowUpFromLine, RotateCcw, Trash2,
       SlidersHorizontal, History, Eye, X, ChevronLeft, ChevronRight,
       CheckCircle2, Clock3, TrendingDown, PackageOpen
} from 'lucide-vue-next'
import Swal from 'sweetalert2'
import api from '../services/api'

const inventory = ref([])
const products = ref([])
const variants = ref([])
const movements = ref([])
const selectedItem = ref(null)

const loading = ref(false)
const loadingProducts = ref(false)
const loadingVariants = ref(false)
const loadingDetails = ref(false)
const loadingMovements = ref(false)
const saving = ref(false)

const search = ref('')
const lowStockFilter = ref('all')
const activeTab = ref('inventory')

const page = ref(1)
const limit = ref(20)
const pagination = ref({
       page: 1,
       limit: 20,
       total: 0,
       totalPages: 1
})

const movementPage = ref(1)
const movementPagination = ref({
       page: 1,
       limit: 20,
       total: 0,
       totalPages: 1
})

const movementFilter = ref('')

const showInventoryModal = ref(false)
const showMovementModal = ref(false)
const showDetailsModal = ref(false)

const inventoryForm = ref({
       productId: '',
       variantId: '',
       quantity: 0,
       minimumQuantity: 0
})

const movementForm = ref({
       type: 'ENTRY',
       quantity: '',
       description: ''
})

const movementTypes = [
       { value: 'ENTRY', label: 'Entrada', icon: ArrowDownToLine },
       { value: 'EXIT', label: 'Saída', icon: ArrowUpFromLine },
       { value: 'RETURN', label: 'Devolução', icon: RotateCcw },
       { value: 'LOSS', label: 'Perda', icon: Trash2 },
       { value: 'ADJUSTMENT', label: 'Ajuste', icon: SlidersHorizontal }
]

const movementTypeLabels = {
       ENTRY: 'Entrada',
       EXIT: 'Saída',
       SALE: 'Venda',
       PURCHASE: 'Compra',
       RETURN: 'Devolução',
       LOSS: 'Perda',
       ADJUSTMENT: 'Ajuste'
}

const selectedProduct = computed(() =>
       products.value.find(item => item.id === inventoryForm.value.productId)
)

const productHasVariants = computed(() =>
       Boolean(selectedProduct.value?.hasVariants)
)

const selectedVariant = computed(() =>
       variants.value.find(item => item.id === inventoryForm.value.variantId)
)

const totalItems = computed(() => pagination.value.total)

const lowStockCount = computed(() =>
       inventory.value.filter(item => item.isLowStock).length
)

const totalAvailable = computed(() =>
       inventory.value.reduce(
              (total, item) => total + Number(item.availableQuantity || 0),
              0
       )
)

const totalReserved = computed(() =>
       inventory.value.reduce(
              (total, item) => total + Number(item.reservedQuantity || 0),
              0
       )
)

const filteredInventory = computed(() => {
       if (lowStockFilter.value === 'low') {
              return inventory.value.filter(item => item.isLowStock)
       }

       if (lowStockFilter.value === 'normal') {
              return inventory.value.filter(item => !item.isLowStock)
       }

       return inventory.value
})

function extractData(response) {
       return response?.data?.data ?? response?.data ?? []
}

function formatQuantity(value) {
       return Number(value || 0).toLocaleString('pt-BR', {
              minimumFractionDigits: 0,
              maximumFractionDigits: 3
       })
}

function formatDate(value) {
       if (!value) return '—'

       return new Date(value).toLocaleString('pt-BR', {
              dateStyle: 'short',
              timeStyle: 'short'
       })
}

function formatCurrency(value) {
       return Number(value || 0).toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL'
       })
}

function getItemName(item) {
       if (item.product) return item.product.name

       if (item.variant) {
              return `${item.variant.product?.name || 'Produto'} — ${item.variant.name}`
       }

       if (item.ingredient) return item.ingredient.name

       return 'Item sem identificação'
}

function getItemSubtitle(item) {
       if (item.variant) {
              return item.variant.sku
                     ? `Variante · SKU ${item.variant.sku}`
                     : 'Variante'
       }

       if (item.product) return 'Produto'

       if (item.ingredient) return `Ingrediente · ${item.ingredient.unit || ''}`

       return '—'
}

function getMovementLabel(type) {
       return movementTypeLabels[type] || type
}

function getMovementClass(type) {
       if (['ENTRY', 'RETURN', 'PURCHASE'].includes(type)) return 'positive'
       if (['EXIT', 'SALE', 'LOSS'].includes(type)) return 'negative'
       return 'neutral'
}

function getQuantityClass(item) {
       if (item.isLowStock) return 'danger'
       if (Number(item.availableQuantity) <= Number(item.minimumQuantity) * 1.5) {
              return 'warning'
       }
       return 'success'
}

function getPaginationText(data) {
       if (!data?.total) return 'Nenhum registro encontrado'

       const start = (data.page - 1) * data.limit + 1
       const end = Math.min(data.page * data.limit, data.total)

       return `Exibindo ${start}–${end} de ${data.total}`
}

async function loadInventory() {
       loading.value = true

       try {
              const params = {
                     page: page.value,
                     limit: limit.value
              }

              if (search.value.trim()) {
                     params.search = search.value.trim()
              }

              if (lowStockFilter.value === 'low') {
                     params.lowStock = true
              } else if (lowStockFilter.value === 'normal') {
                     params.lowStock = false
              }

              const response = await api.get('/inventory', { params })

              inventory.value = extractData(response)

              pagination.value = response.data?.pagination || {
                     page: page.value,
                     limit: limit.value,
                     total: inventory.value.length,
                     totalPages: 1
              }
       } catch (error) {
              console.error('Erro ao carregar estoque:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar estoque',
                     text: error.response?.data?.message || 'Não foi possível carregar os dados.'
              })
       } finally {
              loading.value = false
       }
}

async function loadProducts() {
       loadingProducts.value = true

       try {
              const response = await api.get('/products/manage')
              products.value = extractData(response).filter(item => item.isActive)
       } catch (error) {
              console.error('Erro ao carregar produtos:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro',
                     text: 'Não foi possível carregar os produtos.'
              })
       } finally {
              loadingProducts.value = false
       }
}

async function loadVariants(productId) {
       variants.value = []
       inventoryForm.value.variantId = ''

       if (!productId) return

       loadingVariants.value = true

       try {
              const response = await api.get(
                     `/products/${productId}/variants/manage`
              )

              variants.value = extractData(response).filter(item => item.isActive)
       } catch (error) {
              console.error('Erro ao carregar variantes:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro',
                     text: error.response?.data?.message || 'Não foi possível carregar as variantes.'
              })
       } finally {
              loadingVariants.value = false
       }
}

watch(
       () => inventoryForm.value.productId,
       async (productId) => {
              if (productId && selectedProduct.value?.hasVariants) {
                     await loadVariants(productId)
              } else {
                     variants.value = []
                     inventoryForm.value.variantId = ''
              }
       }
)

watch([search, lowStockFilter], () => {
       page.value = 1
       loadInventory()
})

async function openInventoryModal() {
       inventoryForm.value = {
              productId: '',
              variantId: '',
              quantity: 0,
              minimumQuantity: 0
       }

       variants.value = []

       showInventoryModal.value = true

       if (!products.value.length) {
              await loadProducts()
       }
}

async function saveInventory() {
       if (!inventoryForm.value.productId) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Selecione um produto',
                     text: 'Escolha o produto que deseja controlar no estoque.'
              })
       }

       if (productHasVariants.value && !inventoryForm.value.variantId) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Selecione uma variante',
                     text: 'Esse produto possui variantes. Selecione uma delas.'
              })
       }

       const payload = {
              quantity: Number(inventoryForm.value.quantity),
              minimumQuantity: Number(inventoryForm.value.minimumQuantity)
       }

       if (productHasVariants.value) {
              payload.variantId = inventoryForm.value.variantId
       } else {
              payload.productId = inventoryForm.value.productId
       }

       saving.value = true

       try {
              await api.post('/inventory', payload)

              showInventoryModal.value = false

              await loadInventory()

              Swal.fire({
                     icon: 'success',
                     title: 'Estoque cadastrado!',
                     text: 'O controle de estoque foi criado com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao cadastrar estoque:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível cadastrar',
                     text: error.response?.data?.message || 'Verifique os dados e tente novamente.'
              })
       } finally {
              saving.value = false
       }
}

async function openDetails(item) {
       showDetailsModal.value = true
       loadingDetails.value = true
       selectedItem.value = null

       try {
              const response = await api.get(`/inventory/${item.id}`)
              selectedItem.value = extractData(response)
       } catch (error) {
              console.error('Erro ao carregar detalhes:', error)

              showDetailsModal.value = false

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar detalhes',
                     text: error.response?.data?.message || 'Não foi possível consultar esse item.'
              })
       } finally {
              loadingDetails.value = false
       }
}

function openMovementModal(item) {
       selectedItem.value = item

       movementForm.value = {
              type: 'ENTRY',
              quantity: '',
              description: ''
       }

       showMovementModal.value = true
}

async function saveMovement() {
       const quantity = Number(movementForm.value.quantity)

       if (!Number.isFinite(quantity) || quantity <= 0) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Quantidade inválida',
                     text: 'Informe uma quantidade maior que zero.'
              })
       }

       let signedQuantity = quantity

       if (['EXIT', 'LOSS'].includes(movementForm.value.type)) {
              signedQuantity = -quantity
       }

       if (movementForm.value.type === 'ADJUSTMENT') {
              const { value } = await Swal.fire({
                     title: 'Tipo de ajuste',
                     text: 'O ajuste pode aumentar ou diminuir o estoque.',
                     icon: 'question',
                     input: 'radio',
                     inputOptions: {
                            increase: 'Aumentar estoque',
                            decrease: 'Diminuir estoque'
                     },
                     inputValidator: value => !value && 'Selecione o tipo de ajuste.'
              })

              if (!value) return

              signedQuantity = value === 'decrease' ? -quantity : quantity
       }

       saving.value = true

       try {
              await api.post(`/inventory/${selectedItem.value.id}/movements`, {
                     type: movementForm.value.type,
                     quantity: signedQuantity,
                     description: movementForm.value.description.trim() || undefined
              })

              showMovementModal.value = false

              await loadInventory()

              if (showDetailsModal.value && selectedItem.value?.id) {
                     await openDetails({ id: selectedItem.value.id })
              }

              Swal.fire({
                     icon: 'success',
                     title: 'Movimentação registrada!',
                     text: 'O estoque foi atualizado com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao registrar movimentação:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Movimentação não realizada',
                     text: error.response?.data?.message || 'Verifique a quantidade e tente novamente.'
              })
       } finally {
              saving.value = false
       }
}

async function loadMovements() {
       loadingMovements.value = true

       try {
              const params = {
                     page: movementPage.value,
                     limit: 20
              }

              if (movementFilter.value) {
                     params.type = movementFilter.value
              }

              const response = await api.get('/inventory/movements', { params })

              movements.value = extractData(response)

              movementPagination.value = response.data?.pagination || {
                     page: movementPage.value,
                     limit: 20,
                     total: movements.value.length,
                     totalPages: 1
              }
       } catch (error) {
              console.error('Erro ao carregar movimentações:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar histórico',
                     text: error.response?.data?.message || 'Não foi possível carregar o histórico.'
              })
       } finally {
              loadingMovements.value = false
       }
}

watch(movementFilter, () => {
       movementPage.value = 1
       loadMovements()
})

watch(activeTab, (tab) => {
       if (tab === 'movements') {
              loadMovements()
       }
})

function changePage(value) {
       if (value < 1 || value > pagination.value.totalPages) return

       page.value = value
       loadInventory()
}

function changeMovementPage(value) {
       if (value < 1 || value > movementPagination.value.totalPages) return

       movementPage.value = value
       loadMovements()
}

function closeModals() {
       showInventoryModal.value = false
       showMovementModal.value = false
       showDetailsModal.value = false
}

onMounted(() => {
       loadInventory()
})
</script>

<template>
       <div class="inventory-page">
              <header class="page-header">
                     <div>
                            <div class="page-eyebrow">OPERAÇÃO</div>
                            <h1>Estoque</h1>
                            <p>Controle seus produtos, quantidades e movimentações.</p>
                     </div>

                     <div class="header-actions">
                            <button class="btn-secondary" @click="activeTab = 'movements'">
                                   <History :size="17" />
                                   Histórico
                            </button>

                            <button class="btn-primary" @click="openInventoryModal">
                                   <Plus :size="18" />
                                   Cadastrar estoque
                            </button>
                     </div>
              </header>

              <section class="inventory-metrics">
                     <article class="inventory-metric">
                            <div class="metric-icon blue">
                                   <Package :size="21" />
                            </div>
                            <div>
                                   <span>Itens cadastrados</span>
                                   <strong>{{ totalItems }}</strong>
                                   <small>Registros de estoque</small>
                            </div>
                     </article>

                     <article class="inventory-metric">
                            <div class="metric-icon green">
                                   <Boxes :size="21" />
                            </div>
                            <div>
                                   <span>Quantidade disponível</span>
                                   <strong>{{ formatQuantity(totalAvailable) }}</strong>
                                   <small>Unidades disponíveis nesta página</small>
                            </div>
                     </article>

                     <article class="inventory-metric">
                            <div class="metric-icon orange">
                                   <Clock3 :size="21" />
                            </div>
                            <div>
                                   <span>Quantidade reservada</span>
                                   <strong>{{ formatQuantity(totalReserved) }}</strong>
                                   <small>Reservas ativas nesta página</small>
                            </div>
                     </article>

                     <article class="inventory-metric">
                            <div class="metric-icon red">
                                   <AlertTriangle :size="21" />
                            </div>
                            <div>
                                   <span>Estoque baixo</span>
                                   <strong>{{ lowStockCount }}</strong>
                                   <small>Itens nesta página</small>
                            </div>
                     </article>
              </section>

              <section class="inventory-content">
                     <div class="inventory-tabs">
                            <button :class="{ active: activeTab === 'inventory' }" @click="activeTab = 'inventory'">
                                   <Package :size="17" />
                                   Estoque
                            </button>

                            <button :class="{ active: activeTab === 'movements' }" @click="activeTab = 'movements'">
                                   <History :size="17" />
                                   Movimentações
                            </button>
                     </div>

                     <template v-if="activeTab === 'inventory'">
                            <div class="inventory-toolbar">
                                   <div class="inventory-search">
                                          <Search :size="18" />
                                          <input v-model="search" type="text"
                                                 placeholder="Buscar produto ou variante..." />
                                          <button v-if="search" @click="search = ''">
                                                 <X :size="15" />
                                          </button>
                                   </div>

                                   <select v-model="lowStockFilter" class="inventory-select">
                                          <option value="all">Todos os itens</option>
                                          <option value="low">Estoque baixo</option>
                                          <option value="normal">Estoque normal</option>
                                   </select>

                                   <button class="refresh-button" :disabled="loading" @click="loadInventory">
                                          <RefreshCw :size="17" :class="{ spinning: loading }" />
                                   </button>
                            </div>

                            <div class="inventory-table-wrapper">
                                   <div v-if="loading" class="inventory-loading">
                                          <RefreshCw class="spinning" :size="24" />
                                          <span>Carregando estoque...</span>
                                   </div>

                                   <div v-else-if="!filteredInventory.length" class="inventory-empty">
                                          <PackageOpen :size="42" />
                                          <strong>Nenhum item encontrado</strong>
                                          <span>Cadastre um estoque ou altere os filtros da pesquisa.</span>
                                          <button class="btn-primary" @click="openInventoryModal">
                                                 <Plus :size="17" />
                                                 Cadastrar estoque
                                          </button>
                                   </div>

                                   <table v-else class="inventory-table">
                                          <thead>
                                                 <tr>
                                                        <th>Produto</th>
                                                        <th>Quantidade</th>
                                                        <th>Reservado</th>
                                                        <th>Disponível</th>
                                                        <th>Mínimo</th>
                                                        <th>Situação</th>
                                                        <th>Ações</th>
                                                 </tr>
                                          </thead>

                                          <tbody>
                                                 <tr v-for="item in filteredInventory" :key="item.id">
                                                        <td>
                                                               <div class="inventory-product">
                                                                      <img v-if="item.product?.image || item.variant?.product?.image"
                                                                             :src="item.product?.image || item.variant?.product?.image"
                                                                             alt="" />
                                                                      <div v-else class="product-placeholder">
                                                                             <Package :size="19" />
                                                                      </div>

                                                                      <div>
                                                                             <strong>{{ getItemName(item) }}</strong>
                                                                             <small>{{ getItemSubtitle(item) }}</small>
                                                                      </div>
                                                               </div>
                                                        </td>

                                                        <td class="quantity-cell">
                                                               {{ formatQuantity(item.quantity) }}
                                                        </td>

                                                        <td>
                                                               <span class="reserved-value">
                                                                      {{ formatQuantity(item.reservedQuantity) }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <strong :class="`quantity-${getQuantityClass(item)}`">
                                                                      {{ formatQuantity(item.availableQuantity) }}
                                                               </strong>
                                                        </td>

                                                        <td>{{ formatQuantity(item.minimumQuantity) }}</td>

                                                        <td>
                                                               <span class="stock-status"
                                                                      :class="item.isLowStock ? 'status-low' : 'status-normal'">
                                                                      <span></span>
                                                                      {{ item.isLowStock ? 'Estoque baixo' : 'Normal' }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <div class="table-actions">
                                                                      <button title="Registrar movimentação"
                                                                             @click="openMovementModal(item)">
                                                                             <SlidersHorizontal :size="17" />
                                                                      </button>

                                                                      <button title="Ver detalhes"
                                                                             @click="openDetails(item)">
                                                                             <Eye :size="17" />
                                                                      </button>
                                                               </div>
                                                        </td>
                                                 </tr>
                                          </tbody>
                                   </table>
                            </div>

                            <footer v-if="!loading && pagination.total" class="inventory-pagination">
                                   <span>{{ getPaginationText(pagination) }}</span>

                                   <div>
                                          <button :disabled="page <= 1" @click="changePage(page - 1)">
                                                 <ChevronLeft :size="17" />
                                          </button>

                                          <strong>{{ pagination.page }} / {{ pagination.totalPages || 1 }}</strong>

                                          <button :disabled="page >= pagination.totalPages"
                                                 @click="changePage(page + 1)">
                                                 <ChevronRight :size="17" />
                                          </button>
                                   </div>
                            </footer>
                     </template>

                     <template v-else>
                            <div class="inventory-toolbar">
                                   <div class="toolbar-description">
                                          <strong>Histórico de movimentações</strong>
                                          <span>Entradas, saídas, vendas e ajustes do estoque.</span>
                                   </div>

                                   <select v-model="movementFilter" class="inventory-select">
                                          <option value="">Todos os tipos</option>
                                          <option v-for="type in [
                                                 'ENTRY', 'EXIT', 'SALE', 'PURCHASE',
                                                 'RETURN', 'LOSS', 'ADJUSTMENT'
                                          ]" :key="type" :value="type">
                                                 {{ getMovementLabel(type) }}
                                          </option>
                                   </select>

                                   <button class="refresh-button" :disabled="loadingMovements" @click="loadMovements">
                                          <RefreshCw :size="17" :class="{ spinning: loadingMovements }" />
                                   </button>
                            </div>

                            <div class="inventory-table-wrapper">
                                   <div v-if="loadingMovements" class="inventory-loading">
                                          <RefreshCw class="spinning" :size="24" />
                                          <span>Carregando movimentações...</span>
                                   </div>

                                   <div v-else-if="!movements.length" class="inventory-empty">
                                          <History :size="42" />
                                          <strong>Nenhuma movimentação encontrada</strong>
                                          <span>As movimentações registradas aparecerão aqui.</span>
                                   </div>

                                   <table v-else class="inventory-table movements-table">
                                          <thead>
                                                 <tr>
                                                        <th>Movimentação</th>
                                                        <th>Produto</th>
                                                        <th>Quantidade</th>
                                                        <th>Descrição</th>
                                                        <th>Responsável</th>
                                                        <th>Data</th>
                                                 </tr>
                                          </thead>

                                          <tbody>
                                                 <tr v-for="movement in movements" :key="movement.id">
                                                        <td>
                                                               <span class="movement-badge"
                                                                      :class="getMovementClass(movement.type)">
                                                                      {{ getMovementLabel(movement.type) }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <strong>
                                                                      {{ movement.inventory ?
                                                                      getItemName(movement.inventory) : '—' }}
                                                               </strong>
                                                        </td>

                                                        <td>
                                                               <strong :class="Number(movement.quantity) >= 0
                                                                      ? 'quantity-success'
                                                                      : 'quantity-danger'">
                                                                      {{ Number(movement.quantity) > 0 ? '+' : '' }}{{
                                                                      formatQuantity(movement.quantity) }}
                                                               </strong>
                                                        </td>

                                                        <td>{{ movement.description || '—' }}</td>
                                                        <td>{{ movement.user?.name || 'Sistema' }}</td>
                                                        <td>{{ formatDate(movement.createdAt) }}</td>
                                                 </tr>
                                          </tbody>
                                   </table>
                            </div>

                            <footer v-if="!loadingMovements && movementPagination.total" class="inventory-pagination">
                                   <span>{{ getPaginationText(movementPagination) }}</span>

                                   <div>
                                          <button :disabled="movementPage <= 1"
                                                 @click="changeMovementPage(movementPage - 1)">
                                                 <ChevronLeft :size="17" />
                                          </button>

                                          <strong>
                                                 {{ movementPagination.page }} / {{ movementPagination.totalPages || 1
                                                 }}
                                          </strong>

                                          <button :disabled="movementPage >= movementPagination.totalPages"
                                                 @click="changeMovementPage(movementPage + 1)">
                                                 <ChevronRight :size="17" />
                                          </button>
                                   </div>
                            </footer>
                     </template>
              </section>

              <!-- Cadastro de estoque -->
              <div v-if="showInventoryModal" class="inventory-modal-overlay" @click.self="closeModals">
                     <section class="inventory-modal">
                            <header class="modal-header">
                                   <div>
                                          <span>CONTROLE DE ESTOQUE</span>
                                          <h2>Cadastrar estoque</h2>
                                          <p>Defina o item e a quantidade inicial.</p>
                                   </div>

                                   <button class="modal-close" @click="closeModals">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <form class="modal-form" @submit.prevent="saveInventory">
                                   <label>
                                          Produto
                                          <select v-model="inventoryForm.productId" required>
                                                 <option value="" disabled>Selecione um produto</option>
                                                 <option v-for="product in products" :key="product.id"
                                                        :value="product.id">
                                                        {{ product.name }}
                                                        {{ product.hasVariants ? ' · Possui variantes' : '' }}
                                                 </option>
                                          </select>
                                          <small v-if="loadingProducts">Carregando produtos...</small>
                                   </label>

                                   <label v-if="productHasVariants">
                                          Variante
                                          <select v-model="inventoryForm.variantId" required>
                                                 <option value="" disabled>Selecione uma variante</option>
                                                 <option v-for="variant in variants" :key="variant.id"
                                                        :value="variant.id">
                                                        {{ variant.name }}
                                                        {{ variant.sku ? ` · ${variant.sku}` : '' }}
                                                 </option>
                                          </select>
                                          <small v-if="loadingVariants">Carregando variantes...</small>
                                          <small v-else-if="!variants.length">
                                                 Nenhuma variante ativa encontrada para este produto.
                                          </small>
                                   </label>

                                   <div class="form-info" v-if="productHasVariants">
                                          <AlertTriangle :size="17" />
                                          Este produto possui variantes. O estoque será controlado individualmente por
                                          variante.
                                   </div>

                                   <div class="modal-form-grid">
                                          <label>
                                                 Quantidade inicial
                                                 <input v-model.number="inventoryForm.quantity" type="number" min="0"
                                                        step="0.001" required />
                                          </label>

                                          <label>
                                                 Estoque mínimo
                                                 <input v-model.number="inventoryForm.minimumQuantity" type="number"
                                                        min="0" step="0.001" required />
                                          </label>
                                   </div>

                                   <div class="form-info">
                                          <CheckCircle2 :size="17" />
                                          O estoque inicial maior que zero será registrado automaticamente como uma
                                          entrada.
                                   </div>

                                   <footer class="modal-actions">
                                          <button type="button" class="btn-secondary" @click="closeModals">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="btn-primary"
                                                 :disabled="saving || loadingProducts || loadingVariants">
                                                 <RefreshCw v-if="saving" :size="17" class="spinning" />
                                                 <Plus v-else :size="17" />
                                                 {{ saving ? 'Salvando...' : 'Cadastrar estoque' }}
                                          </button>
                                   </footer>
                            </form>
                     </section>
              </div>

              <!-- Registrar movimentação -->
              <div v-if="showMovementModal" class="inventory-modal-overlay" @click.self="closeModals">
                     <section class="inventory-modal">
                            <header class="modal-header">
                                   <div>
                                          <span>MOVIMENTAÇÃO</span>
                                          <h2>Atualizar estoque</h2>
                                          <p>{{ selectedItem ? getItemName(selectedItem) : '' }}</p>
                                   </div>

                                   <button class="modal-close" @click="closeModals">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <form class="modal-form" @submit.prevent="saveMovement">
                                   <div class="movement-current-stock">
                                          <span>Quantidade disponível</span>
                                          <strong>
                                                 {{ formatQuantity(selectedItem?.availableQuantity) }}
                                          </strong>
                                   </div>

                                   <label>
                                          Tipo de movimentação
                                          <select v-model="movementForm.type" required>
                                                 <option v-for="type in movementTypes" :key="type.value"
                                                        :value="type.value">
                                                        {{ type.label }}
                                                 </option>
                                          </select>
                                   </label>

                                   <label>
                                          Quantidade
                                          <input v-model="movementForm.quantity" type="number" min="0.001" step="0.001"
                                                 placeholder="Ex.: 10" required />
                                          <small>Informe sempre um valor positivo. O sistema define o sinal conforme a
                                                 movimentação.</small>
                                   </label>

                                   <label>
                                          Descrição
                                          <textarea v-model="movementForm.description" rows="3" maxlength="500"
                                                 placeholder="Motivo ou observação da movimentação..."></textarea>
                                   </label>

                                   <footer class="modal-actions">
                                          <button type="button" class="btn-secondary" @click="closeModals">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="btn-primary" :disabled="saving">
                                                 <RefreshCw v-if="saving" :size="17" class="spinning" />
                                                 <CheckCircle2 v-else :size="17" />
                                                 {{ saving ? 'Registrando...' : 'Registrar movimentação' }}
                                          </button>
                                   </footer>
                            </form>
                     </section>
              </div>

              <!-- Detalhes do estoque -->
              <div v-if="showDetailsModal" class="inventory-modal-overlay" @click.self="closeModals">
                     <section class="inventory-modal details-modal">
                            <header class="modal-header">
                                   <div>
                                          <span>DETALHES DO ITEM</span>
                                          <h2>Estoque</h2>
                                          <p>{{ selectedItem ? getItemName(selectedItem) : 'Carregando...' }}</p>
                                   </div>

                                   <button class="modal-close" @click="closeModals">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <div v-if="loadingDetails" class="inventory-loading">
                                   <RefreshCw class="spinning" :size="24" />
                                   <span>Carregando detalhes...</span>
                            </div>

                            <template v-else-if="selectedItem">
                                   <div class="details-stock-grid">
                                          <div>
                                                 <span>Estoque total</span>
                                                 <strong>{{ formatQuantity(selectedItem.quantity) }}</strong>
                                          </div>

                                          <div>
                                                 <span>Reservado</span>
                                                 <strong>{{ formatQuantity(selectedItem.reservedQuantity) }}</strong>
                                          </div>

                                          <div>
                                                 <span>Disponível</span>
                                                 <strong>{{ formatQuantity(selectedItem.availableQuantity) }}</strong>
                                          </div>

                                          <div>
                                                 <span>Estoque mínimo</span>
                                                 <strong>{{ formatQuantity(selectedItem.minimumQuantity) }}</strong>
                                          </div>
                                   </div>

                                   <div class="details-section">
                                          <div class="details-section-header">
                                                 <div>
                                                        <h3>Últimas movimentações</h3>
                                                        <p>Histórico recente deste item.</p>
                                                 </div>

                                                 <button class="btn-secondary compact"
                                                        @click="openMovementModal(selectedItem)">
                                                        <Plus :size="16" />
                                                        Movimentar
                                                 </button>
                                          </div>

                                          <div v-if="!selectedItem.movements?.length" class="details-empty">
                                                 Nenhuma movimentação registrada.
                                          </div>

                                          <div v-for="movement in selectedItem.movements || []" :key="movement.id"
                                                 class="detail-movement">
                                                 <div>
                                                        <span class="movement-badge"
                                                               :class="getMovementClass(movement.type)">
                                                               {{ getMovementLabel(movement.type) }}
                                                        </span>
                                                        <small>{{ formatDate(movement.createdAt) }}</small>
                                                        <small>{{ movement.user?.name || 'Sistema' }}</small>
                                                 </div>

                                                 <strong :class="Number(movement.quantity) >= 0
                                                        ? 'quantity-success'
                                                        : 'quantity-danger'">
                                                        {{ Number(movement.quantity) > 0 ? '+' : '' }}{{
                                                        formatQuantity(movement.quantity) }}
                                                 </strong>
                                          </div>
                                   </div>
                            </template>
                     </section>
              </div>
       </div>
</template>

<style scoped>
.inventory-page {
       display: flex;
       flex-direction: column;
       gap: 25px;
       color: var(--text-primary, #f1f5f9);
}

.page-header {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 20px;
}

.page-eyebrow,
.modal-header>div>span {
       color: #60a5fa;
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.5px;
}

.page-header h1 {
       margin: 6px 0;
       font-size: 28px;
       font-weight: 750;
       letter-spacing: -0.8px;
}

.page-header p,
.modal-header p {
       margin: 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 13px;
}

.header-actions {
       display: flex;
       gap: 10px;
}

.btn-primary,
.btn-secondary {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 8px;
       min-height: 40px;
       padding: 0 15px;
       border-radius: 10px;
       font-size: 12px;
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
       filter: brightness(1.12);
       transform: translateY(-1px);
}

.btn-secondary {
       color: var(--text-primary, #e2e8f0);
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
}

.btn-secondary:hover {
       border-color: #4774ae;
       background: #1e293b;
}

button:disabled {
       opacity: .55;
       cursor: not-allowed;
       transform: none !important;
}

.inventory-metrics {
       display: grid;
       grid-template-columns: repeat(4, minmax(0, 1fr));
       gap: 15px;
}

.inventory-metric {
       display: flex;
       align-items: center;
       gap: 14px;
       min-height: 105px;
       padding: 18px;
       background: var(--card-bg, #111c2c);
       border: 1px solid var(--border-color, #253247);
       border-radius: 14px;
}

.metric-icon {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       width: 43px;
       height: 43px;
       border-radius: 12px;
}

.metric-icon.blue {
       color: #60a5fa;
       background: #2563eb20;
}

.metric-icon.green {
       color: #4ade80;
       background: #16a34a20;
}

.metric-icon.orange {
       color: #fbbf24;
       background: #d9770620;
}

.metric-icon.red {
       color: #f87171;
       background: #dc262620;
}

.inventory-metric>div:last-child {
       display: flex;
       flex-direction: column;
       gap: 4px;
       min-width: 0;
}

.inventory-metric span {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.inventory-metric strong {
       font-size: 23px;
       font-weight: 750;
       line-height: 1.2;
}

.inventory-metric small {
       color: var(--text-muted, #64748b);
       font-size: 10px;
}

.inventory-content {
       overflow: hidden;
       background: var(--card-bg, #111c2c);
       border: 1px solid var(--border-color, #253247);
       border-radius: 15px;
}

.inventory-tabs {
       display: flex;
       gap: 25px;
       padding: 0 22px;
       border-bottom: 1px solid var(--border-color, #253247);
}

.inventory-tabs button {
       display: flex;
       align-items: center;
       gap: 8px;
       padding: 17px 2px;
       color: var(--text-secondary, #94a3b8);
       background: transparent;
       border: 0;
       border-bottom: 2px solid transparent;
       font-size: 12px;
       font-weight: 650;
       cursor: pointer;
}

.inventory-tabs button.active {
       color: #60a5fa;
       border-bottom-color: #3b82f6;
}

.inventory-toolbar {
       display: flex;
       align-items: center;
       gap: 12px;
       padding: 18px 22px;
}

.inventory-search {
       display: flex;
       align-items: center;
       gap: 10px;
       flex: 1;
       max-width: 440px;
       height: 40px;
       padding: 0 12px;
       color: var(--text-muted, #64748b);
       background: var(--input-bg, #0b1422);
       border: 1px solid var(--border-color, #273449);
       border-radius: 9px;
}

.inventory-search:focus-within {
       border-color: #3b82f6;
}

.inventory-search input {
       flex: 1;
       width: 100%;
       color: var(--text-primary, #e2e8f0);
       background: transparent;
       border: 0;
       outline: none;
       font-size: 12px;
}

.inventory-search button,
.table-actions button,
.refresh-button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       color: var(--text-secondary, #94a3b8);
       background: transparent;
       border: 0;
       cursor: pointer;
}

.inventory-select {
       min-width: 155px;
       height: 40px;
       padding: 0 12px;
       color: var(--text-primary, #e2e8f0);
       background: var(--input-bg, #0b1422);
       border: 1px solid var(--border-color, #273449);
       border-radius: 9px;
       outline: none;
       font-size: 11px;
}

.inventory-select option {
       background: #111c2c;
}

.refresh-button {
       width: 40px;
       height: 40px;
       border: 1px solid var(--border-color, #273449);
       border-radius: 9px;
}

.refresh-button:hover {
       color: #60a5fa;
       border-color: #3b82f6;
}

.inventory-table-wrapper {
       width: 100%;
       overflow-x: auto;
}

.inventory-table {
       width: 100%;
       border-collapse: collapse;
       white-space: nowrap;
}

.inventory-table th {
       padding: 13px 16px;
       color: var(--text-muted, #64748b);
       background: var(--surface-secondary, #101a29);
       font-size: 10px;
       font-weight: 750;
       text-align: left;
       text-transform: uppercase;
       letter-spacing: .5px;
}

.inventory-table th:first-child,
.inventory-table td:first-child {
       padding-left: 22px;
}

.inventory-table td {
       padding: 15px 16px;
       color: var(--text-secondary, #94a3b8);
       border-bottom: 1px solid var(--border-color, #253247);
       font-size: 11px;
}

.inventory-table tbody tr:last-child td {
       border-bottom: 0;
}

.inventory-table tbody tr:hover {
       background: #ffffff05;
}

.inventory-product {
       display: flex;
       align-items: center;
       gap: 11px;
       min-width: 190px;
}

.inventory-product img,
.product-placeholder {
       display: flex;
       align-items: center;
       justify-content: center;
       flex-shrink: 0;
       width: 39px;
       height: 39px;
       object-fit: cover;
       border-radius: 9px;
       background: #1e293b;
}

.product-placeholder {
       color: #60a5fa;
}

.inventory-product>div:last-child {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.inventory-product strong {
       max-width: 220px;
       overflow: hidden;
       color: var(--text-primary, #e2e8f0);
       font-size: 12px;
       text-overflow: ellipsis;
}

.inventory-product small {
       color: var(--text-muted, #64748b);
       font-size: 10px;
}

.quantity-cell {
       color: var(--text-primary, #e2e8f0) !important;
       font-weight: 650;
}

.reserved-value {
       color: #fbbf24;
}

.quantity-success {
       color: #4ade80 !important;
}

.quantity-warning {
       color: #fbbf24 !important;
}

.quantity-danger {
       color: #f87171 !important;
}

.stock-status {
       display: inline-flex;
       align-items: center;
       gap: 7px;
       padding: 6px 9px;
       border-radius: 20px;
       font-size: 10px;
       font-weight: 650;
}

.stock-status>span {
       width: 6px;
       height: 6px;
       border-radius: 50%;
}

.status-normal {
       color: #4ade80;
       background: #16a34a17;
}

.status-normal>span {
       background: #4ade80;
}

.status-low {
       color: #f87171;
       background: #dc262617;
}

.status-low>span {
       background: #f87171;
}

.table-actions {
       display: flex;
       gap: 6px;
}

.table-actions button {
       width: 31px;
       height: 31px;
       border: 1px solid var(--border-color, #273449);
       border-radius: 8px;
}

.table-actions button:hover {
       color: #60a5fa;
       border-color: #3b82f6;
}

.inventory-pagination {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       padding: 15px 22px;
       border-top: 1px solid var(--border-color, #253247);
}

.inventory-pagination>span {
       color: var(--text-muted, #64748b);
       font-size: 11px;
}

.inventory-pagination>div {
       display: flex;
       align-items: center;
       gap: 12px;
}

.inventory-pagination strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
}

.inventory-pagination button {
       display: flex;
       align-items: center;
       justify-content: center;
       width: 30px;
       height: 30px;
       color: var(--text-secondary, #94a3b8);
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
       border-radius: 7px;
       cursor: pointer;
}

.inventory-empty,
.inventory-loading {
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 12px;
       min-height: 260px;
       color: var(--text-muted, #64748b);
       text-align: center;
}

.inventory-empty>strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 14px;
}

.inventory-empty>span,
.inventory-loading>span {
       font-size: 11px;
}

.inventory-empty .btn-primary {
       margin-top: 8px;
}

.inventory-loading {
       flex-direction: row;
       min-height: 220px;
}

.toolbar-description {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 5px;
}

.toolbar-description strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 13px;
}

.toolbar-description span {
       color: var(--text-muted, #64748b);
       font-size: 11px;
}

.movement-badge {
       display: inline-flex;
       padding: 6px 9px;
       border-radius: 7px;
       font-size: 10px;
       font-weight: 700;
}

.movement-badge.positive {
       color: #4ade80;
       background: #16a34a18;
}

.movement-badge.negative {
       color: #f87171;
       background: #dc262618;
}

.movement-badge.neutral {
       color: #60a5fa;
       background: #2563eb18;
}

.inventory-modal-overlay {
       position: fixed;
       z-index: 1000;
       inset: 0;
       display: flex;
       align-items: center;
       justify-content: center;
       padding: 20px;
       background: #020617b8;
       backdrop-filter: blur(7px);
}

.inventory-modal {
       width: 100%;
       max-width: 530px;
       max-height: 90vh;
       overflow-y: auto;
       background: var(--card-bg, #111c2c);
       border: 1px solid var(--border-color, #334155);
       border-radius: 16px;
       box-shadow: 0 25px 80px #0008;
}

.modal-header {
       display: flex;
       align-items: flex-start;
       justify-content: space-between;
       gap: 15px;
       padding: 23px;
       border-bottom: 1px solid var(--border-color, #253247);
}

.modal-header h2 {
       margin: 6px 0;
       color: var(--text-primary, #f1f5f9);
       font-size: 20px;
}

.modal-close {
       display: flex;
       align-items: center;
       justify-content: center;
       width: 34px;
       height: 34px;
       color: var(--text-secondary, #94a3b8);
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
       border-radius: 9px;
       cursor: pointer;
}

.modal-form {
       display: flex;
       flex-direction: column;
       gap: 17px;
       padding: 23px;
}

.modal-form label {
       display: flex;
       flex-direction: column;
       gap: 8px;
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
       font-weight: 650;
}

.modal-form input,
.modal-form select,
.modal-form textarea {
       width: 100%;
       min-height: 41px;
       padding: 10px 12px;
       color: var(--text-primary, #e2e8f0);
       background: var(--input-bg, #0b1422);
       border: 1px solid var(--border-color, #273449);
       border-radius: 9px;
       outline: none;
       font: inherit;
       font-size: 12px;
}

.modal-form input:focus,
.modal-form select:focus,
.modal-form textarea:focus {
       border-color: #3b82f6;
}

.modal-form select option {
       background: #111c2c;
}

.modal-form textarea {
       resize: vertical;
}

.modal-form label small {
       color: var(--text-muted, #64748b);
       font-size: 10px;
       font-weight: 400;
}

.modal-form-grid {
       display: grid;
       grid-template-columns: 1fr 1fr;
       gap: 13px;
}

.form-info {
       display: flex;
       align-items: flex-start;
       gap: 9px;
       padding: 11px;
       color: #93c5fd;
       background: #2563eb12;
       border: 1px solid #2563eb30;
       border-radius: 9px;
       font-size: 10px;
       line-height: 1.6;
}

.form-info svg {
       flex-shrink: 0;
       margin-top: 1px;
}

.modal-actions {
       display: flex;
       justify-content: flex-end;
       gap: 9px;
       margin-top: 5px;
       padding-top: 17px;
       border-top: 1px solid var(--border-color, #253247);
}

.movement-current-stock {
       display: flex;
       align-items: center;
       justify-content: space-between;
       padding: 14px;
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
       border-radius: 10px;
}

.movement-current-stock span {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.movement-current-stock strong {
       color: #4ade80;
       font-size: 20px;
}

.details-modal {
       max-width: 620px;
}

.details-stock-grid {
       display: grid;
       grid-template-columns: repeat(4, 1fr);
       gap: 10px;
       padding: 20px 23px;
}

.details-stock-grid>div {
       display: flex;
       flex-direction: column;
       gap: 9px;
       padding: 13px;
       background: var(--surface-secondary, #182233);
       border: 1px solid var(--border-color, #273449);
       border-radius: 10px;
}

.details-stock-grid span {
       color: var(--text-muted, #64748b);
       font-size: 10px;
}

.details-stock-grid strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 18px;
}

.details-section {
       padding: 0 23px 22px;
}

.details-section-header {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 12px;
       margin-bottom: 15px;
}

.details-section-header h3 {
       margin: 0 0 5px;
       color: var(--text-primary, #e2e8f0);
       font-size: 13px;
}

.details-section-header p {
       margin: 0;
       color: var(--text-muted, #64748b);
       font-size: 10px;
}

.btn-secondary.compact {
       min-height: 34px;
       padding: 0 10px;
       font-size: 10px;
}

.detail-movement {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 12px;
       padding: 12px 0;
       border-bottom: 1px solid var(--border-color, #253247);
}

.detail-movement>div {
       display: flex;
       align-items: center;
       flex-wrap: wrap;
       gap: 9px;
}

.detail-movement small {
       color: var(--text-muted, #64748b);
       font-size: 10px;
}

.detail-movement>strong {
       font-size: 12px;
}

.details-empty {
       padding: 25px 10px;
       color: var(--text-muted, #64748b);
       font-size: 11px;
       text-align: center;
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
       .inventory-metrics {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }
}

@media (max-width: 700px) {
       .page-header {
              align-items: flex-start;
              flex-direction: column;
       }

       .header-actions {
              width: 100%;
       }

       .header-actions button {
              flex: 1;
       }

       .inventory-toolbar {
              flex-wrap: wrap;
       }

       .inventory-search {
              flex-basis: 100%;
              max-width: none;
       }

       .inventory-select {
              flex: 1;
       }

       .inventory-metrics {
              gap: 9px;
       }

       .inventory-metric {
              min-height: 90px;
              padding: 12px;
              gap: 9px;
       }

       .metric-icon {
              width: 35px;
              height: 35px;
       }

       .inventory-metric strong {
              font-size: 19px;
       }

       .inventory-metric small {
              font-size: 9px;
       }

       .details-stock-grid {
              grid-template-columns: repeat(2, 1fr);
       }

       .inventory-pagination {
              align-items: flex-start;
              flex-direction: column;
       }
}

@media (max-width: 420px) {
       .modal-form-grid {
              grid-template-columns: 1fr;
       }

       .inventory-metric {
              align-items: flex-start;
              flex-direction: column;
       }

       .inventory-modal-overlay {
              padding: 10px;
       }

       .modal-header,
       .modal-form {
              padding: 17px;
       }
}
</style>
