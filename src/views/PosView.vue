<script setup>
import { computed, onMounted, ref } from 'vue'
import Swal from 'sweetalert2'

import {
       Search,
       RefreshCw,
       ShoppingCart,
       Store,
       ShoppingBag,
       Package,
       Plus,
       Minus,
       Trash2,
       UserRound,
       CreditCard,
       Banknote,
       QrCode,
       X,
       Check,
       ChevronLeft,
       ChevronRight,
       LayoutGrid
} from 'lucide-vue-next'

import api from '../services/api'

const loading = ref(false)
const submitting = ref(false)

const products = ref([])
const categories = ref([])
const customers = ref([])
const combos = ref([])

const search = ref('')
const selectedCategory = ref('all')
const activeTab = ref('products')

const categoryList = ref(null)

const orderType = ref('COUNTER')
const fulfillment = ref('LOCAL')

const customerId = ref('')
const customerSearch = ref('')

const cart = ref([])

const paymentMethod = ref('PIX')
const cashReceived = ref('')
const orderNotes = ref('')

const showCheckout = ref(false)
const showCustomerList = ref(false)

const currency = value =>
       new Intl.NumberFormat('pt-BR', {
              style: 'currency',
              currency: 'BRL'
       }).format(Number(value || 0))

function getList(response) {
       const data = response?.data?.data ?? response?.data

       if (Array.isArray(data)) return data
       if (Array.isArray(data?.items)) return data.items
       if (Array.isArray(data?.results)) return data.results

       return []
}

function getProductPrice(product) {
       return Number(product.price ?? product.salePrice ?? 0)
}

const filteredProducts = computed(() => {
       const term = search.value.trim().toLowerCase()

       return products.value.filter(product => {
              const matchesSearch =
                     !term ||
                     product.name?.toLowerCase().includes(term) ||
                     product.description?.toLowerCase().includes(term)

              const categoryId =
                     product.categoryId ??
                     product.category?.id ??
                     ''

              const matchesCategory =
                     selectedCategory.value === 'all' ||
                     String(categoryId) === String(selectedCategory.value)

              return matchesSearch && matchesCategory
       })
})

const filteredCombos = computed(() => {
       const term = search.value.trim().toLowerCase()

       return combos.value.filter(combo =>
              !term || combo.name?.toLowerCase().includes(term)
       )
})

const filteredCustomers = computed(() => {
       const term = customerSearch.value.trim().toLowerCase()

       if (!term) return customers.value

       return customers.value.filter(customer =>
              customer.name?.toLowerCase().includes(term) ||
              customer.phone?.includes(term)
       )
})

const subtotal = computed(() =>
       cart.value.reduce(
              (total, item) => total + item.unitPrice * item.quantity,
              0
       )
)

const totalItems = computed(() =>
       cart.value.reduce((total, item) => total + item.quantity, 0)
)

const total = computed(() => subtotal.value)

const selectedCustomer = computed(() =>
       customers.value.find(
              customer => String(customer.id) === String(customerId.value)
       )
)

const cashChange = computed(() => {
       if (paymentMethod.value !== 'CASH') return 0

       return Math.max(
              Number(cashReceived.value || 0) - total.value,
              0
       )
})

const canFinalize = computed(() =>
       cart.value.length > 0 &&
       !submitting.value &&
       (
              paymentMethod.value !== 'CASH' ||
              Number(cashReceived.value || 0) >= total.value
       )
)

function scrollCategories(direction) {
       categoryList.value?.scrollBy({
              left: direction * 220,
              behavior: 'smooth'
       })
}

async function loadData() {
       loading.value = true

       try {
              const [
                     productsResponse,
                     customersResponse,
                     categoriesResponse,
                     combosResponse
              ] = await Promise.all([
                     api.get('/products'),
                     api.get('/customers'),
                     api.get('/categories'),
                     api.get('/combos')
              ])

              products.value = getList(productsResponse)
              customers.value = getList(customersResponse)
              categories.value = getList(categoriesResponse)
              combos.value = getList(combosResponse)
       } catch (error) {
              console.error('Erro ao carregar dados do PDV:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar o PDV',
                     text: error.response?.data?.message ||
                            'Não foi possível carregar os produtos e dados da venda.'
              })
       } finally {
              loading.value = false
       }
}

function addProduct(product) {
       const existing = cart.value.find(
              item => item.productId === product.id
       )

       if (existing) {
              existing.quantity++
              return
       }

       cart.value.push({
              key: `${product.id}-${Date.now()}`,
              productId: product.id,
              comboId: null,
              name: product.name,
              unitPrice: getProductPrice(product),
              quantity: 1,
              observations: '',
              addons: []
       })
}

function addCombo(combo) {
       const price = Number(combo.price ?? combo.salePrice ?? 0)

       cart.value.push({
              key: `combo-${combo.id}-${Date.now()}`,
              productId: null,
              comboId: combo.id,
              name: combo.name,
              unitPrice: price,
              quantity: 1,
              observations: '',
              addons: []
       })
}

function increaseQuantity(item) {
       item.quantity++
}

function decreaseQuantity(item) {
       if (item.quantity <= 1) {
              removeItem(item)
              return
       }

       item.quantity--
}

function removeItem(item) {
       cart.value = cart.value.filter(
              cartItem => cartItem.key !== item.key
       )
}

function clearCart() {
       cart.value = []
       orderNotes.value = ''
       customerId.value = ''
       cashReceived.value = ''
       paymentMethod.value = 'PIX'
}

function selectCustomer(customer) {
       customerId.value = customer.id
       showCustomerList.value = false
       customerSearch.value = ''
}

function openCheckout() {
       if (!cart.value.length) return

       showCheckout.value = true
}

function closeCheckout() {
       if (submitting.value) return

       showCheckout.value = false
}

