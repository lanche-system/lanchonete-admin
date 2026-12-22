
<script setup>
import { computed, onMounted, ref, watch, onUnmounted } from 'vue'
import Swal from 'sweetalert2'

import {
       Search,
       Plus,
       RefreshCw,
       Users,
       ShieldCheck,
       UserRound,
       Pencil,
       Power,
       X,
       LoaderCircle,
       Mail,
       Phone,
       CalendarDays,
       Shield,
       LockKeyhole,
       ChevronDown
} from 'lucide-vue-next'

import api from '../services/api'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()

// ======================================================
// ESTADO
// ======================================================

const users = ref([])
const roles = ref([])

const loading = ref(false)
const saving = ref(false)

const search = ref('')
const statusFilter = ref('ALL')
const roleFilter = ref('ALL')

const showModal = ref(false)
const editingUser = ref(null)

const form = ref({
       name: '',
       email: '',
       phone: '',
       password: '',
       isActive: true,
       roleIds: []
})

// ======================================================
// PERMISSÕES
// ======================================================

function hasPermission(permission) {
       if (authStore.isAdmin) return true

       if (typeof authStore.hasPermission === 'function') {
              return authStore.hasPermission(permission)
       }

       const permissions = authStore.permissions || []

       return permissions.some(item => {
              const name = typeof item === 'string' ? item : item.name
              return name === permission
       })
}

const canView = computed(() => hasPermission('users.view'))
const canCreate = computed(() => hasPermission('users.create'))
const canUpdate = computed(() => hasPermission('users.update'))
const canManageRoles = computed(() => hasPermission('users.manage_roles'))

// ======================================================
// DADOS COMPUTADOS
// ======================================================

const filteredUsers = computed(() => {
       let result = [...users.value]

       const term = search.value.trim().toLowerCase()

       if (term) {
              result = result.filter(user => (
                     user.name?.toLowerCase().includes(term) ||
                     user.email?.toLowerCase().includes(term) ||
                     user.phone?.toLowerCase().includes(term)
              ))
       }

       if (statusFilter.value === 'ACTIVE') {
              result = result.filter(user => user.isActive)
       }

       if (statusFilter.value === 'INACTIVE') {
              result = result.filter(user => !user.isActive)
       }

       if (roleFilter.value !== 'ALL') {
              result = result.filter(user =>
                     user.roles?.some(role => role.id === roleFilter.value)
              )
       }

       return result
})

const activeUsers = computed(() =>
       users.value.filter(user => user.isActive).length
)

const inactiveUsers = computed(() =>
       users.value.filter(user => !user.isActive).length
)

const totalUsers = computed(() => users.value.length)

const selectedRoles = computed(() =>
       roles.value.filter(role => form.value.roleIds.includes(role.id))
)

// ======================================================
// NORMALIZAÇÃO DAS RESPOSTAS
// ======================================================

function extractData(response) {
       const result = response?.data

       if (Array.isArray(result)) return result
       if (Array.isArray(result?.data)) return result.data
       if (Array.isArray(result?.users)) return result.users
       if (Array.isArray(result?.roles)) return result.roles

       return []
}

// ======================================================
// CARREGAMENTO
// ======================================================

async function loadUsers() {
       if (!canView.value) return

       loading.value = true

       try {
              const response = await api.get('/users')
              users.value = extractData(response)
       } catch (error) {
              console.error('Erro ao carregar usuários:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar usuários',
                     text: error.response?.data?.message ||
                            'Não foi possível carregar os usuários.'
              })
       } finally {
              loading.value = false
       }
}

async function loadRoles() {
       try {
              const response = await api.get('/users/roles')
              roles.value = extractData(response)
       } catch (error) {
              console.error('Erro ao carregar papéis:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Erro ao carregar papéis',
                     text: error.response?.data?.message ||
                            'Não foi possível carregar os papéis.'
              })
       }
}

async function loadData() {
       await Promise.all([loadUsers(), loadRoles()])
}

// ======================================================
// MODAL
// ======================================================

function resetForm() {
       form.value = {
              name: '',
              email: '',
              phone: '',
              password: '',
              isActive: true,
              roleIds: []
       }

       editingUser.value = null
}

function openCreateModal() {
       if (!canCreate.value) return

       resetForm()
       showModal.value = true
}

function openEditModal(user) {
       if (!canUpdate.value) return

       editingUser.value = user

       form.value = {
              name: user.name || '',
              email: user.email || '',
              phone: user.phone || '',
              password: '',
              isActive: Boolean(user.isActive),
              roleIds: (user.roles || []).map(role => role.id)
       }

       showModal.value = true
}

function closeModal() {
       if (saving.value) return

       showModal.value = false
       resetForm()
}

// Impede a página de rolar por trás do modal.
watch(showModal, (isOpen) => {
       document.body.style.overflow = isOpen ? 'hidden' : ''
})

onUnmounted(() => {
       document.body.style.overflow = ''
})

// ======================================================
// PAPÉIS
// ======================================================

function toggleRole(roleId) {
       if (!canManageRoles.value) return

       const selected = form.value.roleIds

       if (selected.includes(roleId)) {
              form.value.roleIds = selected.filter(id => id !== roleId)
       } else {
              form.value.roleIds = [...selected, roleId]
       }
}

// ======================================================
// VALIDAÇÃO
// ======================================================

