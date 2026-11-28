<script setup>
import { computed, onMounted, ref } from 'vue'
import api from '../services/api'
import {
       Plus,
       Search,
       Pencil,
       Power,
       X,
       Check,
       Puzzle,
       Package,
       LoaderCircle,
       AlertCircle
} from 'lucide-vue-next'

const addons = ref([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const search = ref('')
const filter = ref('ALL')
const modalOpen = ref(false)
const editingId = ref(null)

const emptyForm = () => ({
       name: '',
       description: '',
       isAvailable: true
})

const form = ref(emptyForm())

const filteredAddons = computed(() => {
       const term = search.value.trim().toLowerCase()

       return addons.value.filter(addon => {
              const matchesSearch =
                     !term ||
                     addon.name?.toLowerCase().includes(term) ||
                     addon.description?.toLowerCase().includes(term)

              const matchesFilter =
                     filter.value === 'ALL' ||
                     (filter.value === 'AVAILABLE' && addon.isAvailable) ||
                     (filter.value === 'UNAVAILABLE' && !addon.isAvailable)

              return matchesSearch && matchesFilter
       })
})

const availableCount = computed(
       () => addons.value.filter(addon => addon.isAvailable).length
)

const unavailableCount = computed(
       () => addons.value.filter(addon => !addon.isAvailable).length
)

async function loadAddons() {
       loading.value = true
       error.value = ''

       try {
              const { data } = await api.get('/addons/manage')
              addons.value = data.data || []
       } catch (err) {
              error.value =
                     err.response?.data?.message ||
                     'Não foi possível carregar os adicionais.'
       } finally {
              loading.value = false
       }
}

function openCreateModal() {
       editingId.value = null
       form.value = emptyForm()
       error.value = ''
       modalOpen.value = true
}

function openEditModal(addon) {
       editingId.value = addon.id

       form.value = {
              name: addon.name,
              description: addon.description || '',
              isAvailable: addon.isAvailable
       }

       error.value = ''
       modalOpen.value = true
}

function closeModal() {
       if (saving.value) return

       modalOpen.value = false
       editingId.value = null
       form.value = emptyForm()
       error.value = ''
}

async function saveAddon() {
       if (form.value.name.trim().length < 2) {
              error.value = 'O nome precisa ter pelo menos 2 caracteres.'
              return
       }

       saving.value = true
       error.value = ''

       const payload = {
              name: form.value.name.trim(),
              description: form.value.description.trim() || null,
              isAvailable: form.value.isAvailable
       }

       try {
              if (editingId.value) {
                     await api.patch(`/addons/${editingId.value}`, payload)
              } else {
                     await api.post('/addons', payload)
              }

              closeModal()
              await loadAddons()
       } catch (err) {
              error.value =
                     err.response?.data?.message ||
                     'Não foi possível salvar o adicional.'
       } finally {
              saving.value = false
       }
}

async function toggleAvailability(addon) {
       const action = addon.isAvailable ? 'desativar' : 'ativar'

       if (!window.confirm(`Deseja realmente ${action} "${addon.name}"?`)) {
              return
       }

       try {
              await api.patch(`/addons/${addon.id}`, {
                     isAvailable: !addon.isAvailable
              })

              await loadAddons()
       } catch (err) {
              window.alert(
                     err.response?.data?.message ||
                     'Não foi possível alterar a disponibilidade.'
              )
       }
}

onMounted(loadAddons)
</script>

<template>
       <main class="addons-page">
              <header class="page-heading">
                     <div>
                            <span class="page-eyebrow">CATÁLOGO</span>
                            <h1>Adicionais</h1>
                            <p>Gerencie os adicionais disponíveis para seus produtos.</p>
                     </div>

                     <button class="primary-button" @click="openCreateModal">
                            <Plus :size="18" />
                            Novo adicional
                     </button>
              </header>

              <section class="addon-stats">
                     <article class="addon-stat">
                            <div class="stat-icon blue">
                                   <Puzzle :size="20" />
                            </div>
                            <div>
                                   <span>Total de adicionais</span>
                                   <strong>{{ addons.length }}</strong>
                            </div>
                     </article>

                     <article class="addon-stat">
                            <div class="stat-icon green">
                                   <Check :size="20" />
                            </div>
                            <div>
                                   <span>Disponíveis</span>
                                   <strong>{{ availableCount }}</strong>
                            </div>
                     </article>

                     <article class="addon-stat">
                            <div class="stat-icon orange">
                                   <Power :size="20" />
                            </div>
                            <div>
                                   <span>Indisponíveis</span>
                                   <strong>{{ unavailableCount }}</strong>
                            </div>
                     </article>
              </section>

              <section class="addons-content">
                     <div class="addons-toolbar">
                            <div class="search-box">
                                   <Search :size="18" />
                                   <input v-model="search" type="text" placeholder="Buscar adicional..." />
                                   <button v-if="search" class="clear-search" @click="search = ''">
                                          <X :size="15" />
                                   </button>
                            </div>

                            <div class="filter-tabs">
                                   <button :class="{ active: filter === 'ALL' }" @click="filter = 'ALL'">
                                          Todos
                                   </button>
                                   <button :class="{ active: filter === 'AVAILABLE' }" @click="filter = 'AVAILABLE'">
                                          Disponíveis
                                   </button>
                                   <button :class="{ active: filter === 'UNAVAILABLE' }"
                                          @click="filter = 'UNAVAILABLE'">
                                          Indisponíveis
                                   </button>
                            </div>
                     </div>

                     <div v-if="loading" class="addons-loading">
                            <LoaderCircle class="spin" :size="30" />
                            <span>Carregando adicionais...</span>
                     </div>

                     <div v-else-if="error && !modalOpen" class="addons-feedback error">
                            <AlertCircle :size="20" />
                            {{ error }}
                            <button @click="loadAddons">Tentar novamente</button>
                     </div>

                     <div v-else-if="filteredAddons.length" class="addons-grid">
                            <article v-for="addon in filteredAddons" :key="addon.id" class="addon-card">
                                   <div class="addon-card-top">
                                          <div class="addon-icon">
                                                 <Puzzle :size="21" />
                                          </div>

                                          <span class="availability-badge"
                                                 :class="addon.isAvailable ? 'is-available' : 'is-unavailable'">
                                                 {{ addon.isAvailable ? 'Disponível' : 'Indisponível' }}
                                          </span>
                                   </div>

                                   <div class="addon-info">
                                          <h3>{{ addon.name }}</h3>
                                          <p>
                                                 {{ addon.description || 'Nenhuma descrição cadastrada.' }}
                                          </p>
                                   </div>

                                   <div class="addon-card-footer">
                                          <div class="linked-products">
                                                 <Package :size="16" />
                                                 <span>
                                                        {{ addon._count?.products ?? 0 }}
                                                        {{ addon._count?.products === 1 ? 'produto vinculado' :
                                                        'produtos vinculados' }}
                                                 </span>
                                          </div>

                                          <div class="addon-actions">
                                                 <button class="icon-button" title="Editar adicional"
                                                        @click="openEditModal(addon)">
                                                        <Pencil :size="17" />
                                                 </button>

                                                 <button class="icon-button"
                                                        :class="{ 'action-active': addon.isAvailable }"
                                                        :title="addon.isAvailable ? 'Desativar' : 'Ativar'"
                                                        @click="toggleAvailability(addon)">
                                                        <Power :size="17" />
                                                 </button>
                                          </div>
                                   </div>
                            </article>
                     </div>

                     <div v-else class="addons-empty">
                            <div class="empty-icon">
                                   <Puzzle :size="30" />
                            </div>
                            <h3>Nenhum adicional encontrado</h3>
                            <p>
                                   {{ search
                                          ? 'Tente pesquisar com outro termo.'
                                          : 'Cadastre seu primeiro adicional para começar.' }}
                            </p>

                            <button v-if="!search" class="primary-button" @click="openCreateModal">
                                   <Plus :size="17" />
                                   Cadastrar adicional
                            </button>
                     </div>
              </section>

              <div v-if="modalOpen" class="modal-overlay" @click.self="closeModal">
                     <section class="addon-modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="page-eyebrow">CATÁLOGO</span>
                                          <h2>{{ editingId ? 'Editar adicional' : 'Novo adicional' }}</h2>
                                          <p>Preencha as informações do adicional.</p>
                                   </div>

                                   <button class="modal-close" @click="closeModal">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <form @submit.prevent="saveAddon">
                                   <div class="form-field">
                                          <label for="addon-name">Nome do adicional *</label>
                                          <input id="addon-name" v-model="form.name" type="text" maxlength="100"
                                                 placeholder="Ex.: Queijo extra" required />
                                   </div>

                                   <div class="form-field">
                                          <label for="addon-description">Descrição</label>
                                          <textarea id="addon-description" v-model="form.description" maxlength="500"
                                                 rows="4" placeholder="Descreva esse adicional..." />
                                          <span class="field-counter">
                                                 {{ form.description.length }}/500
                                          </span>
                                   </div>

                                   <label class="availability-switch">
                                          <div>
                                                 <strong>Disponível para venda</strong>
                                                 <span>Permite que esse adicional seja selecionado.</span>
                                          </div>

                                          <input v-model="form.isAvailable" type="checkbox" />
                                          <span class="switch-track"></span>
                                   </label>

                                   <div v-if="error" class="modal-error">
                                          <AlertCircle :size="17" />
                                          {{ error }}
                                   </div>

                                   <footer class="modal-footer">
                                          <button type="button" class="secondary-button" :disabled="saving"
                                                 @click="closeModal">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="primary-button" :disabled="saving">
                                                 <LoaderCircle v-if="saving" class="spin" :size="17" />
                                                 <Check v-else :size="17" />
                                                 {{ saving ? 'Salvando...' : 'Salvar adicional' }}
                                          </button>
                                   </footer>
                            </form>
                     </section>
              </div>
       </main>
</template>

<style scoped>
.addons-page {
       display: flex;
       flex-direction: column;
       gap: 26px;
       color: var(--text-primary, #f1f5f9);
}

.page-heading {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 20px;
}

.page-eyebrow {
       display: block;
       color: #60a5fa;
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.7px;
       margin-bottom: 8px;
}

.page-heading h1,
.modal-header h2 {
       margin: 0;
       font-size: 27px;
       font-weight: 750;
       letter-spacing: -0.7px;
}

.page-heading p,
.modal-header p {
       margin: 7px 0 0;
       color: var(--text-secondary, #94a3b8);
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
       border-radius: 10px;
       font-size: 12px;
       font-weight: 700;
       cursor: pointer;
       transition: .2s;
}

.primary-button {
       border: 1px solid #3b82f6;
       background: #2563eb;
       color: white;
}

.primary-button:hover {
       background: #1d4ed8;
       transform: translateY(-1px);
}

.primary-button:disabled,
.secondary-button:disabled {
       opacity: .55;
       cursor: not-allowed;
       transform: none;
}

.secondary-button {
       border: 1px solid var(--border-color, #334155);
       background: transparent;
       color: var(--text-primary, #e2e8f0);
}

.addon-stats {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       gap: 15px;
}

.addon-stat {
       display: flex;
       align-items: center;
       gap: 14px;
       padding: 19px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .13));
       border-radius: 14px;
       background: var(--card-bg, rgba(15, 23, 42, .55));
}

.stat-icon,
.addon-icon,
.empty-icon {
       display: grid;
       place-items: center;
       flex-shrink: 0;
       width: 43px;
       height: 43px;
       border-radius: 12px;
}

.stat-icon.blue {
       color: #60a5fa;
       background: rgba(59, 130, 246, .13);
}

.stat-icon.green {
       color: #4ade80;
       background: rgba(34, 197, 94, .12);
}

.stat-icon.orange {
       color: #fb923c;
       background: rgba(249, 115, 22, .12);
}

.addon-stat span {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       margin-bottom: 5px;
}

.addon-stat strong {
       font-size: 23px;
       font-weight: 750;
}

.addons-content {
       padding: 20px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .13));
       border-radius: 16px;
       background: var(--card-bg, rgba(15, 23, 42, .55));
}

.addons-toolbar {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 16px;
       margin-bottom: 22px;
}

.search-box {
       display: flex;
       align-items: center;
       gap: 10px;
       width: min(340px, 100%);
       height: 42px;
       padding: 0 12px;
       border: 1px solid var(--border-color, #334155);
       border-radius: 10px;
       color: var(--text-secondary, #94a3b8);
       background: rgba(2, 6, 23, .2);
}

.search-box input {
       width: 100%;
       border: 0;
       outline: 0;
       background: transparent;
       color: var(--text-primary, #f1f5f9);
       font-size: 12px;
}

.search-box input::placeholder {
       color: #64748b;
}

.clear-search,
.modal-close {
       display: grid;
       place-items: center;
       border: 0;
       background: transparent;
       color: var(--text-secondary, #94a3b8);
       cursor: pointer;
}

.filter-tabs {
       display: flex;
       gap: 5px;
       padding: 4px;
       border: 1px solid var(--border-color, #334155);
       border-radius: 10px;
       background: rgba(2, 6, 23, .2);
}

.filter-tabs button {
       padding: 8px 12px;
       border: 0;
       border-radius: 7px;
       background: transparent;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       cursor: pointer;
}

.filter-tabs button.active {
       color: white;
       background: #2563eb;
}

.addons-grid {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       gap: 14px;
}

.addon-card {
       min-width: 0;
       padding: 17px;
       border: 1px solid var(--border-color, rgba(148, 163, 184, .13));
       border-radius: 13px;
       background: rgba(2, 6, 23, .18);
       transition: .2s;
}

.addon-card:hover {
       border-color: rgba(96, 165, 250, .35);
       transform: translateY(-2px);
}

.addon-card-top,
.addon-card-footer {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 10px;
}

.addon-icon {
       color: #60a5fa;
       background: rgba(59, 130, 246, .13);
}

.availability-badge {
       padding: 5px 9px;
       border-radius: 20px;
       font-size: 10px;
       font-weight: 700;
}

.is-available {
       color: #4ade80;
       background: rgba(34, 197, 94, .12);
}

.is-unavailable {
       color: #fb923c;
       background: rgba(249, 115, 22, .12);
}

.addon-info {
       min-height: 86px;
       padding: 17px 0 13px;
}

.addon-info h3 {
       margin: 0 0 7px;
       font-size: 15px;
       font-weight: 700;
}

.addon-info p {
       margin: 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       line-height: 1.6;
       overflow-wrap: anywhere;
}

.addon-card-footer {
       padding-top: 13px;
       border-top: 1px solid var(--border-color, rgba(148, 163, 184, .12));
}

.linked-products {
       display: flex;
       align-items: center;
       gap: 7px;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.addon-actions {
       display: flex;
       gap: 5px;
}

.icon-button {
       display: grid;
       place-items: center;
       width: 32px;
       height: 32px;
       border: 1px solid var(--border-color, #334155);
       border-radius: 8px;
       background: transparent;
       color: var(--text-secondary, #94a3b8);
       cursor: pointer;
}

.icon-button:hover {
       color: #60a5fa;
       border-color: #3b82f6;
}

.icon-button.action-active:hover {
       color: #fb923c;
       border-color: #f97316;
}

.addons-loading,
.addons-empty,
.addons-feedback {
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 12px;
       min-height: 240px;
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
}

.addons-empty h3 {
       margin: 5px 0 0;
       color: var(--text-primary, #f1f5f9);
       font-size: 16px;
}

.addons-empty p {
       margin: 0 0 8px;
       text-align: center;
}

.empty-icon {
       width: 60px;
       height: 60px;
       color: #60a5fa;
       background: rgba(59, 130, 246, .12);
}

.addons-feedback.error {
       color: #fca5a5;
}

.addons-feedback button {
       border: 0;
       background: transparent;
       color: #60a5fa;
       cursor: pointer;
}

.modal-overlay {
       position: fixed;
       inset: 0;
       z-index: 1000;
       display: grid;
       place-items: center;
       padding: 20px;
       background: rgba(2, 6, 23, .75);
       backdrop-filter: blur(7px);
}

.addon-modal {
       width: min(100%, 500px);
       max-height: 90vh;
       overflow-y: auto;
       padding: 25px;
       border: 1px solid var(--border-color, #334155);
       border-radius: 17px;
       background: var(--surface-bg, #111827);
       box-shadow: 0 25px 80px rgba(0, 0, 0, .4);
}

.modal-header {
       display: flex;
       justify-content: space-between;
       gap: 15px;
       margin-bottom: 25px;
}

.modal-header h2 {
       font-size: 21px;
}

.modal-close {
       align-self: flex-start;
       width: 34px;
       height: 34px;
       border-radius: 8px;
}

.modal-close:hover {
       background: rgba(148, 163, 184, .1);
}

.form-field {
       display: flex;
       flex-direction: column;
       gap: 9px;
       margin-bottom: 18px;
}

.form-field label {
       color: var(--text-primary, #e2e8f0);
       font-size: 12px;
       font-weight: 650;
}

.form-field input,
.form-field textarea {
       width: 100%;
       padding: 12px 13px;
       border: 1px solid var(--border-color, #334155);
       border-radius: 9px;
       outline: none;
       background: rgba(2, 6, 23, .3);
       color: var(--text-primary, #f1f5f9);
       font: inherit;
       font-size: 12px;
       resize: vertical;
}

.form-field input:focus,
.form-field textarea:focus {
       border-color: #3b82f6;
}

.form-field input::placeholder,
.form-field textarea::placeholder {
       color: #64748b;
}

.field-counter {
       align-self: flex-end;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.availability-switch {
       position: relative;
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       padding: 14px;
       border: 1px solid var(--border-color, #334155);
       border-radius: 10px;
       cursor: pointer;
}

.availability-switch div {
       display: flex;
       flex-direction: column;
       gap: 5px;
}

.availability-switch strong {
       font-size: 12px;
}

.availability-switch div span {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.availability-switch input {
       position: absolute;
       opacity: 0;
}

.switch-track {
       position: relative;
       flex-shrink: 0;
       width: 38px;
       height: 21px;
       border-radius: 20px;
       background: #475569;
       transition: .2s;
}

.switch-track::after {
       content: '';
       position: absolute;
       top: 3px;
       left: 3px;
       width: 15px;
       height: 15px;
       border-radius: 50%;
       background: white;
       transition: .2s;
}

.availability-switch input:checked+.switch-track {
       background: #2563eb;
}

.availability-switch input:checked+.switch-track::after {
       transform: translateX(17px);
}

.modal-error {
       display: flex;
       align-items: center;
       gap: 8px;
       margin-top: 15px;
       padding: 11px;
       border-radius: 8px;
       background: rgba(239, 68, 68, .1);
       color: #fca5a5;
       font-size: 11px;
}

.modal-footer {
       display: flex;
       justify-content: flex-end;
       gap: 10px;
       margin-top: 24px;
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
       .addons-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }
}

@media (max-width: 700px) {

       .page-heading,
       .addons-toolbar {
              align-items: stretch;
              flex-direction: column;
       }

       .page-heading {
              gap: 15px;
       }

       .page-heading .primary-button {
              align-self: flex-start;
       }

       .addon-stats {
              grid-template-columns: 1fr;
       }

       .addons-grid {
              grid-template-columns: 1fr;
       }

       .filter-tabs {
              overflow-x: auto;
       }

       .filter-tabs button {
              white-space: nowrap;
       }

       .addons-content {
              padding: 13px;
       }

       .addon-modal {
              padding: 19px;
       }
}
</style>