async function finalizeSale() {
       if (!canFinalize.value) return

       submitting.value = true

       let createdOrderId = null

       try {
              const orderPayload = {
                     type: orderType.value,
                     fulfillment: fulfillment.value,
                     customerId: customerId.value || undefined,
                     notes: orderNotes.value.trim() || undefined,

                     items: cart.value.map(item => ({
                            ...(item.productId
                                   ? { productId: item.productId }
                                   : {}),

                            ...(item.comboId
                                   ? { comboId: item.comboId }
                                   : {}),

                            ...(item.variantId
                                   ? { variantId: item.variantId }
                                   : {}),

                            quantity: Number(item.quantity),

                            observations: item.observations?.trim() || undefined,

                            ...(item.productId
                                   ? {
                                          addons: (item.addons || []).map(addon => ({
                                                 addonId: addon.addonId,
                                                 quantity: Number(addon.quantity)
                                          }))
                                   }
                                   : {})
                     }))
              }

              const orderResponse = await api.post('/orders', orderPayload)

              const order = orderResponse.data?.data ?? orderResponse.data

              createdOrderId = order.id

              const paymentPayload = {
                     orderId: createdOrderId,
                     method: paymentMethod.value,
                     amount: Number(order.total ?? total.value),
                     ...(paymentMethod.value === 'CASH'
                            ? { cashReceived: Number(cashReceived.value) }
                            : {})
              }

              const paymentResponse = await api.post(
                     '/payments',
                     paymentPayload
              )

              const payment =
                     paymentResponse.data?.data ?? paymentResponse.data

              if (!payment?.id) {
                     throw new Error(
                            'O pedido foi criado, mas não foi possível identificar o pagamento registrado.'
                     )
              }

              await api.patch(`/payments/${payment.id}/confirm`)

              await Swal.fire({
                     icon: 'success',
                     title: 'Venda finalizada!',
                     text: `Pedido ${order.orderNumber ?? ''} registrado com sucesso.`,
                     confirmButtonText: 'Continuar',
                     confirmButtonColor: '#3b82f6'
              })

              clearCart()
              showCheckout.value = false
       } catch (error) {
              console.error('Erro ao finalizar venda:', error)

              const message = createdOrderId
                     ? 'O pedido foi criado, mas houve um problema ao registrar ou confirmar o pagamento. Verifique o pedido antes de tentar novamente.'
                     : error.response?.data?.message ||
                     error.message ||
                     'Não foi possível finalizar a venda.'

              await Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível concluir',
                     text: message,
                     confirmButtonText: 'Entendi',
                     confirmButtonColor: '#3b82f6'
              })
       } finally {
              submitting.value = false
       }
}

onMounted(loadData)
</script>

