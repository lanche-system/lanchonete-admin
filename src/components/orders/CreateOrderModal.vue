<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
       X, Search, Plus, Minus, Trash2, ShoppingBag,
       UserRound, MapPin, LoaderCircle, ChevronDown
} from 'lucide-vue-next'

import Swal from 'sweetalert2'
import api from '../../services/api'

const props = defineProps({
       open: {
              type: Boolean,
              default: false
       }
})

const emit = defineEmits(['close', 'created'])

const loading = ref(false)
const loadingProducts = ref(false)
const loadingCustomers = ref(false)
const loadingAddresses = ref(false)
const loadingZones = ref(false)

const products = ref([])
const customers = ref([])
const addresses = ref([])
const zones = ref([])

const productSearch = ref('')
const customerSearch = ref('')

const type = ref('WHATSAPP')
const fulfillment = ref('PICKUP')

const customerId = ref('')
const addressId = ref('')
const deliveryZoneId = ref('')

const notes = ref('')
const scheduledFor = ref('')

const cart = ref([])

const selectedProduct = ref(null)
const selectedVariant = ref('')
const selectedAddons = ref([])
const productQuantity = ref(1)
const productObservations = ref('')

const filteredProducts = computed(() => {
       const search = productSearch.value.trim().toLowerCase()

       if (!search) return products.value

       return products.value.filter(product =>
              product.name?.toLowerCase().includes(search)
       )
})

const filteredCustomers = computed(() => {
       const search = customerSearch.value.trim().toLowerCase()

       if (!search) return customers.value

       return customers.value.filter(customer =>
              customer.name?.toLowerCase().includes(search) ||
              customer.phone?.includes(search)
       )
})

const selectedCustomer = computed(() =>
       customers.value.find(customer => customer.id === customerId.value)
)

const selectedAddress = computed(() =>
       addresses.value.find(address => address.id === addressId.value)
)

const selectedZone = computed(() =>
       zones.value.find(zone => zone.id === deliveryZoneId.value)
)

const cartTotal = computed(() =>
       cart.value.reduce((total, item) => total + item.total, 0)
)

const deliveryFee = computed(() =>
       fulfillment.value === 'DELIVERY'
              ? Number(selectedZone.value?.fee || 0)
              : 0
)

const orderTotal = computed(() => cartTotal.value + deliveryFee.value)

const selectedProductPrice = computed(() => {
       if (!selectedProduct.value) return 0

       const variant = selectedProduct.value.variants?.find(
              item => item.id === selectedVariant.value
       )

       return Number(variant?.price ?? selectedProduct.value.price ?? 0)
})

const selectedAddonsTotal = computed(() => {
       if (!selectedProduct.value) return 0

       return selectedAddons.value.reduce((total, selected) => {
              const addon = selectedProduct.value.addons?.find(
                     item => item.addonId === selected.addonId
              )

              if (!addon || addon.isIncluded) return total

              return total + Number(addon.price || 0) * selected.quantity
       }, 0)
})

const currentItemTotal = computed(() =>
       (selectedProductPrice.value + selectedAddonsTotal.value) *
       productQuantity.value
)

function money(value) {
       return Number(value || 0).toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL'
       })
}

function close() {
       if (loading.value) return
       emit('close')
}

function reset() {
       type.value = 'WHATSAPP'
       fulfillment.value = 'PICKUP'

       customerId.value = ''
       addressId.value = ''
       deliveryZoneId.value = ''

       notes.value = ''
       scheduledFor.value = ''

       productSearch.value = ''
       customerSearch.value = ''

       cart.value = []
       selectedProduct.value = null
       selectedVariant.value = ''
       selectedAddons.value = []
       productQuantity.value = 1
       productObservations.value = ''
}

async function loadProducts() {
       loadingProducts.value = true

       try {
              const response = await api.get('/products')
              products.value = response.data.data || []
       } catch (error) {
              console.error('Erro ao carregar produtos:', error)
              Swal.fire('Erro', 'Não foi possível carregar os produtos.', 'error')
       } finally {
              loadingProducts.value = false
       }
}

