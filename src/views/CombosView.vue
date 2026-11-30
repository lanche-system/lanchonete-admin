<script setup>
import { computed, onMounted, ref } from 'vue'
import {
       Plus, Search, Package, Pencil, Trash2, X, Save,
       Power, Image, LoaderCircle, Layers3, ShoppingBag,
       AlertCircle, ChevronDown, Minus
} from 'lucide-vue-next'
import Swal from 'sweetalert2'
import api from '../services/api'

const combos = ref([])
const products = ref([])
const loading = ref(true)
const saving = ref(false)
const search = ref('')
const statusFilter = ref('all')
const showModal = ref(false)
const editingId = ref(null)

const loadingVariants = ref(false)
const availableVariants = ref([])

const emptyForm = () => ({
       name: '',
       description: '',
       image: '',
       price: '',
       position: 0,
       isActive: true,
       items: []
})

const form = ref(emptyForm())

const itemForm = ref({
       type: 'product',
       productId: '',
       variantId: '',
       quantity: 1
})

const filteredCombos = computed(() => {
       return combos.value.filter((combo) => {
              const term = search.value.toLowerCase()

              const matchesSearch =
                     combo.name.toLowerCase().includes(term) ||
                     (combo.description || '').toLowerCase().includes(term)

              const matchesStatus =
                     statusFilter.value === 'all' ||
                     (statusFilter.value === 'active' && combo.isActive) ||
                     (statusFilter.value === 'inactive' && !combo.isActive)

              return matchesSearch && matchesStatus
       })
})

const activeCount = computed(() =>
       combos.value.filter((combo) => combo.isActive).length
)

const inactiveCount = computed(() =>
       combos.value.filter((combo) => !combo.isActive).length
)

const selectedProduct = computed(() =>
       products.value.find((product) => product.id === itemForm.value.productId)
)

const selectedVariant = computed(() =>
       availableVariants.value.find(
              (variant) => variant.id === itemForm.value.variantId
       )
)

function money(value) {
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

       return 'Item não identificado'
}

function getItemPrice(item) {
       if (item.product) return item.product.price
       if (item.variant) return item.variant.price
       return 0
}

async function loadCombos() {
       loading.value = true

       try {
              const { data } = await api.get('/combos/manage')
              combos.value = data.data || []
       } catch (error) {
              console.error('Erro ao carregar combos:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar combos',
                     text: error.response?.data?.message || 'Não foi possível carregar os combos.'
              })
       } finally {
              loading.value = false
       }
}

async function loadProducts() {
       try {
              const { data } = await api.get('/products/manage')
              products.value = data.data || []
       } catch (error) {
              console.error('Erro ao carregar produtos:', error)
              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar produtos',
                     text: 'Não foi possível carregar os produtos para a composição.'
              })
       }
}

async function loadVariants(productId) {
       availableVariants.value = []
       itemForm.value.variantId = ''

       if (!productId) return

       loadingVariants.value = true

       try {
              const { data } = await api.get(
                     `/products/${productId}/variants/manage`
              )

              availableVariants.value = data.data || []
       } catch (error) {
              console.error('Erro ao carregar variantes:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar variantes',
                     text: error.response?.data?.message || 'Não foi possível carregar as variantes.'
              })
       } finally {
              loadingVariants.value = false
       }
}

function resetItemForm() {
       itemForm.value = {
              type: 'product',
              productId: '',
              variantId: '',
              quantity: 1
       }

       availableVariants.value = []
}

function resetForm() {
       form.value = emptyForm()
       editingId.value = null
       resetItemForm()
}

function openCreateModal() {
       resetForm()
       showModal.value = true
}

async function openEditModal(combo) {
       resetForm()

       editingId.value = combo.id

       form.value = {
              name: combo.name,
              description: combo.description || '',
              image: combo.image || '',
              price: Number(combo.price),
              position: combo.position ?? 0,
              isActive: combo.isActive,
              items: combo.items.map((item) => ({
                     productId: item.productId || null,
                     variantId: item.variantId || null,
                     quantity: item.quantity,
                     product: item.product || null,
                     variant: item.variant || null
              }))
       }

       showModal.value = true
}

