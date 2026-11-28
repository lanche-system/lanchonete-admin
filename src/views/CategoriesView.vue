<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import {
       Search, Plus, Pencil, Tags, Image as ImageIcon,
       X, Save, RefreshCw, Eye, EyeOff, Package, Filter
} from 'lucide-vue-next'
import api from '../services/api'

const categories = ref([])
const loading = ref(false)
const saving = ref(false)
const search = ref('')
const statusFilter = ref('all')
const modalOpen = ref(false)
const editingId = ref(null)
const errorMessage = ref('')

const emptyForm = () => ({
       name: '',
       description: '',
       image: '',
       position: 0,
       isActive: true
})

const form = reactive(emptyForm())

const filteredCategories = computed(() => {
       const term = search.value.trim().toLowerCase()

       return categories.value.filter(category => {
              const matchesSearch =
                     !term ||
                     category.name?.toLowerCase().includes(term) ||
                     category.description?.toLowerCase().includes(term)

              const matchesStatus =
                     statusFilter.value === 'all' ||
                     (statusFilter.value === 'active' && category.isActive) ||
                     (statusFilter.value === 'inactive' && !category.isActive)

              return matchesSearch && matchesStatus
       })
})

const activeCount = computed(() =>
       categories.value.filter(category => category.isActive).length
)

const inactiveCount = computed(() =>
       categories.value.filter(category => !category.isActive).length
)

const totalProducts = computed(() =>
       categories.value.reduce(
              (total, category) => total + (category._count?.products || 0),
              0
       )
)

async function loadCategories() {
       loading.value = true
       errorMessage.value = ''

       try {
              const { data } = await api.get('/categories/manage')
              categories.value = data.data || []
       } catch (error) {
              errorMessage.value =
                     error.response?.data?.message ||
                     'Não foi possível carregar as categorias.'
       } finally {
              loading.value = false
       }
}

function openCreateModal() {
       editingId.value = null
       Object.assign(form, emptyForm())
       errorMessage.value = ''
       modalOpen.value = true
}

function openEditModal(category) {
       editingId.value = category.id

       Object.assign(form, {
              name: category.name || '',
              description: category.description || '',
              image: category.image || '',
              position: category.position ?? 0,
              isActive: category.isActive
       })

       errorMessage.value = ''
       modalOpen.value = true
}

async function saveCategory() {
       if (!form.name.trim()) {
              errorMessage.value = 'Informe o nome da categoria.'
              return
       }

       if (form.name.trim().length < 2) {
              errorMessage.value = 'O nome precisa ter pelo menos 2 caracteres.'
              return
       }

       if (Number(form.position) < 0 || !Number.isInteger(Number(form.position))) {
              errorMessage.value = 'A posição precisa ser um número inteiro maior ou igual a zero.'
              return
       }

       saving.value = true
       errorMessage.value = ''

       const payload = {
              name: form.name.trim(),
              description: form.description.trim() || null,
              image: form.image.trim() || null,
              position: Number(form.position)
       }

       try {
              if (editingId.value) {
                     payload.isActive = form.isActive
                     await api.patch(`/categories/${editingId.value}`, payload)
              } else {
                     await api.post('/categories', payload)
              }

              modalOpen.value = false
              await loadCategories()
       } catch (error) {
              errorMessage.value =
                     error.response?.data?.message ||
                     'Não foi possível salvar a categoria.'
       } finally {
              saving.value = false
       }
}

async function toggleActive(category) {
       const nextValue = !category.isActive

       try {
              await api.patch(`/categories/${category.id}`, {
                     isActive: nextValue
              })

              category.isActive = nextValue
       } catch (error) {
              errorMessage.value =
                     error.response?.data?.message ||
                     'Não foi possível alterar a situação da categoria.'
       }
}

function closeModal() {
       if (saving.value) return
       modalOpen.value = false
}

onMounted(loadCategories)
</script>