async function loadCustomers(search = '') {
       loadingCustomers.value = true

       try {
              const response = await api.get('/customers', {
                     params: { search }
              })

              customers.value = response.data.data || []
       } catch (error) {
              console.error('Erro ao carregar clientes:', error)
       } finally {
              loadingCustomers.value = false
       }
}

async function loadZones() {
       loadingZones.value = true

       try {
              const response = await api.get('/delivery-zones', {
                     params: {
                            isActive: true,
                            page: 1,
                            limit: 100
                     }
              })

              zones.value = response.data.data || []
       } catch (error) {
              console.error('Erro ao carregar regiões:', error)
              Swal.fire('Erro', 'Não foi possível carregar as regiões de entrega.', 'error')
       } finally {
              loadingZones.value = false
       }
}

async function loadAddresses() {
       if (!customerId.value) {
              addresses.value = []
              addressId.value = ''
              return
       }

       loadingAddresses.value = true

       try {
              const response = await api.get(
                     `/customers/${customerId.value}/addresses`
              )

              addresses.value = response.data.data || []

              const defaultAddress = addresses.value.find(item => item.isDefault)
              addressId.value = defaultAddress?.id || ''
       } catch (error) {
              console.error('Erro ao carregar endereços:', error)
              Swal.fire('Erro', 'Não foi possível carregar os endereços do cliente.', 'error')
       } finally {
              loadingAddresses.value = false
       }
}

async function selectProduct(product) {
       selectedProduct.value = {
              ...product,
              variants: [],
              addons: []
       }

       selectedVariant.value = ''
       selectedAddons.value = []
       productQuantity.value = 1
       productObservations.value = ''

       const requests = []

       if (product.hasVariants) {
              requests.push(
                     api.get(`/products/${product.id}/variants`)
                            .then(response => {
                                   selectedProduct.value.variants = response.data.data || []
                            })
              )
       }

       requests.push(
              api.get(`/products/${product.id}/addons`)
                     .then(response => {
                            selectedProduct.value.addons = response.data.data || []
                     })
       )

       try {
              await Promise.all(requests)
       } catch (error) {
              console.error('Erro ao carregar opções do produto:', error)
              Swal.fire('Erro', 'Não foi possível carregar as opções do produto.', 'error')
       }
}

function toggleAddon(addon) {
       const index = selectedAddons.value.findIndex(
              item => item.addonId === addon.addonId
       )

       if (index >= 0) {
              selectedAddons.value.splice(index, 1)
              return
       }

       selectedAddons.value.push({
              addonId: addon.addonId,
              quantity: 1
       })
}

function isAddonSelected(addonId) {
       return selectedAddons.value.some(
              item => item.addonId === addonId
       )
}

function addProductToCart() {
       if (!selectedProduct.value) return

       if (
              selectedProduct.value.hasVariants &&
              selectedProduct.value.variants.length &&
              !selectedVariant.value
       ) {
              Swal.fire('Atenção', 'Selecione uma variante do produto.', 'warning')
              return
       }

       cart.value.push({
              productId: selectedProduct.value.id,
              variantId: selectedVariant.value || undefined,
              name: selectedProduct.value.name,
              variantName: selectedProduct.value.variants.find(
                     item => item.id === selectedVariant.value
              )?.name || '',
              quantity: productQuantity.value,
              observations: productObservations.value.trim(),
              addons: selectedAddons.value.map(item => ({
                     addonId: item.addonId,
                     quantity: item.quantity
              })),
              total: currentItemTotal.value
       })

       selectedProduct.value = null
       selectedVariant.value = ''
       selectedAddons.value = []
       productQuantity.value = 1
       productObservations.value = ''
}

function removeCartItem(index) {
       cart.value.splice(index, 1)
}