<template>
       <main class="pos-page">

              <!-- CABEÇALHO -->
              <header class="pos-welcome">
                     <div class="welcome-content">
                            <span class="eyebrow">
                                   <Store :size="15" />
                                   OPERAÇÃO
                            </span>

                            <h1>PDV</h1>

                            <p>
                                   Realize vendas presenciais de forma rápida e organizada.
                            </p>
                     </div>

                     <button class="finish-header-button" type="button" :disabled="!cart.length || submitting"
                            @click="openCheckout">
                            <CreditCard :size="18" />

                            <span>Finalizar pedido</span>

                            <span v-if="totalItems" class="header-cart-count">
                                   {{ totalItems }}
                            </span>
                     </button>
              </header>

              <!-- INDICADORES -->
              <section class="pos-stats">
                     <article class="glass-card pos-stat">
                            <div class="stat-icon blue">
                                   <Package :size="20" />
                            </div>

                            <div>
                                   <span>Produtos</span>
                                   <strong>{{ products.length }}</strong>
                            </div>
                     </article>

                     <article class="glass-card pos-stat">
                            <div class="stat-icon green">
                                   <ShoppingBag :size="20" />
                            </div>

                            <div>
                                   <span>Itens na venda</span>
                                   <strong>{{ totalItems }}</strong>
                            </div>
                     </article>

                     <article class="glass-card pos-stat">
                            <div class="stat-icon purple">
                                   <LayoutGrid :size="20" />
                            </div>

                            <div>
                                   <span>Combos</span>
                                   <strong>{{ combos.length }}</strong>
                            </div>
                     </article>
              </section>

              <!-- CATÁLOGO -->
              <section class="glass-card catalog-card">

                     <div class="section-heading">
                            <div>
                                   <h2>Catálogo</h2>
                                   <p>Selecione os produtos para adicionar à venda.</p>
                            </div>

                            <span class="result-count">
                                   {{ activeTab === 'products'
                                          ? filteredProducts.length
                                          : filteredCombos.length
                                   }}
                                   {{ activeTab === 'products' ? 'produtos' : 'combos' }}
                            </span>
                     </div>

                     <!-- ABAS -->
                     <div class="catalog-tabs">
                            <button type="button" :class="{ active: activeTab === 'products' }"
                                   @click="activeTab = 'products'">
                                   <Package :size="16" />
                                   Produtos
                            </button>

                            <button type="button" :class="{ active: activeTab === 'combos' }"
                                   @click="activeTab = 'combos'">
                                   <LayoutGrid :size="16" />
                                   Combos
                            </button>
                     </div>

                     <!-- BUSCA -->
                     <div class="catalog-search">
                            <Search :size="18" />

                            <input v-model="search" type="search" placeholder="Buscar produto..." />

                            <button v-if="search" type="button" aria-label="Limpar busca" @click="search = ''">
                                   <X :size="16" />
                            </button>
                     </div>

                     <!-- CATEGORIAS -->
                     <div v-if="activeTab === 'products'" class="category-navigation">
                            <button type="button" class="category-arrow" aria-label="Categorias anteriores"
                                   @click="scrollCategories(-1)">
                                   <ChevronLeft :size="19" />
                            </button>

                            <div ref="categoryList" class="category-list">
                                   <button type="button" :class="{ active: selectedCategory === 'all' }"
                                          @click="selectedCategory = 'all'">
                                          Todos
                                   </button>

                                   <button v-for="category in categories" :key="category.id" type="button" :class="{
                                          active: String(selectedCategory) === String(category.id)
                                   }" @click="selectedCategory = category.id">
                                          {{ category.name }}
                                   </button>
                            </div>

                            <button type="button" class="category-arrow" aria-label="Próximas categorias"
                                   @click="scrollCategories(1)">
                                   <ChevronRight :size="19" />
                            </button>
                     </div>

                     <!-- CARREGAMENTO -->
                     <div v-if="loading" class="catalog-state">
                            <RefreshCw :size="25" class="spinning" />
                            <span>Carregando catálogo...</span>
                     </div>

                     <!-- PRODUTOS -->
                     <template v-else-if="activeTab === 'products'">
                            <div v-if="!filteredProducts.length" class="catalog-state">
                                   <Package :size="30" />
                                   <strong>Nenhum produto encontrado</strong>
                                   <span>Tente alterar sua busca ou categoria.</span>
                            </div>

                            <div v-else class="product-grid">
                                   <button v-for="product in filteredProducts" :key="product.id" class="product-card"
                                          type="button" @click="addProduct(product)">
                                          <div class="product-image">
                                                 <img v-if="product.imageUrl || product.image"
                                                        :src="product.imageUrl || product.image" :alt="product.name" />

                                                 <Package v-else :size="30" />
                                          </div>

                                          <div class="product-info">
                                                 <strong>{{ product.name }}</strong>

                                                 <span>
                                                        {{ currency(getProductPrice(product)) }}
                                                 </span>
                                          </div>

                                          <span class="product-add">
                                                 <Plus :size="17" />
                                          </span>
                                   </button>
                            </div>
                     </template>

                     <!-- COMBOS -->
                     <template v-else>
                            <div v-if="!filteredCombos.length" class="catalog-state">
                                   <LayoutGrid :size="30" />
                                   <strong>Nenhum combo encontrado</strong>
                                   <span>Não há combos para exibir.</span>
                            </div>

                            <div v-else class="product-grid">
                                   <button v-for="combo in filteredCombos" :key="combo.id" class="product-card"
                                          type="button" @click="addCombo(combo)">
                                          <div class="product-image combo-image">
                                                 <LayoutGrid :size="30" />
                                          </div>

                                          <div class="product-info">
                                                 <strong>{{ combo.name }}</strong>

                                                 <span>
                                                        {{ currency(combo.price ?? combo.salePrice) }}
                                                 </span>
                                          </div>

                                          <span class="product-add">
                                                 <Plus :size="17" />
                                          </span>
                                   </button>
                            </div>
                     </template>
              </section>

              <!-- MODAL DE FINALIZAÇÃO -->
              <Teleport to="body">
                     <div v-if="showCheckout" class="pos-modal-overlay" @click.self="closeCheckout">
                            <section class="pos-modal checkout-modal">

                                   <header class="modal-header">
                                          <div>
                                                 <span class="eyebrow">FINALIZAÇÃO DO PEDIDO</span>
                                                 <h2>Concluir venda</h2>
                                                 <p>
                                                        Confira os itens e os dados antes de confirmar.
                                                 </p>
                                          </div>

                                          <button type="button" class="modal-close" :disabled="submitting"
                                                 @click="closeCheckout">
                                                 <X :size="20" />
                                          </button>
                                   </header>

                                   <!-- DADOS DA VENDA -->
                                   <section class="checkout-section">
                                          <div class="checkout-section-heading">
                                                 <div>
                                                        <h3>Dados da venda</h3>
                                                        <p>Defina como será o atendimento.</p>
                                                 </div>
                                          </div>

                                          <div class="sale-options">
                                                 <label>
                                                        <span>Tipo de venda</span>

                                                        <select v-model="orderType">
                                                               <option value="COUNTER">Balcão</option>
                                                               <option value="TABLE">Mesa</option>
                                                        </select>
                                                 </label>

                                                 <label>
                                                        <span>Atendimento</span>

                                                        <select v-model="fulfillment">
                                                               <option value="LOCAL">Consumo local</option>
                                                               <option value="PICKUP">Retirada</option>
                                                        </select>
                                                 </label>
                                          </div>

                                          <!-- CLIENTE -->
                                          <button class="customer-select" type="button"
                                                 @click="showCustomerList = true">
                                                 <span class="customer-icon">
                                                        <UserRound :size="18" />
                                                 </span>

                                                 <span class="customer-data">
                                                        <strong>
                                                               {{ selectedCustomer?.name || 'Identificar cliente' }}
                                                        </strong>

                                                        <small>
                                                               {{ selectedCustomer?.phone || 'Cliente não identificado'
                                                               }}
                                                        </small>
                                                 </span>

                                                 <Plus :size="17" />
                                          </button>
                                   </section>

                                   <!-- RESUMO DO CARRINHO -->
                                   <section class="checkout-section">
                                          <div class="checkout-section-heading">
                                                 <div>
                                                        <h3>Resumo do pedido</h3>
                                                        <p>
                                                               {{ totalItems }}
                                                               {{ totalItems === 1 ? 'item selecionado' : 'itens selecionados' }}
                                                        </p>
                                                 </div>

                                                 <button v-if="cart.length" type="button" class="clear-cart-button"
                                                        @click="clearCart">
                                                        <Trash2 :size="14" />
                                                        Limpar
                                                 </button>
                                          </div>

                                          <div v-if="!cart.length" class="checkout-empty">
                                                 <ShoppingCart :size="28" />
                                                 <strong>Venda vazia</strong>
                                                 <span>Adicione produtos ao catálogo para continuar.</span>
                                          </div>

                                          <div v-else class="checkout-cart-items">
                                                 <article v-for="item in cart" :key="item.key"
                                                        class="checkout-cart-item">
                                                        <div class="checkout-item-info">
                                                               <strong>{{ item.name }}</strong>

                                                               <span>
                                                                      {{ currency(item.unitPrice) }} cada
                                                               </span>

                                                               <b>
                                                                      {{ currency(item.unitPrice * item.quantity) }}
                                                               </b>
                                                        </div>

                                                        <div class="checkout-item-actions">
                                                               <div class="quantity-control">
                                                                      <button type="button"
                                                                             aria-label="Diminuir quantidade"
                                                                             @click="decreaseQuantity(item)">
                                                                             <Minus :size="13" />
                                                                      </button>

                                                                      <strong>{{ item.quantity }}</strong>

                                                                      <button type="button"
                                                                             aria-label="Aumentar quantidade"
                                                                             @click="increaseQuantity(item)">
                                                                             <Plus :size="13" />
                                                                      </button>
                                                               </div>

                                                               <button class="remove-item" type="button"
                                                                      title="Remover item" @click="removeItem(item)">
                                                                      <Trash2 :size="16" />
                                                               </button>
                                                        </div>
                                                 </article>
                                          </div>

                                          <!-- VALORES -->
                                          <div class="checkout-totals">
                                                 <div class="total-line">
                                                        <span>Subtotal</span>
                                                        <strong>{{ currency(subtotal) }}</strong>
                                                 </div>

                                                 <div class="total-line grand-total">
                                                        <span>Total do pedido</span>
                                                        <strong>{{ currency(total) }}</strong>
                                                 </div>
                                          </div>
                                   </section>

                                   <!-- PAGAMENTO -->
                                   <section class="checkout-section">
                                          <div class="checkout-section-heading">
                                                 <div>
                                                        <h3>Pagamento</h3>
                                                        <p>Selecione a forma de recebimento.</p>
                                                 </div>
                                          </div>

                                          <div class="payment-options">
                                                 <button type="button" :class="{ active: paymentMethod === 'PIX' }"
                                                        @click="paymentMethod = 'PIX'">
                                                        <QrCode :size="21" />
                                                        <span>Pix</span>
                                                 </button>

                                                 <button type="button" :class="{ active: paymentMethod === 'CASH' }"
                                                        @click="paymentMethod = 'CASH'">
                                                        <Banknote :size="21" />
                                                        <span>Dinheiro</span>
                                                 </button>

                                                 <button type="button"
                                                        :class="{ active: paymentMethod === 'CREDIT_CARD' }"
                                                        @click="paymentMethod = 'CREDIT_CARD'">
                                                        <CreditCard :size="21" />
                                                        <span>Crédito</span>
                                                 </button>

                                                 <button type="button"
                                                        :class="{ active: paymentMethod === 'DEBIT_CARD' }"
                                                        @click="paymentMethod = 'DEBIT_CARD'">
                                                        <CreditCard :size="21" />
                                                        <span>Débito</span>
                                                 </button>
                                          </div>

                                          <div v-if="paymentMethod === 'CASH'" class="cash-fields">
                                                 <label>
                                                        <span>Valor recebido</span>

                                                        <input v-model="cashReceived" type="number" min="0" step="0.01"
                                                               placeholder="0,00" />
                                                 </label>

                                                 <div class="change-preview">
                                                        <span>Troco</span>
                                                        <strong>{{ currency(cashChange) }}</strong>
                                                 </div>
                                          </div>
                                   </section>

                                   <!-- OBSERVAÇÕES -->
                                   <section class="checkout-section">
                                          <label class="notes-field">
                                                 <span>Observações do pedido</span>

                                                 <textarea v-model="orderNotes" rows="3"
                                                        placeholder="Observações opcionais..." />
                                          </label>
                                   </section>

                                   <!-- AÇÕES -->
                                   <footer class="modal-actions">
                                          <button type="button" class="cancel-button" :disabled="submitting"
                                                 @click="closeCheckout">
                                                 Voltar ao catálogo
                                          </button>

                                          <button type="button" class="confirm-button" :disabled="!canFinalize"
                                                 @click="finalizeSale">
                                                 <RefreshCw v-if="submitting" :size="17" class="spinning" />

                                                 <Check v-else :size="18" />

                                                 {{ submitting ? 'Processando...' : 'Confirmar venda' }}
                                          </button>
                                   </footer>
                            </section>
                     </div>
              </Teleport>

              <!-- MODAL DE CLIENTES -->
              <Teleport to="body">
                     <div v-if="showCustomerList" class="pos-modal-overlay customer-overlay"
                            @click.self="showCustomerList = false">
                            <section class="pos-modal customer-modal">

                                   <header class="modal-header">
                                          <div>
                                                 <span class="eyebrow">CLIENTES</span>
                                                 <h2>Identificar cliente</h2>
                                                 <p>
                                                        Selecione um cliente para associar à venda.
                                                 </p>
                                          </div>

                                          <button type="button" class="modal-close" @click="showCustomerList = false">
                                                 <X :size="20" />
                                          </button>
                                   </header>

                                   <div class="catalog-search customer-search">
                                          <Search :size="18" />

                                          <input v-model="customerSearch" type="search"
                                                 placeholder="Buscar por nome ou telefone..." />
                                   </div>

                                   <div class="customer-list">
                                          <button type="button" class="customer-option"
                                                 @click="customerId = ''; showCustomerList = false">
                                                 <span class="customer-icon">
                                                        <UserRound :size="18" />
                                                 </span>

                                                 <span>
                                                        <strong>Venda sem identificação</strong>
                                                        <small>Não associar cliente</small>
                                                 </span>
                                          </button>

                                          <button v-for="customer in filteredCustomers" :key="customer.id" type="button"
                                                 class="customer-option" @click="selectCustomer(customer)">
                                                 <span class="customer-icon">
                                                        <UserRound :size="18" />
                                                 </span>

                                                 <span>
                                                        <strong>{{ customer.name }}</strong>
                                                        <small>
                                                               {{ customer.phone || 'Sem telefone' }}
                                                        </small>
                                                 </span>

                                                 <Check v-if="String(customerId) === String(customer.id)" :size="18"
                                                        class="selected-check" />
                                          </button>

                                          <div v-if="!filteredCustomers.length" class="catalog-state">
                                                 Nenhum cliente encontrado.
                                          </div>
                                   </div>
                            </section>
                     </div>
              </Teleport>

       </main>