function validateForm() {
       if (!form.value.name.trim()) {
              Swal.fire('Atenção', 'Informe o nome do usuário.', 'warning')
              return false
       }

       if (!form.value.email.trim()) {
              Swal.fire('Atenção', 'Informe o e-mail do usuário.', 'warning')
              return false
       }

       const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

       if (!emailRegex.test(form.value.email.trim())) {
              Swal.fire('Atenção', 'Informe um e-mail válido.', 'warning')
              return false
       }

       if (!editingUser.value && form.value.password.length < 12) {
              Swal.fire(
                     'Atenção',
                     'A senha deve possuir pelo menos 12 caracteres.',
                     'warning'
              )
              return false
       }

       if (editingUser.value && form.value.password &&
              form.value.password.length < 12) {
              Swal.fire(
                     'Atenção',
                     'A nova senha deve possuir pelo menos 12 caracteres.',
                     'warning'
              )
              return false
       }

       if (!form.value.roleIds.length) {
              Swal.fire(
                     'Atenção',
                     'Selecione pelo menos um papel para o usuário.',
                     'warning'
              )
              return false
       }

       return true
}

// ======================================================
// SALVAR USUÁRIO
// ======================================================

async function saveUser() {
       if (saving.value) return
       if (!validateForm()) return

       saving.value = true

       try {
              const payload = {
                     name: form.value.name.trim(),
                     email: form.value.email.trim().toLowerCase(),
                     phone: form.value.phone.trim() || undefined
              }

              if (form.value.password) {
                     payload.password = form.value.password
              }

              if (!editingUser.value) {
                     payload.password = form.value.password
                     payload.roleIds = form.value.roleIds

                     await api.post('/users', payload)
              } else {
                     await api.patch(`/users/${editingUser.value.id}`, {
                            ...payload,
                            isActive: form.value.isActive
                     })

                     const originalRoleIds = (editingUser.value.roles || [])
                            .map(role => role.id)
                            .sort()

                     const newRoleIds = [...form.value.roleIds].sort()

                     const rolesChanged =
                            JSON.stringify(originalRoleIds) !==
                            JSON.stringify(newRoleIds)

                     if (rolesChanged && canManageRoles.value) {
                            await api.patch(
                                   `/users/${editingUser.value.id}/roles`,
                                   { roleIds: form.value.roleIds }
                            )
                     }
              }

              showModal.value = false
              resetForm()

              await loadUsers()

              Swal.fire({
                     icon: 'success',
                     title: 'Usuário salvo!',
                     text: 'As informações foram atualizadas com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao salvar usuário:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Não foi possível salvar',
                     text: error.response?.data?.message ||
                            'Verifique os dados e tente novamente.'
              })
       } finally {
              saving.value = false
       }
}

// ======================================================
// ATIVAÇÃO / DESATIVAÇÃO
// ======================================================