function changeQuantity(index, amount) {
       const item = cart.value[index]
       const next = item.quantity + amount

       if (next < 1 || next > 99) return

       const unitTotal = item.total / item.quantity

       item.quantity = next
       item.total = unitTotal * next
}

function buildPayload() {
       return {
              type: type.value,
              fulfillment: fulfillment.value,

              ...(customerId.value
                     ? { customerId: customerId.value }
                     : {}),

              ...(fulfillment.value === 'DELIVERY'
                     ? {
                            addressId: addressId.value,
                            deliveryZoneId: deliveryZoneId.value
                     }
                     : {}),

              notes: notes.value.trim() || null,

              scheduledFor: scheduledFor.value
                     ? new Date(scheduledFor.value).toISOString()
                     : null,

              items: cart.value.map(item => ({
                     productId: item.productId,
                     ...(item.variantId ? { variantId: item.variantId } : {}),
                     quantity: item.quantity,
                     observations: item.observations || null,
                     ...(item.addons.length
                            ? { addons: item.addons }
                            : {})
              }))
       }
}

async function submitOrder() {
       if (!cart.value.length) {
              Swal.fire('Atenção', 'Adicione pelo menos um produto ao pedido.', 'warning')
              return
       }

       if (fulfillment.value === 'DELIVERY') {
              if (!customerId.value || !addressId.value || !deliveryZoneId.value) {
                     Swal.fire(
                            'Atenção',
                            'Para entrega, selecione cliente, endereço e região.',
                            'warning'
                     )
                     return
              }
       }

       if (
              fulfillment.value === 'LOCAL' &&
              !['COUNTER', 'TABLE'].includes(type.value)
       ) {
              Swal.fire(
                     'Atenção',
                     'Consumo local só pode ser utilizado em pedidos de balcão ou mesa.',
                     'warning'
              )
              return
       }

       loading.value = true

       try {
              await api.post('/orders', buildPayload())

              emit('created')
              emit('close')
              reset()

              await Swal.fire({
                     icon: 'success',
                     title: 'Pedido criado!',
                     text: 'O pedido foi registrado com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao criar pedido:', error)

              const message =
                     error.response?.data?.message ||
                     'Não foi possível criar o pedido.'

              Swal.fire('Erro', message, 'error')
       } finally {
              loading.value = false
       }
}

watch(customerId, () => {
       addressId.value = ''
       addresses.value = []

       if (customerId.value && fulfillment.value === 'DELIVERY') {
              loadAddresses()
       }
})

watch(fulfillment, value => {
       if (value === 'DELIVERY') {
              if (!customers.value.length) loadCustomers()
              if (!zones.value.length) loadZones()
              if (customerId.value) loadAddresses()
       } else {
              addressId.value = ''
              deliveryZoneId.value = ''
              addresses.value = []
       }

       if (value === 'LOCAL' && !['COUNTER', 'TABLE'].includes(type.value)) {
              type.value = 'COUNTER'
       }
})

watch(type, value => {
       if (
              fulfillment.value === 'LOCAL' &&
              !['COUNTER', 'TABLE'].includes(value)
       ) {
              type.value = 'COUNTER'
       }
})

watch(() => props.open, value => {
       if (value) {
              reset()

              if (!products.value.length) loadProducts()
              if (!customers.value.length) loadCustomers()
       }
})

watch(() => props.open, value => {
       document.body.style.overflow = value ? 'hidden' : ''
})

onBeforeUnmount(() => {
       document.body.style.overflow = ''
})
</script>

<template>
       <Teleport to="body">
              <Transition name="order-modal">
                     <div v-if="open" class="create-order-overlay" @click.self="close">
                            <section class="create-order-modal">
                                   <header class="modal-header">
                                          <div>
                                                 <span class="modal-eyebrow">GERENCIAMENTO</span>
                                                 <h2>Novo pedido</h2>
                                                 <p>Registre um pedido manualmente.</p>
                                          </div>

                                          <button class="close-button" type="button" @click="close">
                                                 <X :size="21" />
                                          </button>
                                   </header>

                                   <div class="modal-content">
                                          <section class="form-section">
                                                 <h3>Informações do pedido</h3>

                                                 <div class="form-grid">
                                                        <label>
                                                               <span>Origem do pedido</span>

                                                               <select v-model="type">
                                                                      <option value="COUNTER">Balcão</option>
                                                                      <option value="TABLE">Mesa</option>
                                                                      <option value="ONLINE">Online</option>
                                                                      <option value="WHATSAPP">WhatsApp</option>
                                                               </select>
                                                        </label>

                                                        <label>
                                                               <span>Modalidade</span>

                                                               <select v-model="fulfillment">
                                                                      <option value="PICKUP">Retirada</option>
                                                                      <option value="DELIVERY">Entrega</option>
                                                                      <option v-if="['COUNTER', 'TABLE'].includes(type)"
                                                                             value="LOCAL">
                                                                             Consumo local
                                                                      </option>
                                                               </select>
                                                        </label>
                                                 </div>
                                          </section>

                                          <section class="form-section">
                                                 <h3>
                                                        <UserRound :size="17" />
                                                        Cliente
                                                 </h3>

                                                 <input v-model="customerSearch" type="search"
                                                        placeholder="Buscar cliente por nome ou telefone..."
                                                        @input="loadCustomers(customerSearch)" />

                                                 <div v-if="loadingCustomers" class="loading-line">
                                                        <LoaderCircle class="spin" :size="17" />
                                                        Carregando clientes...
                                                 </div>

                                                 <select v-model="customerId">
                                                        <option value="">Sem cliente identificado</option>

                                                        <option v-for="customer in filteredCustomers" :key="customer.id"
                                                               :value="customer.id">
                                                               {{ customer.name }} — {{ customer.phone }}
                                                        </option>
                                                 </select>

                                                 <template v-if="fulfillment === 'DELIVERY'">
                                                        <label>
                                                               <span>
                                                                      <MapPin :size="15" />
                                                                      Endereço de entrega
                                                               </span>

                                                               <select v-model="addressId"
                                                                      :disabled="!customerId || loadingAddresses">
                                                                      <option value="">Selecione um endereço</option>

                                                                      <option v-for="address in addresses"
                                                                             :key="address.id" :value="address.id">
                                                                             {{ address.label || 'Endereço' }} —
                                                                             {{ address.street }}, {{ address.number ||
                                                                             'S/N' }},
                                                                             {{ address.neighborhood }}
                                                                      </option>
                                                               </select>
                                                        </label>

                                                        <label>
                                                               <span>Região de entrega</span>

                                                               <select v-model="deliveryZoneId"
                                                                      :disabled="loadingZones">
                                                                      <option value="">Selecione uma região</option>

                                                                      <option v-for="zone in zones" :key="zone.id"
                                                                             :value="zone.id">
                                                                             {{ zone.name }} — {{ money(zone.fee) }}
                                                                      </option>
                                                               </select>
                                                        </label>
                                                 </template>
                                          </section>

                                          <section class="form-section">
                                                 <h3>
                                                        <ShoppingBag :size="17" />
                                                        Produtos
                                                 </h3>

                                                 <input v-model="productSearch" type="search"
                                                        placeholder="Buscar produto..." />

                                                 <div v-if="loadingProducts" class="loading-line">
                                                        <LoaderCircle class="spin" :size="17" />
                                                        Carregando produtos...
                                                 </div>

                                                 <div v-else class="product-list">
                                                        <button v-for="product in filteredProducts" :key="product.id"
                                                               type="button" class="product-option"
                                                               @click="selectProduct(product)">
                                                               <span>
                                                                      <strong>{{ product.name }}</strong>
                                                                      <small>
                                                                             {{ product.hasVariants ? 'Possui variantes'
                                                                             : 'Produto' }}
                                                                      </small>
                                                               </span>

                                                               <strong>{{ money(product.price) }}</strong>
                                                               <Plus :size="18" />
                                                        </button>

                                                        <p v-if="!filteredProducts.length" class="empty-message">
                                                               Nenhum produto encontrado.
                                                        </p>
                                                 </div>

                                                 <div v-if="selectedProduct" class="selected-product">
                                                        <div class="selected-product-header">
                                                               <div>
                                                                      <strong>{{ selectedProduct.name }}</strong>
                                                                      <small>Configurar item</small>
                                                               </div>

                                                               <button type="button" class="icon-button"
                                                                      @click="selectedProduct = null">
                                                                      <X :size="18" />
                                                               </button>
                                                        </div>

                                                        <label v-if="selectedProduct.variants.length">
                                                               <span>Variante</span>

                                                               <select v-model="selectedVariant">
                                                                      <option value="">Selecione uma variante</option>

                                                                      <option v-for="variant in selectedProduct.variants"
                                                                             :key="variant.id" :value="variant.id">
                                                                             {{ variant.name }} — {{
                                                                             money(variant.price) }}
                                                                      </option>
                                                               </select>
                                                        </label>

                                                        <div v-if="selectedProduct.addons.length" class="addon-list">
                                                               <span class="field-title">Adicionais</span>

                                                               <label v-for="addon in selectedProduct.addons"
                                                                      :key="addon.addonId" class="addon-option">
                                                                      <input type="checkbox"
                                                                             :checked="isAddonSelected(addon.addonId)"
                                                                             @change="toggleAddon(addon)" />

                                                                      <span>{{ addon.addon?.name }}</span>

                                                                      <small>
                                                                             {{ addon.isIncluded ? 'Incluso' :
                                                                             money(addon.price) }}
                                                                      </small>
                                                               </label>
                                                        </div>

                                                        <label>
                                                               <span>Observações do item</span>

                                                               <textarea v-model="productObservations" rows="2"
                                                                      maxlength="500"
                                                                      placeholder="Ex.: sem cebola, bem passado..." />
                                                        </label>

                                                        <div class="item-config-footer">
                                                               <div class="quantity-control">
                                                                      <button type="button"
                                                                             @click="productQuantity = Math.max(1, productQuantity - 1)">
                                                                             <Minus :size="15" />
                                                                      </button>

                                                                      <strong>{{ productQuantity }}</strong>

                                                                      <button type="button"
                                                                             @click="productQuantity = Math.min(99, productQuantity + 1)">
                                                                             <Plus :size="15" />
                                                                      </button>
                                                               </div>

                                                               <strong>{{ money(currentItemTotal) }}</strong>
                                                        </div>

                                                        <button class="add-cart-button" type="button"
                                                               @click="addProductToCart">
                                                               <Plus :size="17" />
                                                               Adicionar ao pedido
                                                        </button>
                                                 </div>
                                          </section>

                                          <section class="form-section">
                                                 <h3>Itens do pedido ({{ cart.length }})</h3>

                                                 <div v-if="!cart.length" class="empty-cart">
                                                        <ShoppingBag :size="25" />
                                                        <span>Nenhum produto adicionado.</span>
                                                 </div>

                                                 <div v-else class="cart-list">
                                                        <article v-for="(item, index) in cart" :key="index"
                                                               class="cart-item">
                                                               <div class="cart-item-info">
                                                                      <strong>{{ item.name }}</strong>

                                                                      <small v-if="item.variantName">
                                                                             {{ item.variantName }}
                                                                      </small>

                                                                      <small v-if="item.observations">
                                                                             {{ item.observations }}
                                                                      </small>

                                                                      <div class="cart-quantity">
                                                                             <button type="button"
                                                                                    @click="changeQuantity(index, -1)">
                                                                                    <Minus :size="13" />
                                                                             </button>

                                                                             <span>{{ item.quantity }}</span>

                                                                             <button type="button"
                                                                                    @click="changeQuantity(index, 1)">
                                                                                    <Plus :size="13" />
                                                                             </button>
                                                                      </div>
                                                               </div>

                                                               <div class="cart-item-actions">
                                                                      <strong>{{ money(item.total) }}</strong>

                                                                      <button type="button" class="remove-button"
                                                                             @click="removeCartItem(index)">
                                                                             <Trash2 :size="16" />
                                                                      </button>
                                                               </div>
                                                        </article>
                                                 </div>
                                          </section>

                                          <section class="form-section">
                                                 <h3>Observações e agendamento</h3>

                                                 <label>
                                                        <span>Observações do pedido</span>

                                                        <textarea v-model="notes" rows="3" maxlength="1000"
                                                               placeholder="Informações adicionais..." />
                                                 </label>

                                                 <label>
                                                        <span>Agendar pedido (opcional)</span>

                                                        <input v-model="scheduledFor" type="datetime-local" />
                                                 </label>
                                          </section>

                                          <section class="order-summary">
                                                 <div>
                                                        <span>Subtotal</span>
                                                        <strong>{{ money(cartTotal) }}</strong>
                                                 </div>

                                                 <div v-if="fulfillment === 'DELIVERY'">
                                                        <span>Taxa de entrega</span>
                                                        <strong>{{ money(deliveryFee) }}</strong>
                                                 </div>

                                                 <div class="summary-total">
                                                        <span>Total estimado</span>
                                                        <strong>{{ money(orderTotal) }}</strong>
                                                 </div>
                                          </section>
                                   </div>

                                   <footer class="modal-footer">
                                          <button type="button" class="cancel-button" :disabled="loading"
                                                 @click="close">
                                                 Cancelar
                                          </button>

                                          <button type="button" class="submit-button"
                                                 :disabled="loading || !cart.length" @click="submitOrder">
                                                 <LoaderCircle v-if="loading" class="spin" :size="17" />
                                                 <span v-else>Criar pedido</span>
                                          </button>
                                   </footer>
                            </section>
                     </div>
              </Transition>
       </Teleport>
</template>

<style scoped>
.create-order-overlay {
       position: fixed;
       inset: 0;
       z-index: 9999;
       display: flex;
       justify-content: center;
       align-items: flex-start;
       padding: 24px 16px;
       background: rgba(5, 8, 14, .76);
       backdrop-filter: blur(7px);
       overflow-y: auto;
}

.create-order-modal {
       width: min(760px, 100%);
       max-height: calc(100dvh - 48px);
       display: flex;
       flex-direction: column;
       background: #11151d;
       color: #edf0f6;
       border: 1px solid #292f3b;
       border-radius: 20px;
       box-shadow: 0 24px 80px rgba(0, 0, 0, .45);
       overflow: hidden;
}

.modal-header {
       display: flex;
       justify-content: space-between;
       align-items: flex-start;
       padding: 24px;
       border-bottom: 1px solid #292f3b;
       background: #151a23;
}

.modal-eyebrow {
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.2px;
       color: var(--primary, #648cff);
}

.modal-header h2 {
       margin: 6px 0;
       font-size: 23px;
       color: #f5f7fb;
}

.modal-header p {
       margin: 0;
       font-size: 13px;
       color: #8993a5;
}

.close-button,
.icon-button {
       display: grid;
       place-items: center;
       width: 36px;
       height: 36px;
       border: 1px solid #303746;
       border-radius: 10px;
       background: #202632;
       color: #dce2ec;
       cursor: pointer;
       transition: background .2s, border-color .2s;
}

.close-button:hover,
.icon-button:hover {
       background: #2a3241;
       border-color: #465166;
}

.modal-content {
       padding: 22px 24px;
       overflow-y: auto;
       background: #11151d;
       scrollbar-width: thin;
       scrollbar-color: #394253 transparent;
}

.form-section {
       display: flex;
       flex-direction: column;
       gap: 12px;
       padding-bottom: 22px;
       margin-bottom: 22px;
       border-bottom: 1px solid #292f3b;
}

.form-section:last-child {
       margin-bottom: 0;
       border: 0;
}

.form-section h3 {
       display: flex;
       align-items: center;
       gap: 8px;
       margin: 0;
       font-size: 15px;
       font-weight: 750;
       color: #edf0f6;
}

.form-grid {
       display: grid;
       grid-template-columns: 1fr 1fr;
       gap: 12px;
}

label {
       display: flex;
       flex-direction: column;
       gap: 7px;
       min-width: 0;
}

label>span,
.field-title {
       display: flex;
       align-items: center;
       gap: 6px;
       font-size: 12px;
       font-weight: 650;
       color: #a0aabc;
}

/* Campos escuros do modal */
.create-order-modal input:not([type="checkbox"]),
.create-order-modal select,
.create-order-modal textarea {
       width: 100%;
       min-height: 43px;
       padding: 10px 12px;
       border: 1px solid #303746;
       border-radius: 10px;
       outline: none;
       background-color: #1a202b;
       color: #edf0f6;
       font-family: inherit;
       font-size: 13px;
       color-scheme: dark;
       transition: border-color .2s, box-shadow .2s, background .2s;
}

.create-order-modal input::placeholder,
.create-order-modal textarea::placeholder {
       color: #747f91;
       opacity: 1;
}

.create-order-modal input:focus,
.create-order-modal select:focus,
.create-order-modal textarea:focus {
       border-color: var(--primary, #648cff);
       background-color: #1d2430;
       box-shadow: 0 0 0 3px rgba(100, 140, 255, .12);
}

.create-order-modal select {
       cursor: pointer;
}

.create-order-modal select option {
       background: #1a202b;
       color: #edf0f6;
}

.create-order-modal input:disabled,
.create-order-modal select:disabled {
       opacity: .5;
       cursor: not-allowed;
}

.create-order-modal textarea {
       resize: vertical;
}

.product-list,
.cart-list,
.addon-list {
       display: flex;
       flex-direction: column;
       gap: 8px;
}

.product-option {
       display: flex;
       align-items: center;
       gap: 12px;
       width: 100%;
       padding: 12px;
       text-align: left;
       border: 1px solid #303746;
       border-radius: 11px;
       background: #191f2a;
       color: #edf0f6;
       cursor: pointer;
       transition: background .2s, border-color .2s;
}

.product-option:hover {
       background: #222a38;
       border-color: #46536a;
}

.product-option>span {
       display: flex;
       flex: 1;
       flex-direction: column;
       gap: 4px;
}

.product-option strong {
       font-size: 13px;
}

.product-option small,
.cart-item small,
.selected-product small {
       font-size: 11px;
       color: #8993a5;
}

.product-option>strong {
       color: var(--primary, #648cff);
}

.selected-product {
       display: flex;
       flex-direction: column;
       gap: 14px;
       padding: 16px;
       border: 1px solid #303746;
       border-radius: 14px;
       background: #171d27;
}

.selected-product-header {
       display: flex;
       justify-content: space-between;
       align-items: center;
}

.selected-product-header>div {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.selected-product-header strong {
       color: #edf0f6;
}

.addon-option {
       display: flex;
       flex-direction: row;
       align-items: center;
       gap: 10px;
       padding: 9px 0;
       border-bottom: 1px solid #303746;
}

.addon-option input {
       width: 17px;
       min-height: 17px;
       accent-color: var(--primary, #648cff);
}

.addon-option span {
       flex: 1;
       color: #e0e5ee;
}

.addon-option small {
       color: #a0aabc;
}

.item-config-footer {
       display: flex;
       justify-content: space-between;
       align-items: center;
       color: #edf0f6;
}

.quantity-control,
.cart-quantity {
       display: flex;
       align-items: center;
       gap: 12px;
}

.quantity-control button,
.cart-quantity button {
       display: grid;
       place-items: center;
       width: 30px;
       height: 30px;
       border: 1px solid #343d4d;
       border-radius: 8px;
       background: #222a37;
       color: #e5eaf2;
       cursor: pointer;
       transition: background .2s;
}

.quantity-control button:hover,
.cart-quantity button:hover {
       background: #303b4e;
}

.add-cart-button,
.submit-button {
       display: flex;
       justify-content: center;
       align-items: center;
       gap: 8px;
       min-height: 44px;
       padding: 0 16px;
       border: 0;
       border-radius: 10px;
       background: var(--primary, #5279ed);
       color: white;
       font-size: 13px;
       font-weight: 750;
       cursor: pointer;
       transition: filter .2s, opacity .2s;
}

.add-cart-button:hover,
.submit-button:not(:disabled):hover {
       filter: brightness(1.12);
}

.cart-item {
       display: flex;
       justify-content: space-between;
       gap: 12px;
       padding: 13px;
       border: 1px solid #303746;
       border-radius: 11px;
       background: #191f2a;
}

.cart-item-info,
.cart-item-actions {
       display: flex;
       flex-direction: column;
       gap: 7px;
}

.cart-item-info strong,
.cart-item-actions strong {
       color: #edf0f6;
}

.cart-item-actions {
       align-items: flex-end;
}

.remove-button {
       border: 0;
       background: transparent;
       color: #f06b72;
       cursor: pointer;
}

.remove-button:hover {
       color: #ff9297;
}

.empty-cart,
.empty-message {
       display: flex;
       justify-content: center;
       align-items: center;
       gap: 9px;
       padding: 22px;
       border: 1px dashed #394253;
       border-radius: 12px;
       color: #8993a5;
       font-size: 12px;
       background: #171d27;
}

.order-summary {
       display: flex;
       flex-direction: column;
       gap: 12px;
       padding: 16px;
       border: 1px solid #303746;
       border-radius: 12px;
       background: #191f2a;
}

.order-summary>div {
       display: flex;
       justify-content: space-between;
       font-size: 13px;
       color: #aab3c2;
}

.order-summary strong {
       color: #edf0f6;
}

.summary-total {
       padding-top: 12px;
       border-top: 1px solid #343d4d;
       font-weight: 800;
}

.summary-total strong {
       font-size: 19px;
       color: var(--primary, #648cff);
}

.modal-footer {
       display: flex;
       justify-content: flex-end;
       gap: 10px;
       padding: 18px 24px;
       border-top: 1px solid #292f3b;
       background: #151a23;
}

.cancel-button {
       min-height: 42px;
       padding: 0 18px;
       border: 1px solid #343d4d;
       border-radius: 10px;
       background: #202632;
       color: #dce2ec;
       font-weight: 650;
       cursor: pointer;
       transition: background .2s;
}

.cancel-button:hover:not(:disabled) {
       background: #2a3241;
}

.submit-button {
       min-width: 145px;
}

.submit-button:disabled,
.cancel-button:disabled {
       opacity: .55;
       cursor: not-allowed;
}

.loading-line {
       display: flex;
       align-items: center;
       gap: 8px;
       font-size: 12px;
       color: #8993a5;
}

.spin {
       animation: spin .8s linear infinite;
}

@keyframes spin {
       to {
              transform: rotate(360deg);
       }
}

.order-modal-enter-active,
.order-modal-leave-active {
       transition: opacity .25s ease;
}

.order-modal-enter-active .create-order-modal,
.order-modal-leave-active .create-order-modal {
       transition: transform .3s cubic-bezier(.2, .8, .2, 1);
}

.order-modal-enter-from,
.order-modal-leave-to {
       opacity: 0;
}

.order-modal-enter-from .create-order-modal,
.order-modal-leave-to .create-order-modal {
       transform: translateY(-35px);
}

@media (max-width: 600px) {
       .create-order-overlay {
              padding: 10px;
       }

       .create-order-modal {
              max-height: calc(100dvh - 20px);
              border-radius: 16px;
       }

       .modal-header,
       .modal-content {
              padding: 18px;
       }

       .form-grid {
              grid-template-columns: 1fr;
       }

       .modal-footer {
              padding: 14px 18px;
       }
}
</style>