</template>

<style scoped>
/* BASE */

.pos-page {
       display: flex;
       flex-direction: column;
       gap: 16px;
       width: 100%;
       min-width: 0;
       padding-bottom: 25px;
       color: #e5e7eb;
}

.glass-card {
       min-width: 0;
       background: rgba(15, 23, 42, .68);
       border: 1px solid rgba(148, 163, 184, .13);
       border-radius: 14px;
       box-shadow: 0 8px 25px rgba(0, 0, 0, .12);
}

/* CABEÇALHO */

.pos-welcome {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 12px;
}

.welcome-content {
       display: flex;
       flex-direction: column;
       gap: 6px;
       min-width: 0;
}

.eyebrow {
       display: inline-flex;
       align-items: center;
       gap: 7px;
       color: #60a5fa;
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.1px;
}

.pos-welcome h1 {
       margin: 0;
       color: #f8fafc;
       font-size: 25px;
       font-weight: 750;
       letter-spacing: -.8px;
}

.pos-welcome p {
       max-width: 260px;
       margin: 0;
       color: #94a3b8;
       font-size: 12px;
       line-height: 1.5;
}

.finish-header-button {
       display: flex;
       align-items: center;
       justify-content: center;
       gap: 8px;
       min-height: 42px;
       flex-shrink: 0;
       padding: 0 12px;
       border: 0;
       border-radius: 10px;
       background: #2563eb;
       color: #fff;
       font-size: 11px;
       font-weight: 750;
       cursor: pointer;
       transition: .2s ease;
}