async function toggleUserStatus(user) {
       if (!canUpdate.value) return

       const newStatus = !user.isActive

       const result = await Swal.fire({
              title: newStatus ? 'Ativar usuário?' : 'Desativar usuário?',
              text: newStatus
                     ? `O usuário ${user.name} poderá voltar a acessar o sistema.`
                     : `O usuário ${user.name} perderá o acesso ao sistema.`,
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: newStatus ? 'Sim, ativar' : 'Sim, desativar',
              cancelButtonText: 'Cancelar',
              reverseButtons: true
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/users/${user.id}`, {
                     isActive: newStatus
              })

              await loadUsers()

              Swal.fire({
                     icon: 'success',
                     title: newStatus ? 'Usuário ativado!' : 'Usuário desativado!',
                     timer: 1600,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao alterar status:', error)

              Swal.fire({
                     icon: 'error',
                     title: 'Operação não realizada',
                     text: error.response?.data?.message ||
                            'Não foi possível alterar o status.'
              })
       }
}

// ======================================================
// UTILITÁRIOS
// ======================================================

function formatDate(date) {
       if (!date) return '—'

       return new Intl.DateTimeFormat('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric'
       }).format(new Date(date))
}

function getInitials(name) {
       return (name || 'U')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map(part => part[0].toUpperCase())
              .join('')
}

function getRoleName(role) {
       const names = {
              ADMIN: 'Administrador',
              ATTENDANT: 'Atendente',
              DELIVERY: 'Entregador'
       }

       return names[role.name] || role.name
}

function getRoleClass(role) {
       const classes = {
              ADMIN: 'role-admin',
              ATTENDANT: 'role-attendant',
              DELIVERY: 'role-delivery'
       }

       return classes[role.name] || 'role-default'
}

onMounted(loadData)
</script>

<template>
       <main class="users-page">
              <!-- SEM PERMISSÃO -->
              <section v-if="!canView" class="access-denied">
                     <div class="denied-icon">
                            <LockKeyhole :size="32" />
                     </div>

                     <h2>Acesso não autorizado</h2>

                     <p>
                            Você não possui permissão para visualizar o gerenciamento de usuários.
                     </p>
              </section>

              <template v-else>
                     <!-- HEADER -->
                     <header class="page-header">
                            <div class="header-content">
                                   <div class="eyebrow">
                                          <Users :size="15" />
                                          ADMINISTRAÇÃO
                                   </div>

                                   <h1>Usuários</h1>

                                   <p>
                                          Gerencie os acessos e as responsabilidades dos funcionários.
                                   </p>
                            </div>

                            <div class="header-actions">
                                   <button class="btn btn-secondary"
                                          :disabled="loading"
                                          @click="loadData">
                                          <RefreshCw :size="17"
                                                 :class="{ spinning: loading }" />
                                          Atualizar
                                   </button>

                                   <button v-if="canCreate"
                                          class="btn btn-primary"
                                          @click="openCreateModal">
                                          <Plus :size="18" />
                                          Novo usuário
                                   </button>
                            </div>
                     </header>

                     <!-- INDICADORES -->
                     <section class="stats-grid">
                            <article class="stat-card">
                                   <div class="stat-icon blue">
                                          <Users :size="21" />
                                   </div>
                                   <div>
                                          <span>Total de usuários</span>
                                          <strong>{{ totalUsers }}</strong>
                                   </div>
                            </article>

                            <article class="stat-card">
                                   <div class="stat-icon green">
                                          <ShieldCheck :size="21" />
                                   </div>
                                   <div>
                                          <span>Usuários ativos</span>
                                          <strong>{{ activeUsers }}</strong>
                                   </div>
                            </article>

                            <article class="stat-card">
                                   <div class="stat-icon red">
                                          <Power :size="21" />
                                   </div>
                                   <div>
                                          <span>Usuários inativos</span>
                                          <strong>{{ inactiveUsers }}</strong>
                                   </div>
                            </article>

                            <article class="stat-card">
                                   <div class="stat-icon purple">
                                          <Shield :size="21" />
                                   </div>
                                   <div>
                                          <span>Papéis disponíveis</span>
                                          <strong>{{ roles.length }}</strong>
                                   </div>
                            </article>
                     </section>

                     <!-- LISTAGEM -->
                     <section class="users-panel">
                            <div class="panel-header">
                                   <div>
                                          <h2>Equipe</h2>
                                          <p>Usuários cadastrados no sistema.</p>
                                   </div>

                                   <span class="result-count">
                                          {{ filteredUsers.length }} resultado(s)
                                   </span>
                            </div>

                            <!-- FILTROS -->
                            <div class="filters">
                                   <div class="search-box">
                                          <Search :size="18" />
                                          <input v-model="search"
                                                 type="text"
                                                 placeholder="Buscar por nome, e-mail ou telefone..." />
                                   </div>

                                   <div class="filter-select">
                                          <select v-model="statusFilter">
                                                 <option value="ALL">Todos os status</option>
                                                 <option value="ACTIVE">Ativos</option>
                                                 <option value="INACTIVE">Inativos</option>
                                          </select>
                                          <ChevronDown :size="16" />
                                   </div>

                                   <div class="filter-select">
                                          <select v-model="roleFilter">
                                                 <option value="ALL">Todos os papéis</option>
                                                 <option v-for="role in roles"
                                                        :key="role.id"
                                                        :value="role.id">
                                                        {{ getRoleName(role) }}
                                                 </option>
                                          </select>
                                          <ChevronDown :size="16" />
                                   </div>
                            </div>

                            <!-- CARREGAMENTO -->
                            <div v-if="loading" class="loading-state">
                                   <LoaderCircle class="spinning" :size="30" />
                                   <span>Carregando usuários...</span>
                            </div>

                            <!-- TABELA -->
                            <div v-else-if="filteredUsers.length"
                                 class="table-wrapper">
                                   <table>
                                          <thead>
                                                 <tr>
                                                        <th>Usuário</th>
                                                        <th>Contato</th>
                                                        <th>Papéis</th>
                                                        <th>Cadastro</th>
                                                        <th>Status</th>
                                                        <th class="actions-column">Ações</th>
                                                 </tr>
                                          </thead>

                                          <tbody>
                                                 <tr v-for="user in filteredUsers"
                                                        :key="user.id">
                                                        <td>
                                                               <div class="user-info">
                                                                      <div class="user-avatar">
                                                                             {{ getInitials(user.name) }}
                                                                      </div>
                                                                      <div>
                                                                             <strong>{{ user.name }}</strong>
                                                                             <small>{{ user.email }}</small>
                                                                      </div>
                                                               </div>
                                                        </td>

                                                        <td>
                                                               <div class="contact-info">
                                                                      <span>
                                                                             <Phone :size="13" />
                                                                             {{ user.phone || 'Não informado' }}
                                                                      </span>
                                                               </div>
                                                        </td>

                                                        <td>
                                                               <div class="roles-list">
                                                                      <span v-for="role in user.roles || []"
                                                                             :key="role.id"
                                                                             class="role-badge"
                                                                             :class="getRoleClass(role)">
                                                                             {{ getRoleName(role) }}
                                                                      </span>

                                                                      <span v-if="!user.roles?.length"
                                                                             class="empty-role">
                                                                             Sem papel
                                                                      </span>
                                                               </div>
                                                        </td>

                                                        <td>
                                                               <span class="date-cell">
                                                                      <CalendarDays :size="14" />
                                                                      {{ formatDate(user.createdAt) }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <span class="status-badge"
                                                                      :class="user.isActive ? 'status-active' : 'status-inactive'">
                                                                      <span class="status-dot"></span>
                                                                      {{ user.isActive ? 'Ativo' : 'Inativo' }}
                                                               </span>
                                                        </td>

                                                        <td>
                                                               <div class="row-actions">
                                                                      <button v-if="canUpdate"
                                                                             class="icon-button"
                                                                             title="Editar usuário"
                                                                             @click="openEditModal(user)">
                                                                             <Pencil :size="17" />
                                                                      </button>

                                                                      <button v-if="canUpdate"
                                                                             class="icon-button"
                                                                             :class="user.isActive ? 'danger-action' : 'success-action'"
                                                                             :title="user.isActive ? 'Desativar usuário' : 'Ativar usuário'"
                                                                             @click="toggleUserStatus(user)">
                                                                             <Power :size="17" />
                                                                      </button>
                                                               </div>
                                                        </td>
                                                 </tr>
                                          </tbody>
                                   </table>
                            </div>

                            <!-- VAZIO -->
                            <div v-else class="empty-state">
                                   <div class="empty-icon">
                                          <UserRound :size="30" />
                                   </div>

                                   <h3>Nenhum usuário encontrado</h3>

                                   <p>
                                          Não encontramos usuários com os filtros selecionados.
                                   </p>

                                   <button class="btn btn-secondary"
                                          @click="search = ''; statusFilter = 'ALL'; roleFilter = 'ALL'">
                                          Limpar filtros
                                   </button>
                            </div>
                     </section>

                     <!-- INFORMAÇÕES SOBRE PAPÉIS -->
                     <section class="roles-information">
                            <div class="roles-information-header">
                                   <div class="information-icon">
                                          <ShieldCheck :size="20" />
                                   </div>

                                   <div>
                                          <h3>Papéis de acesso</h3>
                                          <p>Os papéis determinam as responsabilidades dos usuários.</p>
                                   </div>
                            </div>

                            <div class="available-roles">
                                   <div v-for="role in roles"
                                          :key="role.id"
                                          class="available-role">
                                          <span class="role-badge"
                                                 :class="getRoleClass(role)">
                                                 {{ getRoleName(role) }}
                                          </span>

                                          <p>
                                                 {{ role.description || 'Sem descrição cadastrada.' }}
                                          </p>
                                   </div>
                            </div>
                     </section>
              </template>

              <!-- MODAL DE USUÁRIO -->
              <Teleport to="body">
                     <div v-if="showModal"
                          class="modal-overlay"
                          @click.self="closeModal">

                            <section class="user-modal">
                                   <header class="modal-header">
                                          <div>
                                                 <div class="modal-eyebrow">
                                                        <UserRound :size="14" />
                                                        GERENCIAMENTO DE ACESSO
                                                 </div>

                                                 <h2>
                                                        {{ editingUser ? 'Editar usuário' : 'Novo usuário' }}
                                                 </h2>

                                                 <p>
                                                        {{
                                                               editingUser
                                                                      ? 'Atualize os dados e os papéis deste usuário.'
                                                                      : 'Preencha os dados para cadastrar um funcionário.'
                                                        }}
                                                 </p>
                                          </div>

                                          <button class="close-button"
                                                 :disabled="saving"
                                                 @click="closeModal">
                                                 <X :size="20" />
                                          </button>
                                   </header>

                                   <!-- FORMULÁRIO FLEXÍVEL -->
                                   <form class="user-form"
                                          @submit.prevent="saveUser">

                                          <!-- ÁREA COM ROLAGEM -->
                                          <div class="modal-body">
                                                 <div class="form-section">
                                                        <div class="section-title">
                                                               <UserRound :size="17" />
                                                               <h3>Dados do usuário</h3>
                                                        </div>

                                                        <div class="form-grid">
                                                               <div class="form-field full">
                                                                      <label>Nome completo</label>
                                                                      <input v-model="form.name"
                                                                             type="text"
                                                                             placeholder="Ex.: João da Silva"
                                                                             maxlength="120"
                                                                             required />
                                                               </div>

                                                               <div class="form-field">
                                                                      <label>E-mail</label>
                                                                      <div class="input-icon">
                                                                             <Mail :size="16" />
                                                                             <input v-model="form.email"
                                                                                    type="email"
                                                                                    placeholder="usuario@email.com"
                                                                                    required />
                                                                      </div>
                                                               </div>

                                                               <div class="form-field">
                                                                      <label>Telefone</label>
                                                                      <div class="input-icon">
                                                                             <Phone :size="16" />
                                                                             <input v-model="form.phone"
                                                                                    type="tel"
                                                                                    placeholder="(85) 99999-9999" />
                                                                      </div>
                                                               </div>

                                                               <div class="form-field full">
                                                                      <label>
                                                                             Senha
                                                                             <span v-if="editingUser"
                                                                                    class="optional-label">
                                                                                    Opcional
                                                                             </span>
                                                                      </label>

                                                                      <div class="input-icon">
                                                                             <LockKeyhole :size="16" />
                                                                             <input v-model="form.password"
                                                                                    type="password"
                                                                                    :placeholder="editingUser
                                                                                           ? 'Deixe vazio para manter a senha atual'
                                                                                           : 'Mínimo de 12 caracteres'"
                                                                                    :required="!editingUser"
                                                                                    minlength="12"
                                                                                    autocomplete="new-password" />
                                                                      </div>

                                                                      <small class="field-hint">
                                                                             {{
                                                                                    editingUser
                                                                                           ? 'Preencha somente se desejar alterar a senha.'
                                                                                           : 'A senha deve possuir pelo menos 12 caracteres.'
                                                                             }}
                                                                      </small>
                                                               </div>
                                                        </div>
                                                 </div>

                                                 <!-- PAPÉIS -->
                                                 <div class="form-section">
                                                        <div class="section-title">
                                                               <ShieldCheck :size="17" />
                                                               <h3>Papéis e responsabilidades</h3>
                                                        </div>

                                                        <p class="section-description">
                                                               Selecione quais papéis serão atribuídos a este usuário.
                                                        </p>

                                                        <div v-if="canManageRoles"
                                                             class="role-selection">
                                                               <label v-for="role in roles"
                                                                      :key="role.id"
                                                                      class="role-option"
                                                                      :class="{
                                                                             selected: form.roleIds.includes(role.id)
                                                                      }">

                                                                      <input type="checkbox"
                                                                             :checked="form.roleIds.includes(role.id)"
                                                                             @change="toggleRole(role.id)" />

                                                                      <span class="custom-checkbox">
                                                                             <ShieldCheck :size="14" />
                                                                      </span>

                                                                      <span class="role-option-content">
                                                                             <strong>{{ getRoleName(role) }}</strong>
                                                                             <small>
                                                                                    {{ role.description || 'Sem descrição.' }}
                                                                             </small>
                                                                      </span>
                                                               </label>
                                                        </div>

                                                        <div v-else class="roles-readonly">
                                                               <span v-for="role in selectedRoles"
                                                                      :key="role.id"
                                                                      class="role-badge"
                                                                      :class="getRoleClass(role)">
                                                                      {{ getRoleName(role) }}
                                                               </span>

                                                               <p>
                                                                      Você não possui permissão para alterar os papéis.
                                                               </p>
                                                        </div>

                                                        <div class="role-warning">
                                                               <LockKeyhole :size="16" />
                                                               <span>
                                                                      Os acessos disponíveis dependem das permissões
                                                                      configuradas para cada papel no sistema.
                                                               </span>
                                                        </div>
                                                 </div>

                                                 <!-- STATUS -->
                                                 <div v-if="editingUser" class="form-section">
                                                        <div class="section-title">
                                                               <Power :size="17" />
                                                               <h3>Status da conta</h3>
                                                        </div>

                                                        <label class="status-toggle">
                                                               <span>
                                                                      <strong>Usuário ativo</strong>
                                                                      <small>
                                                                             Permite que o usuário acesse o sistema.
                                                                      </small>
                                                               </span>

                                                               <input v-model="form.isActive"
                                                                      type="checkbox" />

                                                               <span class="toggle-slider"></span>
                                                        </label>
                                                 </div>
                                          </div>

                                          <!-- RODAPÉ FIXO -->
                                          <footer class="modal-footer">
                                                 <button type="button"
                                                        class="btn btn-secondary"
                                                        :disabled="saving"
                                                        @click="closeModal">
                                                        Cancelar
                                                 </button>

                                                 <button type="submit"
                                                        class="btn btn-primary"
                                                        :disabled="saving">
                                                        <LoaderCircle v-if="saving"
                                                               class="spinning"
                                                               :size="17" />

                                                        <Plus v-else-if="!editingUser" :size="17" />
                                                        <Pencil v-else :size="17" />

                                                        {{ saving ? 'Salvando...' : 'Salvar usuário' }}
                                                 </button>
                                          </footer>
                                   </form>
                            </section>
                     </div>
              </Teleport>
       </main>
</template>

<style scoped>
.users-page {
       display: flex;
       flex-direction: column;
       gap: 25px;
       padding: 26px;
       color: var(--text-primary, #f1f5f9);
       min-width: 0;
}

/* HEADER */

.page-header {
       display: flex;
       align-items: flex-end;
       justify-content: space-between;
       gap: 20px;
}

.eyebrow,
.modal-eyebrow {
       display: flex;
       align-items: center;
       gap: 8px;
       color: #60a5fa;
       font-size: 11px;
       font-weight: 800;
       letter-spacing: 1.2px;
       margin-bottom: 10px;
}

.page-header h1 {
       font-size: 29px;
       font-weight: 800;
       letter-spacing: -0.8px;
       margin: 0;
}

.page-header p {
       color: var(--text-secondary, #94a3b8);
       font-size: 13px;
       margin: 7px 0 0;
}

.header-actions {
       display: flex;
       align-items: center;
       gap: 10px;
}

/* BOTÕES */

.btn {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 9px;
       padding: 11px 16px;
       border-radius: 10px;
       font-size: 12px;
       font-weight: 700;
       cursor: pointer;
       transition: 0.2s;
       border: 1px solid transparent;
}

.btn:disabled {
       opacity: 0.55;
       cursor: not-allowed;
}

.btn-primary {
       background: #2563eb;
       color: #fff;
}

.btn-primary:hover:not(:disabled) {
       background: #1d4ed8;
}

.btn-secondary {
       background: var(--surface-secondary, #1e293b);
       color: var(--text-primary, #e2e8f0);
       border-color: var(--border-color, #334155);
}

.btn-secondary:hover:not(:disabled) {
       background: #334155;
}

/* INDICADORES */

.stats-grid {
       display: grid;
       grid-template-columns: repeat(4, minmax(0, 1fr));
       gap: 15px;
}

.stat-card {
       display: flex;
       align-items: center;
       gap: 14px;
       background: var(--surface-primary, #111827);
       border: 1px solid var(--border-color, #263449);
       border-radius: 14px;
       padding: 18px;
}

.stat-icon {
       display: grid;
       place-items: center;
       width: 44px;
       height: 44px;
       border-radius: 12px;
       flex-shrink: 0;
}

.stat-icon.blue {
       color: #60a5fa;
       background: #1e3a5f;
}

.stat-icon.green {
       color: #4ade80;
       background: #143b2a;
}

.stat-icon.red {
       color: #f87171;
       background: #451f29;
}

.stat-icon.purple {
       color: #c084fc;
       background: #38214f;
}

.stat-card div:last-child {
       display: flex;
       flex-direction: column;
       gap: 5px;
}

.stat-card span {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.stat-card strong {
       font-size: 24px;
       font-weight: 800;
}

/* PAINEL */

.users-panel,
.roles-information {
       background: var(--surface-primary, #111827);
       border: 1px solid var(--border-color, #263449);
       border-radius: 15px;
       overflow: hidden;
}

.panel-header {
       display: flex;
       align-items: center;
       justify-content: space-between;
       padding: 20px 22px;
}

.panel-header h2 {
       margin: 0;
       font-size: 16px;
       font-weight: 800;
}

.panel-header p {
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
       margin: 5px 0 0;
}

.result-count {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       background: var(--surface-secondary, #1e293b);
       padding: 7px 10px;
       border-radius: 8px;
}

/* FILTROS */

.filters {
       display: flex;
       gap: 10px;
       padding: 0 22px 18px;
}

.search-box {
       flex: 1;
       display: flex;
       align-items: center;
       gap: 10px;
       padding: 0 13px;
       height: 42px;
       background: var(--surface-secondary, #1e293b);
       border: 1px solid var(--border-color, #334155);
       border-radius: 9px;
       color: #64748b;
}

.search-box input {
       width: 100%;
       border: none;
       outline: none;
       background: transparent;
       color: var(--text-primary, #f1f5f9);
       font-size: 12px;
}

.search-box input::placeholder {
       color: #64748b;
}

.filter-select {
       position: relative;
       min-width: 155px;
}

.filter-select select {
       width: 100%;
       height: 42px;
       appearance: none;
       padding: 0 34px 0 12px;
       border: 1px solid var(--border-color, #334155);
       border-radius: 9px;
       outline: none;
       background: var(--surface-secondary, #1e293b);
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
       cursor: pointer;
}

.filter-select > svg {
       position: absolute;
       right: 11px;
       top: 13px;
       pointer-events: none;
       color: #94a3b8;
}

/* TABELA */

.table-wrapper {
       overflow-x: auto;
}

table {
       width: 100%;
       border-collapse: collapse;
       text-align: left;
       white-space: nowrap;
}

thead {
       background: rgba(30, 41, 59, 0.55);
}

th {
       color: #94a3b8;
       font-size: 10px;
       font-weight: 800;
       text-transform: uppercase;
       letter-spacing: 0.6px;
       padding: 14px 17px;
}

td {
       padding: 15px 17px;
       border-top: 1px solid var(--border-color, #263449);
       font-size: 12px;
}

tbody tr {
       transition: background 0.2s;
}

tbody tr:hover {
       background: rgba(51, 65, 85, 0.2);
}

.user-info {
       display: flex;
       align-items: center;
       gap: 11px;
}

.user-avatar {
       display: grid;
       place-items: center;
       width: 37px;
       height: 37px;
       border-radius: 11px;
       background: #1e3a5f;
       color: #93c5fd;
       font-size: 11px;
       font-weight: 800;
}

.user-info > div:last-child {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.user-info strong {
       font-size: 12px;
       font-weight: 700;
}

.user-info small {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.contact-info span,
.date-cell {
       display: flex;
       align-items: center;
       gap: 7px;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.roles-list {
       display: flex;
       flex-wrap: wrap;
       gap: 5px;
       max-width: 200px;
}

.role-badge {
       display: inline-flex;
       align-items: center;
       padding: 5px 8px;
       border-radius: 6px;
       font-size: 9px;
       font-weight: 800;
}

.role-admin {
       background: #38214f;
       color: #d8b4fe;
}

.role-attendant {
       background: #1e3a5f;
       color: #93c5fd;
}

.role-delivery {
       background: #143b2a;
       color: #86efac;
}

.role-default {
       background: #334155;
       color: #cbd5e1;
}

.empty-role {
       color: #64748b;
       font-size: 10px;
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

.status-active {
       color: #4ade80;
       background: rgba(34, 197, 94, 0.12);
}

.status-inactive {
       color: #f87171;
       background: rgba(239, 68, 68, 0.12);
}

.status-dot {
       width: 6px;
       height: 6px;
       border-radius: 50%;
       background: currentColor;
}

.actions-column {
       text-align: center;
}

.row-actions {
       display: flex;
       justify-content: center;
       gap: 7px;
}

.icon-button {
       display: grid;
       place-items: center;
       width: 33px;
       height: 33px;
       border-radius: 8px;
       border: 1px solid var(--border-color, #334155);
       background: var(--surface-secondary, #1e293b);
       color: #94a3b8;
       cursor: pointer;
       transition: 0.2s;
}

.icon-button:hover {
       color: #60a5fa;
       border-color: #2563eb;
}

.icon-button.danger-action:hover {
       color: #f87171;
       border-color: #dc2626;
}

.icon-button.success-action:hover {
       color: #4ade80;
       border-color: #16a34a;
}

/* ESTADOS */

.loading-state,
.empty-state {
       min-height: 230px;
       display: flex;
       align-items: center;
       justify-content: center;
       flex-direction: column;
       gap: 12px;
       color: var(--text-secondary, #94a3b8);
       font-size: 12px;
}

.empty-icon {
       width: 58px;
       height: 58px;
       display: grid;
       place-items: center;
       border-radius: 16px;
       background: var(--surface-secondary, #1e293b);
       color: #64748b;
}

.empty-state h3 {
       margin: 0;
       color: var(--text-primary, #f1f5f9);
       font-size: 15px;
}

.empty-state p {
       margin: 0 0 7px;
       font-size: 12px;
}

/* PAPÉIS */

.roles-information {
       padding: 20px 22px;
}

.roles-information-header {
       display: flex;
       align-items: center;
       gap: 12px;
       margin-bottom: 19px;
}

.information-icon {
       display: grid;
       place-items: center;
       width: 40px;
       height: 40px;
       border-radius: 11px;
       color: #93c5fd;
       background: #1e3a5f;
}

.roles-information-header h3 {
       margin: 0;
       font-size: 14px;
}

.roles-information-header p {
       margin: 5px 0 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.available-roles {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       gap: 12px;
}

.available-role {
       padding: 13px;
       border: 1px solid var(--border-color, #263449);
       border-radius: 10px;
       background: var(--surface-secondary, #1e293b);
}

.available-role p {
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       line-height: 1.5;
       margin: 9px 0 0;
}

/* =====================================================
   MODAL — ESTRUTURA DE ROLAGEM CORRIGIDA
===================================================== */

.modal-overlay {
       position: fixed;
       inset: 0;
       z-index: 9999;

       display: flex;
       align-items: center;
       justify-content: center;

       width: 100%;
       height: 100%;
       padding: 20px;

       overflow: hidden;

       background: rgba(2, 6, 23, 0.78);
       backdrop-filter: blur(7px);
       -webkit-backdrop-filter: blur(7px);
}

.user-modal {
       display: flex;
       flex-direction: column;

       width: 100%;
       max-width: 650px;

       height: min(90vh, 850px);
       height: min(90dvh, 850px);

       min-height: 0;
       max-height: 90vh;
       max-height: 90dvh;

       overflow: hidden;

       border: 1px solid #334155;
       border-radius: 17px;

       background: #111827;
       box-shadow: 0 25px 80px rgba(0, 0, 0, 0.45);
}

/* CABEÇALHO FIXO */

.modal-header {
       display: flex;
       align-items: flex-start;
       justify-content: space-between;
       gap: 15px;

       flex: 0 0 auto;
       min-height: 0;

       padding: 23px;

       border-bottom: 1px solid #263449;
       background: #111827;
}

.modal-header h2 {
       margin: 0;
       font-size: 21px;
}

.modal-header p {
       margin: 7px 0 0;
       color: #94a3b8;
       font-size: 11px;
       line-height: 1.5;
}

.modal-eyebrow {
       font-size: 9px;
       margin-bottom: 9px;
}

.close-button {
       display: grid;
       place-items: center;

       width: 34px;
       height: 34px;

       flex: 0 0 auto;

       border: 1px solid #334155;
       border-radius: 9px;

       background: #1e293b;
       color: #94a3b8;

       cursor: pointer;
}

.close-button:hover {
       color: #fff;
       background: #334155;
}

.close-button:disabled {
       opacity: 0.5;
       cursor: not-allowed;
}

/* FORMULÁRIO — PARTE MAIS IMPORTANTE DA CORREÇÃO */

.user-form {
       display: flex;
       flex-direction: column;

       flex: 1 1 0;
       width: 100%;

       min-width: 0;
       min-height: 0;
       height: 0;

       overflow: hidden;
}

/* SOMENTE ESTA ÁREA POSSUI ROLAGEM */

.modal-body {
       display: block;

       flex: 1 1 0;
       width: 100%;

       min-width: 0;
       min-height: 0;
       height: 0;

       padding: 22px;

       overflow-x: hidden;
       overflow-y: auto;

       overscroll-behavior: contain;
       -webkit-overflow-scrolling: touch;

       scrollbar-width: thin;
       scrollbar-color: #475569 transparent;
}

.modal-body::-webkit-scrollbar {
       width: 7px;
}

.modal-body::-webkit-scrollbar-track {
       background: transparent;
}

.modal-body::-webkit-scrollbar-thumb {
       border-radius: 10px;
       background: #475569;
}

.modal-body::-webkit-scrollbar-thumb:hover {
       background: #64748b;
}

/* SEÇÕES DO FORMULÁRIO */

.form-section + .form-section {
       margin-top: 24px;
       padding-top: 22px;
       border-top: 1px solid #263449;
}

.section-title {
       display: flex;
       align-items: center;
       gap: 9px;
       color: #60a5fa;
       margin-bottom: 15px;
}

.section-title h3 {
       margin: 0;
       color: #f1f5f9;
       font-size: 13px;
}

.form-grid {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 14px;
}

.form-field {
       display: flex;
       flex-direction: column;
       gap: 8px;
       min-width: 0;
}

.form-field.full {
       grid-column: 1 / -1;
}

.form-field label {
       color: #cbd5e1;
       font-size: 11px;
       font-weight: 700;
}

.form-field > input,
.input-icon {
       height: 43px;
       border: 1px solid #334155;
       border-radius: 9px;
       background: #1e293b;
}

.form-field > input {
       width: 100%;
       padding: 0 12px;
       outline: none;
       color: #f1f5f9;
       font-size: 12px;
}

.form-field input:focus,
.input-icon:focus-within {
       border-color: #3b82f6;
}

.form-field input::placeholder {
       color: #64748b;
}

.input-icon {
       display: flex;
       align-items: center;
       gap: 9px;
       padding: 0 12px;
       color: #64748b;
}

.input-icon input {
       width: 100%;
       min-width: 0;
       height: 100%;
       border: none;
       outline: none;
       background: transparent;
       color: #f1f5f9;
       font-size: 12px;
}

.optional-label {
       color: #64748b;
       font-size: 10px;
       font-weight: 400;
       margin-left: 5px;
}

.field-hint {
       color: #64748b;
       font-size: 10px;
}

.section-description {
       color: #94a3b8;
       font-size: 11px;
       margin: -7px 0 14px;
}

/* SELEÇÃO DE PAPÉIS */

.role-selection {
       display: grid;
       gap: 9px;
}

.role-option {
       display: flex;
       align-items: center;
       gap: 12px;
       padding: 12px;

       border: 1px solid #334155;
       border-radius: 10px;

       background: #1e293b;
       cursor: pointer;
       transition: 0.2s;
}

.role-option:hover {
       border-color: #475569;
}

.role-option.selected {
       border-color: #2563eb;
       background: rgba(37, 99, 235, 0.1);
}

.role-option input {
       display: none;
}

.custom-checkbox {
       display: grid;
       place-items: center;

       width: 21px;
       height: 21px;
       flex-shrink: 0;

       border: 1px solid #475569;
       border-radius: 6px;
       color: transparent;
}

.role-option.selected .custom-checkbox {
       border-color: #3b82f6;
       background: #2563eb;
       color: #fff;
}

.role-option-content {
       display: flex;
       flex-direction: column;
       gap: 4px;
}

.role-option-content strong {
       color: #f1f5f9;
       font-size: 11px;
}

.role-option-content small {
       color: #94a3b8;
       font-size: 10px;
}

.role-warning {
       display: flex;
       align-items: flex-start;
       gap: 9px;

       margin-top: 13px;
       padding: 11px;

       border-radius: 9px;
       background: rgba(59, 130, 246, 0.08);

       color: #93c5fd;
       font-size: 10px;
       line-height: 1.5;
}

.role-warning svg {
       flex-shrink: 0;
}

.roles-readonly {
       display: flex;
       flex-wrap: wrap;
       gap: 7px;
}

.roles-readonly p {
       width: 100%;
       color: #94a3b8;
       font-size: 10px;
}

/* STATUS */

.status-toggle {
       position: relative;

       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;

       padding: 13px;

       border: 1px solid #334155;
       border-radius: 10px;

       background: #1e293b;
       cursor: pointer;
}

.status-toggle > span:first-child {
       display: flex;
       flex-direction: column;
       gap: 5px;
}

.status-toggle strong {
       font-size: 11px;
       color: #f1f5f9;
}

.status-toggle small {
       font-size: 10px;
       color: #94a3b8;
}

.status-toggle input {
       position: absolute;
       opacity: 0;
       pointer-events: none;
}

.toggle-slider {
       width: 38px;
       height: 21px;
       flex-shrink: 0;
       border-radius: 20px;
       background: #475569;
       transition: 0.2s;
}

.toggle-slider::after {
       content: '';
       display: block;
       width: 15px;
       height: 15px;
       margin: 3px;
       border-radius: 50%;
       background: white;
       transition: 0.2s;
}

.status-toggle input:checked + .toggle-slider {
       background: #2563eb;
}

.status-toggle input:checked + .toggle-slider::after {
       transform: translateX(17px);
}

/* RODAPÉ FIXO */

.modal-footer {
       display: flex;
       align-items: center;
       justify-content: flex-end;
       gap: 10px;

       flex: 0 0 auto;
       min-height: 0;

       padding: 17px 22px;

       border-top: 1px solid #263449;
       background: #0f172a;
}

/* ACESSO */

.access-denied {
       min-height: 60vh;
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       text-align: center;
       gap: 12px;
}

.denied-icon {
       display: grid;
       place-items: center;
       width: 65px;
       height: 65px;
       border-radius: 18px;
       background: rgba(239, 68, 68, 0.12);
       color: #f87171;
}

.access-denied h2 {
       font-size: 20px;
       margin: 0;
}

.access-denied p {
       max-width: 350px;
       color: #94a3b8;
       font-size: 12px;
       line-height: 1.6;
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

/* RESPONSIVIDADE */

@media (max-width: 1050px) {
       .stats-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }

       .available-roles {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }
}

@media (max-width: 700px) {
       .users-page {
              padding: 17px;
              gap: 18px;
       }

       .page-header {
              align-items: flex-start;
              flex-direction: column;
       }

       .page-header h1 {
              font-size: 25px;
       }

       .header-actions {
              width: 100%;
       }

       .header-actions button {
              flex: 1;
       }

       .stats-grid {
              gap: 9px;
       }

       .stat-card {
              padding: 13px;
              gap: 9px;
       }

       .stat-icon {
              width: 36px;
              height: 36px;
       }

       .stat-card strong {
              font-size: 20px;
       }

       .stat-card span {
              font-size: 10px;
       }

       .panel-header {
              padding: 16px;
       }

       .filters {
              flex-direction: column;
              padding: 0 16px 16px;
       }

       .filter-select {
              width: 100%;
       }

       .available-roles {
              grid-template-columns: 1fr;
       }

       .roles-information {
              padding: 17px;
       }

       /* MODAL MOBILE */

       .modal-overlay {
              padding: 10px;
              align-items: center;
       }

       .user-modal {
              width: 100%;
              height: 94dvh;
              max-height: 94dvh;
              min-height: 0;
              border-radius: 17px;
       }

       .modal-header {
              padding: 18px;
       }

       .modal-header h2 {
              font-size: 19px;
       }

       .modal-body {
              padding: 18px;
              min-height: 0;
              height: 0;
       }

       .form-grid {
              grid-template-columns: 1fr;
       }

       .form-field.full {
              grid-column: auto;
       }

       .modal-footer {
              padding: 14px 18px;
       }

       .modal-footer button {
              flex: 1;
       }
}

@media (max-width: 380px) {
       .stats-grid {
              grid-template-columns: 1fr;
       }

       .result-count {
              display: none;
       }

       .modal-header {
              padding: 15px;
       }

       .modal-header h2 {
              font-size: 17px;
       }

       .modal-header p {
              font-size: 10px;
       }

       .modal-body {
              padding: 15px;
       }

       .modal-footer {
              padding: 12px;
              gap: 8px;
       }

       .modal-footer .btn {
              padding: 10px;
              font-size: 11px;
       }
}
</style>