function addItem() {
       if (!itemForm.value.productId) {
              Swal.fire({
                     icon: 'warning',
                     title: 'Selecione um produto',
                     text: 'Escolha o produto que fará parte do combo.'
              })
              return
       }

       let item

       if (itemForm.value.type === 'variant') {
              if (!itemForm.value.variantId) {
                     Swal.fire({
                            icon: 'warning',
                            title: 'Selecione uma variante',
                            text: 'Escolha a variante desejada.'
                     })
                     return
              }

              const variant = selectedVariant.value

              if (!variant) return

              item = {
                     productId: null,
                     variantId: variant.id,
                     quantity: Number(itemForm.value.quantity),
                     product: null,
                     variant: {
                            ...variant,
                            product: {
                                   id: selectedProduct.value.id,
                                   name: selectedProduct.value.name
                            }
                     }
              }
       } else {
              const product = selectedProduct.value

              if (!product) return

              item = {
                     productId: product.id,
                     variantId: null,
                     quantity: Number(itemForm.value.quantity),
                     product: {
                            id: product.id,
                            name: product.name,
                            image: product.image,
                            price: product.price
                     },
                     variant: null
              }
       }

       const alreadyAdded = form.value.items.some((existing) =>
              item.productId
                     ? existing.productId === item.productId
                     : existing.variantId === item.variantId
       )

       if (alreadyAdded) {
              Swal.fire({
                     icon: 'warning',
                     title: 'Item já adicionado',
                     text: 'Esse produto ou variante já está na composição.'
              })
              return
       }

       form.value.items.push(item)
       resetItemForm()
}

function removeItem(index) {
       form.value.items.splice(index, 1)
}

function changeItemQuantity(index, amount) {
       const item = form.value.items[index]
       const nextQuantity = Number(item.quantity) + amount

       if (nextQuantity < 1) return

       item.quantity = nextQuantity
}

function validateForm() {
       if (form.value.name.trim().length < 2) {
              return 'Informe um nome com pelo menos 2 caracteres.'
       }

       if (!form.value.price || Number(form.value.price) <= 0) {
              return 'Informe um preço válido para o combo.'
       }

       if (form.value.items.length === 0) {
              return 'Adicione pelo menos um produto ou variante ao combo.'
       }

       return null
}

async function saveCombo() {
       const validationError = validateForm()

       if (validationError) {
              Swal.fire({
                     icon: 'warning',
                     title: 'Verifique os dados',
                     text: validationError
              })
              return
       }

       saving.value = true

       const payload = {
              name: form.value.name.trim(),
              description: form.value.description.trim() || null,
              image: form.value.image.trim() || null,
              price: Number(form.value.price),
              position: Number(form.value.position) || 0,
              isActive: form.value.isActive,
              items: form.value.items.map((item) => ({
                     ...(item.productId ? { productId: item.productId } : {}),
                     ...(item.variantId ? { variantId: item.variantId } : {}),
                     quantity: Number(item.quantity)
              }))
       }

       try {
              if (editingId.value) {
                     await api.patch(`/combos/${editingId.value}`, payload)
              } else {
                     await api.post('/combos', payload)
              }

              showModal.value = false

              await loadCombos()

              Swal.fire({
                     icon: 'success',
                     title: editingId.value ? 'Combo atualizado!' : 'Combo cadastrado!',
                     text: 'As informações foram salvas com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao salvar combo:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível salvar',
                     text: error.response?.data?.message || 'Ocorreu um erro ao salvar o combo.'
              })
       } finally {
              saving.value = false
       }
}