.finish-header-button:disabled {
       opacity: .4;
       cursor: not-allowed;
}

.header-cart-count {
       display: grid;
       place-items: center;
       min-width: 21px;
       height: 21px;
       padding: 0 5px;
       border-radius: 20px;
       background: rgba(255, 255, 255, .2);
       font-size: 10px;
}

/* INDICADORES */

.pos-stats {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       gap: 8px;
}

.pos-stat {
       display: flex;
       flex-direction: column;
       align-items: flex-start;
       gap: 9px;
       padding: 12px 10px;
       background: rgba(15, 23, 42, .68);
       border: 1px solid rgba(148, 163, 184, .13);
       border-radius: 14px;
}

.stat-icon {
       display: grid;
       place-items: center;
       width: 34px;
       height: 34px;
       border-radius: 10px;
}

.stat-icon.blue {
       color: #60a5fa;
       background: rgba(59, 130, 246, .13);
}

.stat-icon.green {
       color: #4ade80;
       background: rgba(34, 197, 94, .13);
}

.stat-icon.purple {
       color: #c084fc;
       background: rgba(168, 85, 247, .13);
}

.pos-stat div:last-child {
       display: flex;
       flex-direction: column;
       gap: 4px;
       min-width: 0;
}

.pos-stat span {
       color: #94a3b8;
       font-size: 10px;
}

.pos-stat strong {
       overflow: hidden;
       color: #f8fafc;
       font-size: 15px;
       font-weight: 750;
       text-overflow: ellipsis;
}

/* CATÁLOGO */

.catalog-card {
       min-width: 0;
       padding: 14px;
       background: rgba(15, 23, 42, .68);
       border: 1px solid rgba(148, 163, 184, .13);
       border-radius: 14px;
       box-shadow: 0 8px 25px rgba(0, 0, 0, .12);
}

.section-heading {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 10px;
       margin-bottom: 15px;
}

.section-heading h2,
.modal-header h2 {
       margin: 0 0 5px;
       color: #f8fafc;
       font-size: 16px;
       font-weight: 750;
}

.section-heading p,
.modal-header p {
       margin: 0;
       color: #94a3b8;
       font-size: 11px;
       line-height: 1.45;
}

.result-count {
       color: #94a3b8;
       font-size: 10px;
       white-space: nowrap;
}

/* ABAS */

.catalog-tabs {
       display: flex;
       gap: 5px;
       margin-bottom: 12px;
       padding: 4px;
       border-radius: 10px;
       background: rgba(2, 6, 23, .4);
}

.catalog-tabs button {
       display: flex;
       flex: 1;
       justify-content: center;
       align-items: center;
       gap: 7px;
       min-height: 40px;
       padding: 0 8px;
       border: 0;
       border-radius: 8px;
       background: transparent;
       color: #94a3b8;
       font-size: 12px;
       font-weight: 650;
       cursor: pointer;
}

.catalog-tabs button.active {
       background: rgba(59, 130, 246, .16);
       color: #93c5fd;
}

/* BUSCA */

.catalog-search {
       display: flex;
       align-items: center;
       gap: 9px;
       min-height: 43px;
       padding: 0 11px;
       border: 1px solid rgba(148, 163, 184, .15);
       border-radius: 10px;
       background: rgba(2, 6, 23, .35);
       color: #64748b;
}

.catalog-search:focus-within {
       border-color: rgba(96, 165, 250, .5);
}

.catalog-search input {
       width: 100%;
       min-width: 0;
       border: 0;
       outline: 0;
       background: transparent;
       color: #f1f5f9;
       font-size: 13px;
}