<template>
       <div class="categories-page">
              <header class="page-heading">
                     <div>
                            <span class="page-eyebrow">CATÁLOGO</span>
                            <h1>Categorias</h1>
                            <p>Organize os produtos da lanchonete em categorias.</p>
                     </div>

                     <button class="primary-button" @click="openCreateModal">
                            <Plus :size="18" />
                            Nova categoria
                     </button>
              </header>

              <div class="category-stats">
                     <div class="category-stat-card">
                            <div class="category-stat-icon">
                                   <Tags :size="20" />
                            </div>
                            <div>
                                   <span>Total de categorias</span>
                                   <strong>{{ categories.length }}</strong>
                            </div>
                     </div>

                     <div class="category-stat-card">
                            <div class="category-stat-icon green">
                                   <Eye :size="20" />
                            </div>
                            <div>
                                   <span>Categorias ativas</span>
                                   <strong>{{ activeCount }}</strong>
                            </div>
                     </div>

                     <div class="category-stat-card">
                            <div class="category-stat-icon yellow">
                                   <Package :size="20" />
                            </div>
                            <div>
                                   <span>Produtos vinculados</span>
                                   <strong>{{ totalProducts }}</strong>
                            </div>
                     </div>
              </div>

              <div class="categories-toolbar glass-panel">
                     <div class="categories-search">
                            <Search :size="18" />

                            <input v-model="search" type="text" placeholder="Buscar categoria..." />

                            <button v-if="search" class="clear-search" @click="search = ''">
                                   <X :size="15" />
                            </button>
                     </div>

                     <div class="categories-filters">
                            <div class="category-filter-control">
                                   <Filter :size="16" />

                                   <select v-model="statusFilter">
                                          <option value="all">Todas as situações</option>
                                          <option value="active">Ativas</option>
                                          <option value="inactive">Inativas</option>
                                   </select>
                            </div>

                            <button class="icon-button" title="Atualizar categorias" @click="loadCategories">
                                   <RefreshCw :size="17" />
                            </button>
                     </div>
              </div>

              <div v-if="errorMessage && !modalOpen" class="products-error">
                     {{ errorMessage }}
              </div>

              <div v-if="loading" class="categories-loading">
                     <RefreshCw :size="22" class="spin" />
                     Carregando categorias...
              </div>

              <div v-else-if="filteredCategories.length" class="categories-grid">
                     <article v-for="category in filteredCategories" :key="category.id"
                            class="category-card glass-panel">
                            <div class="category-card-image">
                                   <img v-if="category.image" :src="category.image" :alt="category.name"
                                          loading="lazy" />

                                   <div v-else class="category-image-placeholder">
                                          <ImageIcon :size="32" />
                                          <span>Sem imagem</span>
                                   </div>

                                   <span class="category-status"
                                          :class="category.isActive ? 'is-active' : 'is-inactive'">
                                          {{ category.isActive ? 'Ativa' : 'Inativa' }}
                                   </span>

                                   <span class="category-position">
                                          #{{ category.position }}
                                   </span>
                            </div>

                            <div class="category-card-content">
                                   <h3>{{ category.name }}</h3>

                                   <p class="category-description">
                                          {{ category.description || 'Nenhuma descrição cadastrada.' }}
                                   </p>

                                   <div class="category-product-count">
                                          <Package :size="15" />
                                          <span>
                                                 {{ category._count?.products || 0 }}
                                                 {{ category._count?.products === 1 ? 'produto vinculado' : 'produtos vinculados' }}
                                          </span>
                                   </div>

                                   <div class="category-card-footer">
                                          <button class="category-edit-button" @click="openEditModal(category)">
                                                 <Pencil :size="15" />
                                                 Editar
                                          </button>

                                          <button class="category-toggle-button"
                                                 :title="category.isActive ? 'Desativar categoria' : 'Ativar categoria'"
                                                 @click="toggleActive(category)">
                                                 <EyeOff v-if="category.isActive" :size="17" />
                                                 <Eye v-else :size="17" />
                                                 {{ category.isActive ? 'Desativar' : 'Ativar' }}
                                          </button>
                                   </div>
                            </div>
                     </article>
              </div>

              <div v-else class="categories-empty glass-panel">
                     <Tags :size="38" />
                     <h3>Nenhuma categoria encontrada</h3>
                     <p>
                            {{ categories.length
                                   ? 'Tente alterar a pesquisa ou o filtro.'
                                   : 'Cadastre a primeira categoria para organizar seus produtos.' }}
                     </p>

                     <button class="primary-button" @click="openCreateModal">
                            <Plus :size="17" />
                            Cadastrar categoria
                     </button>
              </div>

              <Teleport to="body">
                     <div v-if="modalOpen" class="modal-overlay" @click.self="closeModal">
                            <section class="category-modal glass-panel">
                                   <header class="category-modal-header">
                                          <div>
                                                 <span class="page-eyebrow">CATÁLOGO</span>
                                                 <h2>{{ editingId ? 'Editar categoria' : 'Nova categoria' }}</h2>
                                                 <p>Configure as informações e a organização da categoria.</p>
                                          </div>

                                          <button class="icon-button" @click="closeModal">
                                                 <X :size="19" />
                                          </button>
                                   </header>

                                   <form class="category-form" @submit.prevent="saveCategory">
                                          <div class="form-field">
                                                 <label for="category-name">Nome *</label>
                                                 <input id="category-name" v-model="form.name" type="text"
                                                        maxlength="100" placeholder="Ex.: Hambúrgueres" required />
                                          </div>

                                          <div class="form-field">
                                                 <label for="category-description">Descrição</label>
                                                 <textarea id="category-description" v-model="form.description"
                                                        maxlength="500" rows="3"
                                                        placeholder="Descreva essa categoria..." />
                                          </div>

                                          <div class="form-row">
                                                 <div class="form-field">
                                                        <label for="category-position">Posição na listagem</label>
                                                        <input id="category-position" v-model.number="form.position"
                                                               type="number" min="0" step="1" placeholder="0" />
                                                        <small>Menor posição aparece primeiro.</small>
                                                 </div>

                                                 <div class="form-field">
                                                        <label for="category-image">URL da imagem</label>
                                                        <input id="category-image" v-model="form.image" type="url"
                                                               maxlength="1000" placeholder="https://..." />
                                                 </div>
                                          </div>

                                          <div v-if="form.image" class="category-image-preview">
                                                 <img :src="form.image" alt="Prévia da categoria" />
                                                 <span>Prévia da imagem</span>
                                          </div>

                                          <label v-if="editingId" class="switch-option">
                                                 <input v-model="form.isActive" type="checkbox" />
                                                 <span class="switch-track" />
                                                 <span>
                                                        <strong>Categoria ativa</strong>
                                                        <small>Disponível na listagem pública</small>
                                                 </span>
                                          </label>

                                          <div v-if="errorMessage" class="products-error">
                                                 {{ errorMessage }}
                                          </div>

                                          <footer class="category-modal-footer">
                                                 <button type="button" class="secondary-button" :disabled="saving"
                                                        @click="closeModal">
                                                        Cancelar
                                                 </button>

                                                 <button type="submit" class="primary-button" :disabled="saving">
                                                        <Save v-if="!saving" :size="17" />
                                                        <RefreshCw v-else :size="17" class="spin" />
                                                        {{ saving ? 'Salvando...' : 'Salvar categoria' }}
                                                 </button>
                                          </footer>
                                   </form>
                            </section>
                     </div>
              </Teleport>
       </div>
</template>