async function toggleCombo(combo) {
       const nextStatus = !combo.isActive

       const result = await Swal.fire({
              icon: 'question',
              title: nextStatus ? 'Ativar combo?' : 'Desativar combo?',
              text: nextStatus
                     ? 'O combo ficará disponível para os pedidos.'
                     : 'O combo deixará de aparecer para os clientes.',
              showCancelButton: true,
              confirmButtonText: nextStatus ? 'Ativar' : 'Desativar',
              cancelButtonText: 'Cancelar',
              confirmButtonColor: '#3b82f6'
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/combos/${combo.id}`, {
                     isActive: nextStatus
              })

              combo.isActive = nextStatus
       } catch (error) {
              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao alterar status',
                     text: error.response?.data?.message || 'Não foi possível atualizar o combo.'
              })
       }
}

async function deleteCombo(combo) {
       const result = await Swal.fire({
              icon: 'warning',
              title: 'Excluir combo?',
              text: `O combo "${combo.name}" será excluído permanentemente.`,
              showCancelButton: true,
              confirmButtonText: 'Sim, excluir',
              cancelButtonText: 'Cancelar',
              confirmButtonColor: '#ef4444'
       })

       if (!result.isConfirmed) return

       try {
              await api.delete(`/combos/${combo.id}`)
              combos.value = combos.value.filter((item) => item.id !== combo.id)

              Swal.fire({
                     icon: 'success',
                     title: 'Combo excluído',
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao excluir',
                     text: error.response?.data?.message || 'Não foi possível excluir o combo.'
              })
       }
}

onMounted(async () => {
       await Promise.all([
              loadCombos(),
              loadProducts()
       ])
})
</script>

<template>
       <div class="combos-page">
              <header class="page-heading">
                     <div>
                            <span class="page-eyebrow">CATÁLOGO</span>
                            <h1>Combos</h1>
                            <p>Monte ofertas especiais combinando produtos e variantes.</p>
                     </div>

                     <button class="primary-button" @click="openCreateModal">
                            <Plus :size="18" />
                            Novo combo
                     </button>
              </header>

              <section class="combo-stats">
                     <div class="stat-card">
                            <div class="stat-icon blue">
                                   <Layers3 :size="20" />
                            </div>
                            <div>
                                   <span>Total de combos</span>
                                   <strong>{{ combos.length }}</strong>
                            </div>
                     </div>

                     <div class="stat-card">
                            <div class="stat-icon green">
                                   <Power :size="20" />
                            </div>
                            <div>
                                   <span>Ativos</span>
                                   <strong>{{ activeCount }}</strong>
                            </div>
                     </div>

                     <div class="stat-card">
                            <div class="stat-icon gray">
                                   <Package :size="20" />
                            </div>
                            <div>
                                   <span>Inativos</span>
                                   <strong>{{ inactiveCount }}</strong>
                            </div>
                     </div>
              </section>

              <section class="combo-toolbar">
                     <div class="search-box">
                            <Search :size="18" />
                            <input v-model="search" type="text" placeholder="Buscar combo..." />
                     </div>

                     <select v-model="statusFilter">
                            <option value="all">Todos os status</option>
                            <option value="active">Ativos</option>
                            <option value="inactive">Inativos</option>
                     </select>
              </section>

              <div v-if="loading" class="loading-state">
                     <LoaderCircle class="spin" :size="28" />
                     <span>Carregando combos...</span>
              </div>

              <div v-else-if="filteredCombos.length" class="combos-grid">
                     <article v-for="combo in filteredCombos" :key="combo.id" class="combo-card">
                            <div class="combo-image">
                                   <img v-if="combo.image" :src="combo.image" :alt="combo.name" />
                                   <div v-else class="image-placeholder">
                                          <Package :size="34" />
                                   </div>

                                   <span class="status-pill" :class="combo.isActive ? 'active' : 'inactive'">
                                          {{ combo.isActive ? 'Ativo' : 'Inativo' }}
                                   </span>
                            </div>

                            <div class="combo-content">
                                   <div class="combo-title">
                                          <div>
                                                 <h3>{{ combo.name }}</h3>
                                                 <p>{{ combo.description || 'Sem descrição cadastrada.' }}</p>
                                          </div>
                                   </div>

                                   <div class="combo-price">
                                          {{ money(combo.price) }}
                                   </div>

                                   <div class="combo-items">
                                          <div class="items-heading">
                                                 <span>Composição</span>
                                                 <span>{{ combo.items?.length || 0 }} itens</span>
                                          </div>

                                          <div v-for="item in (combo.items || []).slice(0, 3)" :key="item.id"
                                                 class="combo-item-preview">
                                                 <span>{{ getItemName(item) }}</span>
                                                 <strong>{{ item.quantity }}x</strong>
                                          </div>

                                          <span v-if="combo.items?.length > 3" class="more-items">
                                                 + {{ combo.items.length - 3 }} outros itens
                                          </span>
                                   </div>

                                   <div class="combo-actions">
                                          <button class="icon-button" title="Editar combo"
                                                 @click="openEditModal(combo)">
                                                 <Pencil :size="17" />
                                          </button>

                                          <button class="icon-button" :title="combo.isActive ? 'Desativar' : 'Ativar'"
                                                 @click="toggleCombo(combo)">
                                                 <Power :size="17" />
                                          </button>

                                          <button class="icon-button danger" title="Excluir combo"
                                                 @click="deleteCombo(combo)">
                                                 <Trash2 :size="17" />
                                          </button>
                                   </div>
                            </div>
                     </article>
              </div>

              <div v-else class="empty-state">
                     <div class="empty-icon">
                            <ShoppingBag :size="30" />
                     </div>
                     <h3>Nenhum combo encontrado</h3>
                     <p>
                            {{ search || statusFilter !== 'all'
                                   ? 'Tente alterar os filtros da pesquisa.'
                                   : 'Cadastre seu primeiro combo para começar.' }}
                     </p>

                     <button v-if="!search && statusFilter === 'all'" class="primary-button" @click="openCreateModal">
                            <Plus :size="18" />
                            Criar primeiro combo
                     </button>
              </div>

              <!-- MODAL -->
              <div v-if="showModal" class="modal-overlay" @click.self="showModal = false">
                     <div class="combo-modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="page-eyebrow">CATÁLOGO</span>
                                          <h2>{{ editingId ? 'Editar combo' : 'Novo combo' }}</h2>
                                   </div>

                                   <button class="icon-button" @click="showModal = false">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <div class="modal-body">
                                   <section class="form-section">
                                          <h3>Informações do combo</h3>

                                          <div class="form-grid">
                                                 <label class="field full">
                                                        <span>Nome do combo *</span>
                                                        <input v-model="form.name" type="text" maxlength="100"
                                                               placeholder="Ex: Combo família" />
                                                 </label>

                                                 <label class="field full">
                                                        <span>Descrição</span>
                                                        <textarea v-model="form.description" maxlength="500" rows="3"
                                                               placeholder="Descreva o combo..." />
                                                 </label>

                                                 <label class="field full">
                                                        <span>URL da imagem</span>
                                                        <div class="input-with-icon">
                                                               <Image :size="17" />
                                                               <input v-model="form.image" type="url"
                                                                      placeholder="https://..." />
                                                        </div>
                                                 </label>

                                                 <label class="field">
                                                        <span>Preço do combo *</span>
                                                        <input v-model.number="form.price" type="number" min="0.01"
                                                               step="0.01" placeholder="0,00" />
                                                 </label>

                                                 <label class="field">
                                                        <span>Posição</span>
                                                        <input v-model.number="form.position" type="number" min="0" />
                                                 </label>
                                          </div>

                                          <label class="switch-field">
                                                 <div>
                                                        <strong>Combo ativo</strong>
                                                        <small>Disponibilizar para os clientes.</small>
                                                 </div>

                                                 <input v-model="form.isActive" type="checkbox" />
                                          </label>
                                   </section>

                                   <section class="form-section composition-section">
                                          <div class="section-title-row">
                                                 <div>
                                                        <h3>Composição do combo</h3>
                                                        <p>Adicione produtos ou variantes e defina as quantidades.</p>
                                                 </div>

                                                 <span class="composition-count">
                                                        {{ form.items.length }} itens
                                                 </span>
                                          </div>

                                          <div class="item-builder">
                                                 <label class="field">
                                                        <span>Tipo de item</span>
                                                        <select v-model="itemForm.type" @change="resetItemForm">
                                                               <option value="product">Produto</option>
                                                               <option value="variant">Variante</option>
                                                        </select>
                                                 </label>

                                                 <label class="field">
                                                        <span>Produto</span>
                                                        <select v-model="itemForm.productId"
                                                               @change="loadVariants(itemForm.productId)">
                                                               <option value="">Selecione um produto</option>
                                                               <option v-for="product in products.filter((item) => item.isActive)"
                                                                      :key="product.id" :value="product.id">
                                                                      {{ product.name }}
                                                               </option>
                                                        </select>
                                                 </label>

                                                 <label v-if="itemForm.type === 'variant'" class="field">
                                                        <span>Variante</span>
                                                        <select v-model="itemForm.variantId"
                                                               :disabled="!itemForm.productId || loadingVariants">
                                                               <option value="">
                                                                      {{ loadingVariants ? 'Carregando...' : 'Selecione uma variante' }}
                                                               </option>
                                                               <option v-for="variant in availableVariants.filter((item) => item.isActive)"
                                                                      :key="variant.id" :value="variant.id">
                                                                      {{ variant.name }} — {{ money(variant.price) }}
                                                               </option>
                                                        </select>
                                                 </label>

                                                 <label class="field quantity-field">
                                                        <span>Quantidade</span>
                                                        <input v-model.number="itemForm.quantity" type="number" min="1"
                                                               step="1" />
                                                 </label>

                                                 <button class="add-item-button" :disabled="loadingVariants"
                                                        @click="addItem">
                                                        <Plus :size="17" />
                                                        Adicionar
                                                 </button>
                                          </div>

                                          <div v-if="form.items.length" class="composition-list">
                                                 <div v-for="(item, index) in form.items"
                                                        :key="item.productId || item.variantId"
                                                        class="composition-item">
                                                        <div class="composition-item-icon">
                                                               <Package :size="18" />
                                                        </div>

                                                        <div class="composition-item-info">
                                                               <strong>{{ getItemName(item) }}</strong>
                                                               <small>
                                                                      {{ item.variantId ? 'Variante' : 'Produto' }}
                                                                      <span v-if="getItemPrice(item)">
                                                                             · {{ money(getItemPrice(item)) }}
                                                                      </span>
                                                               </small>
                                                        </div>

                                                        <div class="quantity-control">
                                                               <button @click="changeItemQuantity(index, -1)">
                                                                      <Minus :size="13" />
                                                               </button>
                                                               <strong>{{ item.quantity }}</strong>
                                                               <button @click="changeItemQuantity(index, 1)">
                                                                      <Plus :size="13" />
                                                               </button>
                                                        </div>

                                                        <button class="remove-item-button" title="Remover item"
                                                               @click="removeItem(index)">
                                                               <Trash2 :size="17" />
                                                        </button>
                                                 </div>
                                          </div>

                                          <div v-else class="composition-empty">
                                                 <AlertCircle :size="20" />
                                                 <span>Adicione pelo menos um item ao combo.</span>
                                          </div>
                                   </section>
                            </div>

                            <footer class="modal-footer">
                                   <button class="secondary-button" :disabled="saving" @click="showModal = false">
                                          Cancelar
                                   </button>

                                   <button class="primary-button" :disabled="saving" @click="saveCombo">
                                          <LoaderCircle v-if="saving" class="spin" :size="17" />
                                          <Save v-else :size="17" />
                                          {{ saving ? 'Salvando...' : 'Salvar combo' }}
                                   </button>
                            </footer>
                     </div>
              </div>
       </div>
</template>

<style scoped>
.combos-page {
       display: flex;
       flex-direction: column;
       gap: 24px;
       color: var(--text-primary, #f1f5f9);
}

.page-heading {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 16px;
}

.page-eyebrow {
       display: block;
       color: #60a5fa;
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.5px;
       margin-bottom: 7px;
}

.page-heading h1,
.modal-header h2 {
       font-size: 26px;
       margin: 0;
       font-weight: 750;
}

.page-heading p {
       color: var(--text-secondary, #94a3b8);
       font-size: 13px;
       margin: 7px 0 0;
}

.primary-button,
.secondary-button {
       border: 0;
       border-radius: 10px;
       padding: 11px 16px;
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 9px;
       font-size: 13px;
       font-weight: 700;
       cursor: pointer;
       transition: .2s;
}

.primary-button {
       background: #3b82f6;
       color: white;
}

.primary-button:hover {
       background: #2563eb;
       transform: translateY(-1px);
}

.primary-button:disabled {
       opacity: .6;
       cursor: not-allowed;
       transform: none;
}

.secondary-button {
       background: rgba(148, 163, 184, .1);
       color: var(--text-primary, #f1f5f9);
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
}

.combo-stats {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       gap: 15px;
}

.stat-card {
       display: flex;
       align-items: center;
       gap: 14px;
       padding: 18px;
       background: var(--card-bg, rgba(15, 23, 42, .65));
       border: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       border-radius: 14px;
}

.stat-icon {
       width: 42px;
       height: 42px;
       border-radius: 12px;
       display: grid;
       place-items: center;
}

.stat-icon.blue {
       color: #60a5fa;
       background: rgba(59, 130, 246, .14);
}

.stat-icon.green {
       color: #4ade80;
       background: rgba(34, 197, 94, .12);
}

.stat-icon.gray {
       color: #94a3b8;
       background: rgba(148, 163, 184, .12);
}

.stat-card span {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
       margin-bottom: 5px;
}

.stat-card strong {
       font-size: 21px;
}

.combo-toolbar {
       display: flex;
       gap: 12px;
}

.search-box {
       flex: 1;
       display: flex;
       align-items: center;
       gap: 10px;
       padding: 0 14px;
       min-height: 44px;
       border-radius: 10px;
       color: var(--text-secondary, #94a3b8);
       background: var(--card-bg, rgba(15, 23, 42, .65));
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
}

.search-box input,
.field input,
.field select,
.field textarea,
.combo-toolbar select {
       width: 100%;
       color: var(--text-primary, #f1f5f9);
       background: transparent;
       border: 0;
       outline: none;
       font: inherit;
}

.search-box input {
       font-size: 13px;
}

.combo-toolbar select {
       width: 180px;
       padding: 0 12px;
       border-radius: 10px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .15));
       background: var(--card-bg, #111827);
       font-size: 13px;
}

.combo-toolbar select option,
.field select option {
       background: #111827;
       color: #f1f5f9;
}

.combos-grid {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       gap: 18px;
}

.combo-card {
       overflow: hidden;
       border-radius: 15px;
       background: var(--card-bg, rgba(15, 23, 42, .7));
       border: 1px solid var(--border-color, rgba(148, 163, 184, .13));
       transition: .2s;
}

.combo-card:hover {
       border-color: rgba(96, 165, 250, .4);
       transform: translateY(-2px);
}

.combo-image {
       height: 155px;
       position: relative;
       overflow: hidden;
       background: rgba(30, 41, 59, .8);
}

.combo-image img {
       width: 100%;
       height: 100%;
       object-fit: cover;
}

.image-placeholder {
       height: 100%;
       display: grid;
       place-items: center;
       color: #64748b;
}

.status-pill {
       position: absolute;
       top: 12px;
       right: 12px;
       padding: 5px 10px;
       border-radius: 20px;
       font-size: 10px;
       font-weight: 750;
       backdrop-filter: blur(10px);
}

.status-pill.active {
       color: #86efac;
       background: rgba(22, 101, 52, .8);
}

.status-pill.inactive {
       color: #cbd5e1;
       background: rgba(51, 65, 85, .85);
}

.combo-content {
       padding: 16px;
}

.combo-title h3 {
       font-size: 16px;
       margin: 0;
}

.combo-title p {
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
       line-height: 1.5;
       margin: 6px 0 0;
       min-height: 18px;
}

.combo-price {
       font-size: 20px;
       font-weight: 800;
       color: #60a5fa;
       margin: 16px 0;
}

.combo-items {
       padding: 12px;
       border-radius: 10px;
       background: rgba(2, 6, 23, .25);
}

.items-heading {
       display: flex;
       justify-content: space-between;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       margin-bottom: 10px;
}

.items-heading span:last-child {
       color: #60a5fa;
}

.combo-item-preview {
       display: flex;
       justify-content: space-between;
       gap: 10px;
       font-size: 12px;
       padding: 5px 0;
}

.combo-item-preview span {
       overflow: hidden;
       text-overflow: ellipsis;
       white-space: nowrap;
}

.combo-item-preview strong {
       color: #60a5fa;
       flex-shrink: 0;
}

.more-items {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       margin-top: 7px;
}

.combo-actions {
       display: flex;
       justify-content: flex-end;
       gap: 7px;
       margin-top: 14px;
}

.icon-button {
       width: 36px;
       height: 36px;
       display: grid;
       place-items: center;
       border-radius: 9px;
       color: var(--text-secondary, #94a3b8);
       background: rgba(148, 163, 184, .08);
       border: 1px solid var(--border-color, rgba(148, 163, 184, .12));
       cursor: pointer;
       transition: .2s;
}

.icon-button:hover {
       color: #60a5fa;
       background: rgba(59, 130, 246, .12);
}

.icon-button.danger:hover {
       color: #f87171;
       background: rgba(239, 68, 68, .12);
}

.loading-state,
.empty-state {
       min-height: 260px;
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 12px;
       color: var(--text-secondary, #94a3b8);
}

.empty-state {
       border: 1px dashed var(--border-color, rgba(148, 163, 184, .2));
       border-radius: 15px;
       text-align: center;
       padding: 30px;
}

.empty-state h3 {
       color: var(--text-primary, #f1f5f9);
       margin: 0;
}

.empty-state p {
       font-size: 13px;
       margin: 0 0 8px;
}

.empty-icon {
       width: 58px;
       height: 58px;
       border-radius: 16px;
       display: grid;
       place-items: center;
       color: #60a5fa;
       background: rgba(59, 130, 246, .12);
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
}

.combo-modal {
       width: min(760px, 100%);
       max-height: 92vh;
       display: flex;
       flex-direction: column;
       overflow: hidden;
       border-radius: 17px;
       background: #111827;
       border: 1px solid rgba(148, 163, 184, .18);
       box-shadow: 0 25px 80px rgba(0, 0, 0, .4);
}

.modal-header,
.modal-footer {
       display: flex;
       justify-content: space-between;
       align-items: center;
       padding: 20px 24px;
       border-bottom: 1px solid rgba(148, 163, 184, .12);
}

.modal-header h2 {
       font-size: 21px;
}

.modal-footer {
       justify-content: flex-end;
       gap: 10px;
       border-bottom: 0;
       border-top: 1px solid rgba(148, 163, 184, .12);
}

.modal-body {
       padding: 22px 24px;
       overflow-y: auto;
}

.form-section+.form-section {
       margin-top: 27px;
       padding-top: 24px;
       border-top: 1px solid rgba(148, 163, 184, .12);
}

.form-section h3 {
       margin: 0 0 17px;
       font-size: 15px;
}

.form-grid {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 15px;
}

.field {
       display: flex;
       flex-direction: column;
       gap: 8px;
       min-width: 0;
}

.field.full {
       grid-column: 1 / -1;
}

.field>span {
       color: #cbd5e1;
       font-size: 12px;
       font-weight: 650;
}

.field input,
.field select,
.field textarea {
       box-sizing: border-box;
       min-height: 42px;
       padding: 10px 12px;
       border: 1px solid rgba(148, 163, 184, .18);
       border-radius: 9px;
       background: rgba(2, 6, 23, .35);
       font-size: 13px;
}

.field textarea {
       resize: vertical;
}

.field input:focus,
.field select:focus,
.field textarea:focus {
       border-color: #3b82f6;
}

.field input:disabled,
.field select:disabled {
       opacity: .5;
       cursor: not-allowed;
}

.input-with-icon {
       display: flex;
       align-items: center;
       gap: 9px;
       padding-left: 12px;
       border: 1px solid rgba(148, 163, 184, .18);
       border-radius: 9px;
       color: #94a3b8;
       background: rgba(2, 6, 23, .35);
}

.input-with-icon input {
       border: 0;
       background: transparent;
}

.switch-field {
       display: flex;
       justify-content: space-between;
       align-items: center;
       margin-top: 17px;
       padding: 13px;
       border-radius: 10px;
       background: rgba(2, 6, 23, .25);
}

.switch-field strong,
.switch-field small {
       display: block;
}

.switch-field strong {
       font-size: 12px;
}

.switch-field small {
       color: #94a3b8;
       font-size: 11px;
       margin-top: 4px;
}

.switch-field input {
       width: 17px;
       height: 17px;
       accent-color: #3b82f6;
}

.section-title-row {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 12px;
       margin-bottom: 17px;
}

.section-title-row h3 {
       margin: 0 0 5px;
}

.section-title-row p {
       color: #94a3b8;
       font-size: 11px;
       margin: 0;
}

.composition-count {
       color: #60a5fa;
       background: rgba(59, 130, 246, .12);
       border-radius: 20px;
       padding: 6px 10px;
       font-size: 11px;
       white-space: nowrap;
}

.item-builder {
       display: grid;
       grid-template-columns: 1fr 1.5fr;
       gap: 12px;
       align-items: end;
       padding: 14px;
       border: 1px solid rgba(148, 163, 184, .13);
       border-radius: 12px;
       background: rgba(2, 6, 23, .25);
}

.item-builder .field select {
       width: 100%;
}

.quantity-field {
       grid-column: 1;
}

.add-item-button {
       min-height: 42px;
       border: 0;
       border-radius: 9px;
       background: rgba(59, 130, 246, .17);
       color: #93c5fd;
       font-size: 12px;
       font-weight: 700;
       display: flex;
       justify-content: center;
       align-items: center;
       gap: 7px;
       cursor: pointer;
}

.add-item-button:hover {
       background: rgba(59, 130, 246, .28);
}

.add-item-button:disabled {
       opacity: .5;
       cursor: not-allowed;
}

.composition-list {
       display: flex;
       flex-direction: column;
       gap: 8px;
       margin-top: 14px;
}

.composition-item {
       display: flex;
       align-items: center;
       gap: 11px;
       padding: 11px;
       border-radius: 10px;
       background: rgba(148, 163, 184, .06);
       border: 1px solid rgba(148, 163, 184, .1);
}

.composition-item-icon {
       width: 36px;
       height: 36px;
       flex-shrink: 0;
       display: grid;
       place-items: center;
       border-radius: 9px;
       color: #60a5fa;
       background: rgba(59, 130, 246, .12);
}

.composition-item-info {
       flex: 1;
       min-width: 0;
}

.composition-item-info strong,
.composition-item-info small {
       display: block;
       overflow: hidden;
       text-overflow: ellipsis;
       white-space: nowrap;
}

.composition-item-info strong {
       font-size: 12px;
}

.composition-item-info small {
       color: #94a3b8;
       font-size: 10px;
       margin-top: 4px;
}

.quantity-control {
       display: flex;
       align-items: center;
       gap: 10px;
}

.quantity-control button,
.remove-item-button {
       width: 28px;
       height: 28px;
       display: grid;
       place-items: center;
       border: 0;
       border-radius: 7px;
       cursor: pointer;
}

.quantity-control button {
       color: #cbd5e1;
       background: rgba(148, 163, 184, .12);
}

.quantity-control strong {
       font-size: 12px;
       min-width: 12px;
       text-align: center;
}

.remove-item-button {
       color: #f87171;
       background: rgba(239, 68, 68, .1);
       margin-left: 3px;
}

.composition-empty {
       display: flex;
       align-items: center;
       gap: 9px;
       padding: 16px;
       margin-top: 12px;
       border: 1px dashed rgba(148, 163, 184, .2);
       border-radius: 10px;
       color: #94a3b8;
       font-size: 12px;
}

.spin {
       animation: spin 1s linear infinite;
}

@keyframes spin {
       to {
              transform: rotate(360deg);
       }
}

@media (max-width: 1100px) {
       .combos-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }
}

@media (max-width: 700px) {
       .page-heading {
              align-items: flex-start;
              flex-direction: column;
       }

       .combo-stats {
              grid-template-columns: 1fr;
       }

       .combos-grid {
              grid-template-columns: 1fr;
       }

       .combo-toolbar {
              flex-direction: column;
       }

       .combo-toolbar select {
              width: 100%;
              min-height: 42px;
       }

       .modal-overlay {
              padding: 8px;
       }

       .combo-modal {
              max-height: 96vh;
       }

       .modal-header,
       .modal-footer {
              padding: 16px;
       }

       .modal-body {
              padding: 17px 16px;
       }

       .item-builder {
              grid-template-columns: 1fr;
       }

       .quantity-field {
              grid-column: auto;
       }

       .form-grid {
              grid-template-columns: 1fr;
       }

       .field.full {
              grid-column: auto;
       }
}
</style>