.catalog-search input::placeholder {
       color: #64748b;
}

.catalog-search button {
       display: grid;
       place-items: center;
       flex-shrink: 0;
       width: 30px;
       height: 30px;
       border: 0;
       background: transparent;
       color: #94a3b8;
       cursor: pointer;
}

/* CATEGORIAS */

.category-navigation {
       display: flex;
       align-items: center;
       gap: 6px;
       width: 100%;
       min-width: 0;
       padding: 12px 0;
}

.category-list {
       display: flex;
       flex: 1;
       align-items: center;
       gap: 7px;
       min-width: 0;
       overflow-x: auto;
       scroll-behavior: smooth;
       scrollbar-width: none;
       -ms-overflow-style: none;
}

.category-list::-webkit-scrollbar {
       display: none;
}

.category-list button {
       flex-shrink: 0;
       min-height: 34px;
       padding: 0 12px;
       border: 1px solid rgba(148, 163, 184, .15);
       border-radius: 20px;
       background: rgba(30, 41, 59, .45);
       color: #94a3b8;
       font-size: 11px;
       font-weight: 600;
       white-space: nowrap;
       cursor: pointer;
       transition: .2s ease;
}

.category-list button.active {
       border-color: rgba(96, 165, 250, .4);
       background: rgba(59, 130, 246, .15);
       color: #93c5fd;
}

.category-arrow {
       display: grid;
       place-items: center;
       flex-shrink: 0;
       width: 30px;
       height: 30px;
       border: 1px solid rgba(148, 163, 184, .16);
       border-radius: 8px;
       background: rgba(30, 41, 59, .65);
       color: #94a3b8;
       cursor: pointer;
       transition: .2s ease;
}

.category-arrow:active {
       background: rgba(59, 130, 246, .2);
       color: #93c5fd;
}

/* PRODUTOS */

.product-grid {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 9px;
}

.product-card {
       position: relative;
       display: flex;
       flex-direction: column;
       min-width: 0;
       padding: 8px;
       border: 1px solid rgba(148, 163, 184, .12);
       border-radius: 11px;
       background: rgba(30, 41, 59, .34);
       text-align: left;
       cursor: pointer;
       transition: .2s ease;
}

.product-card:active {
       transform: scale(.98);
       border-color: rgba(96, 165, 250, .4);
}

.product-image {
       display: grid;
       place-items: center;
       width: 100%;
       height: 100px;
       overflow: hidden;
       border-radius: 8px;
       background: rgba(2, 6, 23, .4);
       color: #64748b;
}

.product-image img {
       width: 100%;
       height: 100%;
       object-fit: cover;
}

.combo-image {
       color: #c084fc;
}

.product-info {
       display: flex;
       flex-direction: column;
       gap: 5px;
       min-width: 0;
       padding: 10px 2px 4px;
}

.product-info strong {
       overflow: hidden;
       color: #e2e8f0;
       font-size: 11px;
       font-weight: 650;
       text-overflow: ellipsis;
       white-space: nowrap;
}

.product-info span {
       color: #4ade80;
       font-size: 13px;
       font-weight: 750;
}

.product-add {
       position: absolute;
       top: 13px;
       right: 13px;
       display: grid;
       place-items: center;
       width: 28px;
       height: 28px;
       border: 1px solid rgba(96, 165, 250, .25);
       border-radius: 8px;
       background: rgba(15, 23, 42, .9);
       color: #93c5fd;
}

.catalog-state {
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 10px;
       min-height: 190px;
       color: #64748b;
       font-size: 12px;
       text-align: center;
}

.catalog-state strong {
       color: #cbd5e1;
}

/* MODAIS */

.pos-modal-overlay {
       position: fixed;
       z-index: 1000;
       inset: 0;
       display: flex;
       align-items: flex-end;
       justify-content: center;
       padding: 10px;
       padding-bottom: max(10px, env(safe-area-inset-bottom));
       background: rgba(2, 6, 23, .78);
       backdrop-filter: blur(7px);
}

.pos-modal {
       width: 100%;
       max-width: 560px;
       max-height: 94dvh;
       overflow-y: auto;
       overscroll-behavior: contain;
       padding: 18px;
       border: 1px solid rgba(148, 163, 184, .18);
       border-radius: 17px;
       background: #111c30;
       box-shadow: 0 25px 80px rgba(0, 0, 0, .4);
}

.modal-header {
       display: flex;
       justify-content: space-between;
       align-items: flex-start;
       gap: 12px;
       margin-bottom: 18px;
}

.modal-header h2 {
       margin-top: 8px;
       font-size: 19px;
}

.modal-close {
       display: grid;
       place-items: center;
       width: 36px;
       height: 36px;
       flex-shrink: 0;
       border: 1px solid rgba(148, 163, 184, .15);
       border-radius: 9px;
       background: rgba(30, 41, 59, .6);
       color: #94a3b8;
       cursor: pointer;
}

.modal-close:disabled {
       opacity: .5;
       cursor: not-allowed;
}

/* SEÇÕES DO CHECKOUT */

.checkout-section {
       display: flex;
       flex-direction: column;
       gap: 12px;
       padding: 16px 0;
       border-top: 1px solid rgba(148, 163, 184, .12);
}

.checkout-section:first-of-type {
       border-top: 0;
       padding-top: 0;
}

.checkout-section-heading {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 10px;
}

.checkout-section-heading h3 {
       margin: 0 0 4px;
       color: #e2e8f0;
       font-size: 13px;
       font-weight: 750;
}

.checkout-section-heading p {
       margin: 0;
       color: #64748b;
       font-size: 10px;
}

.checkout-empty {
       display: flex;
       flex-direction: column;
       align-items: center;
       gap: 8px;
       padding: 25px 10px;
       color: #64748b;
       text-align: center;
}

.checkout-empty strong {
       color: #cbd5e1;
       font-size: 12px;
}

.checkout-empty span {
       font-size: 10px;
}

/* DADOS DA VENDA */

.sale-options {
       display: grid;
       grid-template-columns: 1fr 1fr;
       gap: 9px;
}

.sale-options label,
.cash-fields label,
.notes-field {
       display: flex;
       flex-direction: column;
       gap: 7px;
       min-width: 0;
}

.sale-options label span,
.cash-fields label span,
.notes-field span {
       color: #94a3b8;
       font-size: 10px;
       font-weight: 650;
}

.sale-options select,
.cash-fields input,
.notes-field textarea {
       width: 100%;
       min-width: 0;
       min-height: 42px;
       padding: 0 10px;
       border: 1px solid rgba(148, 163, 184, .16);
       border-radius: 9px;
       outline: 0;
       background: rgba(2, 6, 23, .42);
       color: #e2e8f0;
       font: inherit;
       font-size: 12px;
}

.sale-options select:focus,
.cash-fields input:focus,
.notes-field textarea:focus {
       border-color: rgba(96, 165, 250, .5);
}

.sale-options option {
       background: #0f172a;
}

/* CLIENTE */

.customer-select {
       display: flex;
       align-items: center;
       gap: 10px;
       width: 100%;
       min-height: 58px;
       padding: 9px 10px;
       border: 1px solid rgba(148, 163, 184, .14);
       border-radius: 10px;
       background: rgba(30, 41, 59, .32);
       color: #94a3b8;
       text-align: left;
       cursor: pointer;
}

.customer-icon {
       display: grid;
       place-items: center;
       width: 35px;
       height: 35px;
       flex-shrink: 0;
       border-radius: 9px;
       background: rgba(59, 130, 246, .13);
       color: #60a5fa;
}

.customer-data {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 4px;
       min-width: 0;
}

.customer-data strong {
       overflow: hidden;
       color: #e2e8f0;
       font-size: 12px;
       text-overflow: ellipsis;
       white-space: nowrap;
}

.customer-data small {
       color: #64748b;
       font-size: 10px;
}

/* ITENS DO PEDIDO */

.checkout-cart-items {
       display: flex;
       flex-direction: column;
       gap: 0;
       max-height: 240px;
       overflow-y: auto;
       padding-right: 3px;
}

.checkout-cart-item {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 10px;
       padding: 12px 0;
       border-bottom: 1px solid rgba(148, 163, 184, .1);
}

.checkout-item-info {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 4px;
       min-width: 0;
}

.checkout-item-info strong {
       overflow: hidden;
       color: #e2e8f0;
       font-size: 12px;
       text-overflow: ellipsis;
       white-space: nowrap;
}

.checkout-item-info span {
       color: #64748b;
       font-size: 10px;
}

.checkout-item-info b {
       color: #4ade80;
       font-size: 12px;
}

.checkout-item-actions {
       display: flex;
       align-items: center;
       gap: 7px;
}

.quantity-control {
       display: flex;
       align-items: center;
       gap: 6px;
       padding: 4px;
       border: 1px solid rgba(148, 163, 184, .13);
       border-radius: 8px;
       background: rgba(2, 6, 23, .3);
}

.quantity-control button {
       display: grid;
       place-items: center;
       width: 27px;
       height: 27px;
       border: 0;
       border-radius: 6px;
       background: rgba(51, 65, 85, .6);
       color: #cbd5e1;
       cursor: pointer;
}

.quantity-control strong {
       min-width: 13px;
       color: #f8fafc;
       font-size: 11px;
       text-align: center;
}

.remove-item {
       display: grid;
       place-items: center;
       width: 31px;
       height: 31px;
       border: 0;
       border-radius: 8px;
       background: rgba(244, 63, 94, .1);
       color: #fb7185;
       cursor: pointer;
}

/* VALORES */

.checkout-totals {
       display: flex;
       flex-direction: column;
       gap: 11px;
       padding-top: 14px;
       border-top: 1px solid rgba(148, 163, 184, .13);
}

.total-line {
       display: flex;
       justify-content: space-between;
       align-items: center;
       color: #94a3b8;
       font-size: 11px;
}

.total-line strong {
       color: #e2e8f0;
       font-size: 12px;
}

.grand-total {
       color: #f8fafc;
       font-size: 13px;
}

.grand-total strong {
       color: #4ade80;
       font-size: 23px;
       font-weight: 800;
}

.clear-cart-button {
       display: flex;
       justify-content: center;
       align-items: center;
       gap: 6px;
       min-height: 30px;
       padding: 0 8px;
       border: 0;
       background: transparent;
       color: #fb7185;
       font-size: 10px;
       font-weight: 650;
       cursor: pointer;
}

/* PAGAMENTO */

.payment-options {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 8px;
}

.payment-options button {
       display: flex;
       flex-direction: row;
       align-items: center;
       justify-content: center;
       gap: 9px;
       min-height: 48px;
       border: 1px solid rgba(148, 163, 184, .15);
       border-radius: 10px;
       background: rgba(30, 41, 59, .4);
       color: #94a3b8;
       font-size: 11px;
       cursor: pointer;
}

.payment-options button.active {
       border-color: rgba(96, 165, 250, .55);
       background: rgba(59, 130, 246, .13);
       color: #93c5fd;
}

.cash-fields {
       display: flex;
       flex-direction: column;
       gap: 12px;
}

.cash-fields input {
       min-height: 45px;
       font-size: 14px;
}

.change-preview {
       display: flex;
       justify-content: space-between;
       padding: 12px;
       border-radius: 9px;
       background: rgba(34, 197, 94, .08);
       color: #94a3b8;
       font-size: 12px;
}

.change-preview strong {
       color: #4ade80;
       font-size: 14px;
}

.notes-field textarea {
       min-height: 75px;
       padding: 11px;
       resize: vertical;
}

/* AÇÕES DO MODAL */

.modal-actions {
       display: flex;
       flex-direction: column-reverse;
       gap: 9px;
       padding-top: 15px;
       border-top: 1px solid rgba(148, 163, 184, .12);
}

.cancel-button {
       min-height: 43px;
       padding: 0 16px;
       border: 1px solid rgba(148, 163, 184, .18);
       border-radius: 9px;
       background: transparent;
       color: #cbd5e1;
       font-size: 12px;
       font-weight: 650;
       cursor: pointer;
}

.confirm-button {
       display: flex;
       justify-content: center;
       align-items: center;
       gap: 9px;
       min-height: 46px;
       padding: 0 15px;
       border: 0;
       border-radius: 10px;
       background: #2563eb;
       color: #fff;
       font-size: 12px;
       font-weight: 750;
       cursor: pointer;
       transition: .2s ease;
}

.confirm-button:disabled {
       opacity: .4;
       cursor: not-allowed;
}

.cancel-button:disabled {
       opacity: .5;
       cursor: not-allowed;
}

/* CLIENTES */

.customer-overlay {
       z-index: 1010;
}

.customer-modal {
       max-width: 450px;
}

.customer-search {
       margin-bottom: 13px;
}

.customer-list {
       display: flex;
       flex-direction: column;
       gap: 7px;
       max-height: 45vh;
       overflow-y: auto;
}

.customer-option {
       display: flex;
       align-items: center;
       gap: 10px;
       width: 100%;
       min-height: 57px;
       padding: 9px;
       border: 1px solid rgba(148, 163, 184, .1);
       border-radius: 10px;
       background: rgba(30, 41, 59, .35);
       color: #cbd5e1;
       text-align: left;
       cursor: pointer;
}

.customer-option>span:nth-child(2) {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 4px;
       min-width: 0;
}

.customer-option strong {
       color: #e2e8f0;
       font-size: 12px;
}

.customer-option small {
       color: #64748b;
       font-size: 10px;
}

.selected-check {
       color: #4ade80;
}

/* ANIMAÇÕES */

.spinning {
       animation: spin 1s linear infinite;
}

@keyframes spin {
       to {
              transform: rotate(360deg);
       }
}

/* TABLET */

@media (min-width: 600px) {
       .pos-page {
              gap: 19px;
       }

       .pos-welcome h1 {
              font-size: 28px;
       }

       .pos-welcome p {
              max-width: none;
              font-size: 13px;
       }

       .finish-header-button {
              min-height: 44px;
              padding: 0 17px;
              font-size: 12px;
       }

       .pos-stats {
              gap: 12px;
       }

       .pos-stat {
              flex-direction: row;
              align-items: center;
              gap: 12px;
              padding: 15px;
       }

       .stat-icon {
              width: 42px;
              height: 42px;
       }

       .pos-stat span {
              font-size: 11px;
       }

       .pos-stat strong {
              font-size: 19px;
       }

       .catalog-card {
              padding: 18px;
       }

       .product-grid {
              grid-template-columns: repeat(3, minmax(0, 1fr));
              gap: 11px;
       }

       .product-image {
              height: 115px;
       }

       .product-info strong {
              font-size: 12px;
       }

       .product-info span {
              font-size: 14px;
       }

       .pos-modal-overlay {
              align-items: center;
              padding: 20px;
       }

       .pos-modal {
              max-height: 90vh;
              padding: 23px;
       }

       .modal-actions {
              flex-direction: row;
              justify-content: flex-end;
       }

       .modal-actions button {
              width: auto;
       }

       .payment-options {
              grid-template-columns: repeat(4, minmax(0, 1fr));
       }

       .payment-options button {
              flex-direction: column;
              min-height: 70px;
       }
}

/* DESKTOP */

@media (min-width: 1024px) {
       .pos-page {
              gap: 22px;
       }

       .catalog-card {
              padding: 20px;
       }

       .product-grid {
              grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
              gap: 12px;
       }

       .product-image {
              height: 105px;
       }

       .product-card:hover {
              transform: translateY(-2px);
              border-color: rgba(96, 165, 250, .4);
              background: rgba(30, 41, 59, .7);
       }

       .category-list button:hover {
              border-color: rgba(96, 165, 250, .35);
              color: #cbd5e1;
       }

       .category-arrow:hover {
              border-color: rgba(96, 165, 250, .4);
              background: rgba(59, 130, 246, .15);
              color: #93c5fd;
       }

       .finish-header-button:hover,
       .confirm-button:hover {
              background: #1d4ed8;
       }
}

/* NOTEBOOK */

@media (min-width: 1024px) and (max-width: 1250px) {
       .product-grid {
              grid-template-columns: repeat(auto-fill, minmax(125px, 1fr));
       }
}

/* CELULARES PEQUENOS */

@media (max-width: 380px) {
       .pos-page {
              gap: 12px;
       }

       .pos-stat {
              padding: 9px 7px;
       }

       .pos-stat strong {
              font-size: 13px;
       }

       .pos-stat span {
              font-size: 9px;
       }

       .finish-header-button {
              gap: 5px;
              padding: 0 9px;
              font-size: 10px;
       }

       .finish-header-button svg {
              width: 16px;
       }

       .catalog-card {
              padding: 11px;
       }

       .product-grid {
              gap: 7px;
       }

       .product-image {
              height: 85px;
       }

       .product-info strong {
              font-size: 10px;
       }

       .pos-modal {
              padding: 14px;
       }

       .checkout-cart-item {
              gap: 6px;
       }

       .checkout-item-actions {
              gap: 4px;
       }

       .quantity-control {
              gap: 3px;
       }

       .quantity-control button {
              width: 24px;
              height: 26px;
       }
}
</style>
