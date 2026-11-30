<script setup>
import { ref, computed, onMounted } from 'vue'
import {
       Search, Plus, Users, Phone, Mail, MapPin, Pencil, Eye,
       X, Save, LoaderCircle, UserRound, Trash2, Star,
       CheckCircle2, CircleUserRound, MapPinned, RefreshCw
} from 'lucide-vue-next'
import Swal from 'sweetalert2'
import api from '../services/api'

const customers = ref([])
const loading = ref(true)
const search = ref('')
const statusFilter = ref('all')

const showCustomerModal = ref(false)
const showDetailsModal = ref(false)
const saving = ref(false)
const loadingDetails = ref(false)

const editingId = ref(null)
const selectedCustomer = ref(null)
const customerAddresses = ref([])
const activeTab = ref('info')

const customerForm = ref({
       name: '',
       phone: '',
       email: '',
       notes: '',
       isActive: true
})

const addressForm = ref({
       label: '',
       street: '',
       number: '',
       complement: '',
       neighborhood: '',
       city: '',
       state: '',
       zipCode: '',
       reference: '',
       isDefault: false
})

const showAddressForm = ref(false)
const editingAddressId = ref(null)
const savingAddress = ref(false)

const filteredCustomers = computed(() => {
       return customers.value.filter(customer => {
              if (statusFilter.value === 'active' && !customer.isActive) return false
              if (statusFilter.value === 'inactive' && customer.isActive) return false
              return true
       })
})

const activeCount = computed(() =>
       customers.value.filter(customer => customer.isActive).length
)

const inactiveCount = computed(() =>
       customers.value.filter(customer => !customer.isActive).length
)

const formatPhone = phone => {
       if (!phone) return '—'
       const digits = String(phone).replace(/\D/g, '')
       if (digits.length === 11) {
              return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
       }
       if (digits.length === 10) {
              return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
       }
       return phone
}

const getInitials = name => {
       return (name || '?')
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map(part => part[0])
              .join('')
              .toUpperCase()
}

const loadCustomers = async () => {
       loading.value = true

       try {
              const response = await api.get('/customers', {
                     params: search.value.trim() ? { search: search.value.trim() } : {}
              })

              customers.value = response.data.data || []
       } catch (error) {
              console.error('Erro ao carregar clientes:', error)
              Swal.fire('Erro', error.response?.data?.message || 'Não foi possível carregar os clientes.', 'error')
       } finally {
              loading.value = false
       }
}

let searchTimeout
const handleSearch = () => {
       clearTimeout(searchTimeout)
       searchTimeout = setTimeout(loadCustomers, 350)
}

const resetCustomerForm = () => {
       customerForm.value = {
              name: '',
              phone: '',
              email: '',
              notes: '',
              isActive: true
       }
       editingId.value = null
}

const openCreateModal = () => {
       resetCustomerForm()
       showCustomerModal.value = true
}

const openEditModal = customer => {
       editingId.value = customer.id
       customerForm.value = {
              name: customer.name || '',
              phone: customer.phone || '',
              email: customer.email || '',
              notes: customer.notes || '',
              isActive: customer.isActive
       }
       showCustomerModal.value = true
}

const saveCustomer = async () => {
       if (!customerForm.value.name.trim() || !customerForm.value.phone.trim()) {
              Swal.fire('Atenção', 'Nome e telefone são obrigatórios.', 'warning')
              return
       }

       saving.value = true

       try {
              const payload = {
                     name: customerForm.value.name.trim(),
                     phone: customerForm.value.phone.trim(),
                     email: customerForm.value.email.trim() || null,
                     notes: customerForm.value.notes.trim() || null,
                     isActive: customerForm.value.isActive
              }

              if (editingId.value) {
                     await api.patch(`/customers/${editingId.value}`, payload)
              } else {
                     await api.post('/customers', payload)
              }

              showCustomerModal.value = false
              await loadCustomers()

              Swal.fire({
                     icon: 'success',
                     title: editingId.value ? 'Cliente atualizado!' : 'Cliente cadastrado!',
                     text: 'Os dados foram salvos com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })

              resetCustomerForm()
       } catch (error) {
              console.error('Erro ao salvar cliente:', error)
              Swal.fire('Erro', error.response?.data?.message || 'Não foi possível salvar o cliente.', 'error')
       } finally {
              saving.value = false
       }
}

const openDetails = async customer => {
       selectedCustomer.value = customer
       activeTab.value = 'info'
       showDetailsModal.value = true
       loadingDetails.value = true
       customerAddresses.value = []

       try {
              const [customerResponse, addressesResponse] = await Promise.all([
                     api.get(`/customers/${customer.id}`),
                     api.get(`/customers/${customer.id}/addresses`)
              ])

              selectedCustomer.value = customerResponse.data.data
              customerAddresses.value = addressesResponse.data.data || []
       } catch (error) {
              console.error('Erro ao carregar detalhes:', error)
              Swal.fire('Erro', error.response?.data?.message || 'Não foi possível carregar os detalhes do cliente.', 'error')
       } finally {
              loadingDetails.value = false
       }
}

const resetAddressForm = () => {
       addressForm.value = {
              label: '',
              street: '',
              number: '',
              complement: '',
              neighborhood: '',
              city: '',
              state: '',
              zipCode: '',
              reference: '',
              isDefault: customerAddresses.value.length === 0
       }
       editingAddressId.value = null
}

const openNewAddress = () => {
       resetAddressForm()
       showAddressForm.value = true
}

const openEditAddress = address => {
       editingAddressId.value = address.id
       addressForm.value = {
              label: address.label || '',
              street: address.street || '',
              number: address.number || '',
              complement: address.complement || '',
              neighborhood: address.neighborhood || '',
              city: address.city || '',
              state: address.state || '',
              zipCode: address.zipCode || '',
              reference: address.reference || '',
              isDefault: address.isDefault || false
       }
       showAddressForm.value = true
}

const saveAddress = async () => {
       const form = addressForm.value

       if (!form.street.trim() || !form.neighborhood.trim() || !form.city.trim()) {
              Swal.fire('Atenção', 'Preencha rua, bairro e cidade.', 'warning')
              return
       }

       savingAddress.value = true

       try {
              const payload = {
                     label: form.label.trim() || null,
                     street: form.street.trim(),
                     number: form.number.trim() || null,
                     complement: form.complement.trim() || null,
                     neighborhood: form.neighborhood.trim(),
                     city: form.city.trim(),
                     state: form.state.trim() || null,
                     zipCode: form.zipCode.trim() || null,
                     reference: form.reference.trim() || null,
                     isDefault: form.isDefault
              }

              if (editingAddressId.value) {
                     await api.patch(
                            `/customers/${selectedCustomer.value.id}/addresses/${editingAddressId.value}`,
                            payload
                     )
              } else {
                     await api.post(
                            `/customers/${selectedCustomer.value.id}/addresses`,
                            payload
                     )
              }

              const response = await api.get(`/customers/${selectedCustomer.value.id}/addresses`)
              customerAddresses.value = response.data.data || []
              showAddressForm.value = false
              resetAddressForm()

              Swal.fire({
                     icon: 'success',
                     title: 'Endereço salvo!',
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              console.error('Erro ao salvar endereço:', error)
              Swal.fire('Erro', error.response?.data?.message || 'Não foi possível salvar o endereço.', 'error')
       } finally {
              savingAddress.value = false
       }
}

const setDefaultAddress = async address => {
       try {
              await api.patch(
                     `/customers/${selectedCustomer.value.id}/addresses/${address.id}/default`
              )

              const response = await api.get(`/customers/${selectedCustomer.value.id}/addresses`)
              customerAddresses.value = response.data.data || []

              Swal.fire({
                     icon: 'success',
                     title: 'Endereço principal atualizado!',
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              Swal.fire('Erro', error.response?.data?.message || 'Não foi possível definir o endereço principal.', 'error')
       }
}

const deleteAddress = async address => {
       const result = await Swal.fire({
              title: 'Excluir endereço?',
              text: 'Essa ação não poderá ser desfeita.',
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: 'Excluir',
              cancelButtonText: 'Cancelar',
              confirmButtonColor: '#ef4444'
       })

       if (!result.isConfirmed) return

       try {
              await api.delete(
                     `/customers/${selectedCustomer.value.id}/addresses/${address.id}`
              )

              const response = await api.get(`/customers/${selectedCustomer.value.id}/addresses`)
              customerAddresses.value = response.data.data || []

              Swal.fire({
                     icon: 'success',
                     title: 'Endereço excluído!',
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              Swal.fire('Erro', error.response?.data?.message || 'Não foi possível excluir o endereço.', 'error')
       }
}

const toggleCustomerStatus = async customer => {
       const nextStatus = !customer.isActive

       const result = await Swal.fire({
              title: `${nextStatus ? 'Ativar' : 'Desativar'} cliente?`,
              text: `${customer.name} ficará ${nextStatus ? 'ativo' : 'inativo'} no sistema.`,
              icon: 'question',
              showCancelButton: true,
              confirmButtonText: 'Confirmar',
              cancelButtonText: 'Cancelar'
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/customers/${customer.id}`, {
                     isActive: nextStatus
              })
              await loadCustomers()

              Swal.fire({
                     icon: 'success',
                     title: `Cliente ${nextStatus ? 'ativado' : 'desativado'}!`,
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              Swal.fire('Erro', error.response?.data?.message || 'Não foi possível atualizar o cliente.', 'error')
       }
}

const closeDetails = () => {
       showDetailsModal.value = false
       selectedCustomer.value = null
       showAddressForm.value = false
}

onMounted(loadCustomers)
</script>

<template>
       <div class="customers-page">
              <header class="page-heading">
                     <div>
                            <div class="eyebrow">RELACIONAMENTO</div>
                            <h1>Clientes</h1>
                            <p>Gerencie seus clientes e os endereços cadastrados.</p>
                     </div>

                     <button class="primary-button" @click="openCreateModal">
                            <Plus :size="18" />
                            Novo cliente
                     </button>
              </header>

              <section class="customer-stats">
                     <article class="stat-card">
                            <div class="stat-icon blue">
                                   <Users :size="20" />
                            </div>
                            <div>
                                   <span>Total de clientes</span>
                                   <strong>{{ customers.length }}</strong>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon green">
                                   <CheckCircle2 :size="20" />
                            </div>
                            <div>
                                   <span>Clientes ativos</span>
                                   <strong>{{ activeCount }}</strong>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon gray">
                                   <CircleUserRound :size="20" />
                            </div>
                            <div>
                                   <span>Clientes inativos</span>
                                   <strong>{{ inactiveCount }}</strong>
                            </div>
                     </article>
              </section>

              <section class="customers-panel">
                     <div class="panel-toolbar">
                            <div class="search-box">
                                   <Search :size="18" />
                                   <input v-model="search" type="text"
                                          placeholder="Buscar por nome, telefone ou e-mail..." @input="handleSearch" />
                                   <button v-if="search" class="clear-search" @click="search = ''; loadCustomers()">
                                          <X :size="15" />
                                   </button>
                            </div>

                            <div class="toolbar-actions">
                                   <select v-model="statusFilter">
                                          <option value="all">Todos os clientes</option>
                                          <option value="active">Ativos</option>
                                          <option value="inactive">Inativos</option>
                                   </select>

                                   <button class="icon-button" title="Atualizar" @click="loadCustomers">
                                          <RefreshCw :size="17" />
                                   </button>
                            </div>
                     </div>

                     <div v-if="loading" class="loading-state">
                            <LoaderCircle class="spin" :size="28" />
                            <span>Carregando clientes...</span>
                     </div>

                     <div v-else-if="filteredCustomers.length" class="customers-table-wrap">
                            <table class="customers-table">
                                   <thead>
                                          <tr>
                                                 <th>Cliente</th>
                                                 <th>Telefone</th>
                                                 <th>E-mail</th>
                                                 <th>Endereços</th>
                                                 <th>Status</th>
                                                 <th class="actions-column">Ações</th>
                                          </tr>
                                   </thead>

                                   <tbody>
                                          <tr v-for="customer in filteredCustomers" :key="customer.id">
                                                 <td>
                                                        <div class="customer-identity">
                                                               <div class="customer-avatar">{{
                                                                      getInitials(customer.name) }}</div>
                                                               <div>
                                                                      <strong>{{ customer.name }}</strong>
                                                                      <small>{{ customer.id.slice(0, 8) }}</small>
                                                               </div>
                                                        </div>
                                                 </td>
                                                 <td>
                                                        <span class="table-contact">
                                                               <Phone :size="14" /> {{ formatPhone(customer.phone) }}
                                                        </span>
                                                 </td>
                                                 <td>{{ customer.email || '—' }}</td>
                                                 <td>
                                                        <span class="address-count">
                                                               <MapPin :size="14" />
                                                               {{ customer.addresses?.length ?? 0 }}
                                                        </span>
                                                 </td>
                                                 <td>
                                                        <span class="status-pill"
                                                               :class="customer.isActive ? 'active' : 'inactive'">
                                                               <span></span>
                                                               {{ customer.isActive ? 'Ativo' : 'Inativo' }}
                                                        </span>
                                                 </td>
                                                 <td>
                                                        <div class="row-actions">
                                                               <button title="Ver detalhes"
                                                                      @click="openDetails(customer)">
                                                                      <Eye :size="17" />
                                                               </button>
                                                               <button title="Editar cliente"
                                                                      @click="openEditModal(customer)">
                                                                      <Pencil :size="17" />
                                                               </button>
                                                               <button :title="customer.isActive ? 'Desativar cliente' : 'Ativar cliente'"
                                                                      @click="toggleCustomerStatus(customer)">
                                                                      <X v-if="customer.isActive" :size="17" />
                                                                      <CheckCircle2 v-else :size="17" />
                                                               </button>
                                                        </div>
                                                 </td>
                                          </tr>
                                   </tbody>
                            </table>
                     </div>

                     <div v-else class="empty-state">
                            <div class="empty-icon">
                                   <Users :size="28" />
                            </div>
                            <h3>Nenhum cliente encontrado</h3>
                            <p>{{ search ? 'Tente buscar por outro termo.' : 'Cadastre seu primeiro cliente para começar.' }}</p>
                            <button v-if="!search" class="primary-button" @click="openCreateModal">
                                   <Plus :size="17" /> Cadastrar cliente
                            </button>
                     </div>

                     <footer v-if="!loading && filteredCustomers.length" class="table-footer">
                            Exibindo {{ filteredCustomers.length }} cliente(s)
                     </footer>
              </section>

              <!-- Modal de cadastro e edição -->
              <div v-if="showCustomerModal" class="modal-overlay" @click.self="showCustomerModal = false">
                     <section class="modal-card customer-modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="eyebrow">{{ editingId ? 'EDIÇÃO' : 'NOVO CADASTRO' }}</span>
                                          <h2>{{ editingId ? 'Editar cliente' : 'Cadastrar cliente' }}</h2>
                                   </div>
                                   <button class="modal-close" @click="showCustomerModal = false">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <form class="modal-body" @submit.prevent="saveCustomer">
                                   <div class="form-grid">
                                          <label class="form-field full">
                                                 <span>Nome completo *</span>
                                                 <input v-model="customerForm.name" required maxlength="150"
                                                        placeholder="Nome do cliente" />
                                          </label>

                                          <label class="form-field">
                                                 <span>Telefone *</span>
                                                 <input v-model="customerForm.phone" required maxlength="20"
                                                        placeholder="(85) 99999-9999" />
                                          </label>

                                          <label class="form-field">
                                                 <span>E-mail</span>
                                                 <input v-model="customerForm.email" type="email" maxlength="150"
                                                        placeholder="cliente@email.com" />
                                          </label>

                                          <label class="form-field full">
                                                 <span>Observações</span>
                                                 <textarea v-model="customerForm.notes" rows="3" maxlength="1000"
                                                        placeholder="Informações importantes sobre o cliente..."></textarea>
                                          </label>

                                          <label class="switch-field full">
                                                 <span>
                                                        <strong>Cliente ativo</strong>
                                                        <small>Clientes inativos não devem ser usados em novos
                                                               pedidos.</small>
                                                 </span>
                                                 <input v-model="customerForm.isActive" type="checkbox" />
                                                 <i></i>
                                          </label>
                                   </div>

                                   <footer class="modal-footer">
                                          <button type="button" class="secondary-button"
                                                 @click="showCustomerModal = false">Cancelar</button>
                                          <button type="submit" class="primary-button" :disabled="saving">
                                                 <LoaderCircle v-if="saving" class="spin" :size="17" />
                                                 <Save v-else :size="17" />
                                                 {{ saving ? 'Salvando...' : 'Salvar cliente' }}
                                          </button>
                                   </footer>
                            </form>
                     </section>
              </div>

              <!-- Modal de detalhes -->
              <div v-if="showDetailsModal" class="modal-overlay details-overlay" @click.self="closeDetails">
                     <section class="modal-card details-modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="eyebrow">FICHA DO CLIENTE</span>
                                          <h2>Detalhes do cliente</h2>
                                   </div>
                                   <button class="modal-close" @click="closeDetails">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <div v-if="loadingDetails" class="loading-state">
                                   <LoaderCircle class="spin" :size="28" />
                                   <span>Carregando informações...</span>
                            </div>

                            <template v-else-if="selectedCustomer">
                                   <div class="details-profile">
                                          <div class="profile-avatar">{{ getInitials(selectedCustomer.name) }}</div>
                                          <div class="profile-main">
                                                 <h3>{{ selectedCustomer.name }}</h3>
                                                 <span class="status-pill"
                                                        :class="selectedCustomer.isActive ? 'active' : 'inactive'">
                                                        <span></span>{{ selectedCustomer.isActive ? 'Ativo' : 'Inativo'
                                                        }}
                                                 </span>
                                          </div>
                                          <button class="secondary-button compact"
                                                 @click="openEditModal(selectedCustomer); closeDetails()">
                                                 <Pencil :size="15" /> Editar
                                          </button>
                                   </div>

                                   <nav class="details-tabs">
                                          <button :class="{ selected: activeTab === 'info' }"
                                                 @click="activeTab = 'info'">
                                                 <UserRound :size="16" /> Informações
                                          </button>
                                          <button :class="{ selected: activeTab === 'addresses' }"
                                                 @click="activeTab = 'addresses'">
                                                 <MapPinned :size="16" /> Endereços
                                                 <span>{{ customerAddresses.length }}</span>
                                          </button>
                                   </nav>

                                   <div v-if="activeTab === 'info'" class="details-content">
                                          <div class="detail-item">
                                                 <span>
                                                        <Phone :size="15" /> Telefone
                                                 </span>
                                                 <strong>{{ formatPhone(selectedCustomer.phone) }}</strong>
                                          </div>
                                          <div class="detail-item">
                                                 <span>
                                                        <Mail :size="15" /> E-mail
                                                 </span>
                                                 <strong>{{ selectedCustomer.email || 'Não informado' }}</strong>
                                          </div>
                                          <div class="detail-item full">
                                                 <span>Observações</span>
                                                 <p>{{ selectedCustomer.notes || 'Nenhuma observação cadastrada.' }}</p>
                                          </div>
                                          <div class="detail-item">
                                                 <span>Cadastro</span>
                                                 <strong>{{ selectedCustomer.createdAt ? new
                                                        Date(selectedCustomer.createdAt).toLocaleDateString('pt-BR') :
                                                        '—' }}</strong>
                                          </div>
                                   </div>

                                   <div v-else class="addresses-content">
                                          <div class="addresses-heading">
                                                 <div>
                                                        <h3>Endereços cadastrados</h3>
                                                        <p>Gerencie os locais de entrega deste cliente.</p>
                                                 </div>
                                                 <button class="primary-button small" @click="openNewAddress">
                                                        <Plus :size="16" /> Novo endereço
                                                 </button>
                                          </div>

                                          <div v-if="customerAddresses.length" class="address-list">
                                                 <article v-for="address in customerAddresses" :key="address.id"
                                                        class="address-card">
                                                        <div class="address-card-top">
                                                               <div class="address-label">
                                                                      <MapPin :size="17" />
                                                                      <strong>{{ address.label || 'Endereço' }}</strong>
                                                                      <span v-if="address.isDefault"
                                                                             class="default-badge">
                                                                             <Star :size="12" /> Principal
                                                                      </span>
                                                               </div>
                                                               <div class="row-actions">
                                                                      <button v-if="!address.isDefault"
                                                                             title="Definir como principal"
                                                                             @click="setDefaultAddress(address)">
                                                                             <Star :size="16" />
                                                                      </button>
                                                                      <button title="Editar endereço"
                                                                             @click="openEditAddress(address)">
                                                                             <Pencil :size="16" />
                                                                      </button>
                                                                      <button title="Excluir endereço"
                                                                             @click="deleteAddress(address)">
                                                                             <Trash2 :size="16" />
                                                                      </button>
                                                               </div>
                                                        </div>
                                                        <p>{{ address.street }}, {{ address.number || 'S/N' }}<span
                                                                      v-if="address.complement"> - {{ address.complement
                                                                      }}</span></p>
                                                        <small>{{ address.neighborhood }} · {{ address.city }}{{
                                                               address.state ? `/${address.state}` : '' }}</small>
                                                        <small v-if="address.zipCode">CEP: {{ address.zipCode }}</small>
                                                        <small v-if="address.reference">Referência: {{ address.reference
                                                               }}</small>
                                                 </article>
                                          </div>

                                          <div v-else class="empty-addresses">
                                                 <MapPin :size="25" />
                                                 <strong>Nenhum endereço cadastrado</strong>
                                                 <span>Adicione um endereço para facilitar as entregas.</span>
                                          </div>

                                          <form v-if="showAddressForm" class="address-form"
                                                 @submit.prevent="saveAddress">
                                                 <div class="address-form-heading">
                                                        <h4>{{ editingAddressId ? 'Editar endereço' : 'Novo endereço' }}
                                                        </h4>
                                                        <button type="button" class="modal-close"
                                                               @click="showAddressForm = false">
                                                               <X :size="17" />
                                                        </button>
                                                 </div>

                                                 <div class="form-grid">
                                                        <label class="form-field">
                                                               <span>Identificação</span>
                                                               <input v-model="addressForm.label"
                                                                      placeholder="Casa, trabalho..." />
                                                        </label>
                                                        <label class="form-field">
                                                               <span>CEP</span>
                                                               <input v-model="addressForm.zipCode"
                                                                      placeholder="00000-000" />
                                                        </label>
                                                        <label class="form-field full">
                                                               <span>Rua / Avenida *</span>
                                                               <input v-model="addressForm.street" required />
                                                        </label>
                                                        <label class="form-field">
                                                               <span>Número</span>
                                                               <input v-model="addressForm.number" />
                                                        </label>
                                                        <label class="form-field">
                                                               <span>Complemento</span>
                                                               <input v-model="addressForm.complement" />
                                                        </label>
                                                        <label class="form-field">
                                                               <span>Bairro *</span>
                                                               <input v-model="addressForm.neighborhood" required />
                                                        </label>
                                                        <label class="form-field">
                                                               <span>Cidade *</span>
                                                               <input v-model="addressForm.city" required />
                                                        </label>
                                                        <label class="form-field">
                                                               <span>Estado</span>
                                                               <input v-model="addressForm.state" maxlength="2"
                                                                      placeholder="CE" />
                                                        </label>
                                                        <label class="form-field full">
                                                               <span>Ponto de referência</span>
                                                               <input v-model="addressForm.reference"
                                                                      placeholder="Próximo a..." />
                                                        </label>
                                                        <label class="switch-field full">
                                                               <span><strong>Endereço principal</strong><small>Usar como
                                                                             endereço padrão do cliente.</small></span>
                                                               <input v-model="addressForm.isDefault" type="checkbox" />
                                                               <i></i>
                                                        </label>
                                                 </div>

                                                 <div class="address-form-actions">
                                                        <button type="button" class="secondary-button"
                                                               @click="showAddressForm = false">Cancelar</button>
                                                        <button type="submit" class="primary-button"
                                                               :disabled="savingAddress">
                                                               <LoaderCircle v-if="savingAddress" class="spin"
                                                                      :size="16" />
                                                               <Save v-else :size="16" />
                                                               Salvar endereço
                                                        </button>
                                                 </div>
                                          </form>
                                   </div>
                            </template>
                     </section>
              </div>
       </div>
</template>

<style scoped>
.customers-page {
       display: flex;
       flex-direction: column;
       gap: 25px;
       color: var(--text-primary, #f1f5f9)
}

.page-heading {
       display: flex;
       justify-content: space-between;
       align-items: center;
       gap: 20px
}

.eyebrow {
       font-size: 10px;
       font-weight: 800;
       letter-spacing: 1.5px;
       color: #60a5fa
}

.page-heading h1 {
       font-size: 27px;
       margin: 7px 0 5px;
       font-weight: 750
}

.page-heading p {
       margin: 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 13px
}

.primary-button,
.secondary-button {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 8px;
       border: 0;
       border-radius: 10px;
       padding: 11px 16px;
       font-size: 12px;
       font-weight: 700;
       cursor: pointer;
       transition: .2s
}

.primary-button {
       background: linear-gradient(135deg, #3b82f6, #2563eb);
       color: white;
       box-shadow: 0 5px 18px #2563eb30
}

.primary-button:hover {
       filter: brightness(1.12);
       transform: translateY(-1px)
}

.primary-button:disabled {
       opacity: .6;
       cursor: not-allowed;
       transform: none
}

.secondary-button {
       background: #ffffff0a;
       border: 1px solid #ffffff14;
       color: #cbd5e1
}

.secondary-button:hover {
       background: #ffffff14
}

.customer-stats {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       gap: 15px
}

.stat-card {
       display: flex;
       align-items: center;
       gap: 14px;
       padding: 19px;
       border: 1px solid #ffffff12;
       border-radius: 14px;
       background: linear-gradient(135deg, #ffffff09, #ffffff03);
       backdrop-filter: blur(14px)
}

.stat-icon {
       width: 43px;
       height: 43px;
       border-radius: 12px;
       display: grid;
       place-items: center
}

.stat-icon.blue {
       background: #3b82f620;
       color: #60a5fa
}

.stat-icon.green {
       background: #22c55e20;
       color: #4ade80
}

.stat-icon.gray {
       background: #94a3b820;
       color: #cbd5e1
}

.stat-card span {
       display: block;
       font-size: 11px;
       color: #94a3b8;
       margin-bottom: 5px
}

.stat-card strong {
       font-size: 23px;
       font-weight: 750
}

.customers-panel {
       border: 1px solid #ffffff12;
       border-radius: 15px;
       background: #ffffff05;
       overflow: hidden
}

.panel-toolbar {
       padding: 17px;
       display: flex;
       justify-content: space-between;
       gap: 12px;
       border-bottom: 1px solid #ffffff10
}

.search-box {
       height: 41px;
       display: flex;
       align-items: center;
       gap: 10px;
       padding: 0 12px;
       border: 1px solid #ffffff16;
       border-radius: 9px;
       background: #00000018;
       color: #94a3b8;
       flex: 1;
       max-width: 470px
}

.search-box input {
       background: none;
       border: 0;
       outline: 0;
       color: #e2e8f0;
       width: 100%;
       font-size: 12px
}

.search-box input::placeholder {
       color: #64748b
}

.clear-search,
.icon-button {
       display: grid;
       place-items: center;
       background: none;
       border: 0;
       color: #94a3b8;
       cursor: pointer
}

.toolbar-actions {
       display: flex;
       gap: 9px
}

.toolbar-actions select {
       background: #111827;
       border: 1px solid #ffffff18;
       border-radius: 9px;
       padding: 0 12px;
       color: #cbd5e1;
       font-size: 12px;
       outline: none
}

.icon-button {
       width: 40px;
       border: 1px solid #ffffff16;
       border-radius: 9px
}

.icon-button:hover,
.row-actions button:hover {
       background: #ffffff12;
       color: #60a5fa
}

.customers-table-wrap {
       overflow-x: auto
}

.customers-table {
       width: 100%;
       border-collapse: collapse;
       white-space: nowrap
}

.customers-table th {
       text-align: left;
       padding: 13px 17px;
       color: #64748b;
       font-size: 10px;
       text-transform: uppercase;
       letter-spacing: .8px;
       font-weight: 700;
       border-bottom: 1px solid #ffffff10
}

.customers-table td {
       padding: 14px 17px;
       border-bottom: 1px solid #ffffff09;
       font-size: 12px;
       color: #cbd5e1
}

.customers-table tbody tr:hover {
       background: #ffffff05
}

.customer-identity {
       display: flex;
       align-items: center;
       gap: 11px
}

.customer-avatar,
.profile-avatar {
       display: grid;
       place-items: center;
       flex-shrink: 0;
       border-radius: 12px;
       background: linear-gradient(135deg, #2563eb55, #7c3aed55);
       border: 1px solid #60a5fa35;
       color: #bfdbfe;
       font-weight: 800
}

.customer-avatar {
       width: 37px;
       height: 37px;
       font-size: 11px
}

.customer-identity strong {
       display: block;
       color: #e2e8f0;
       font-size: 12px
}

.customer-identity small {
       display: block;
       color: #64748b;
       font-size: 9px;
       margin-top: 4px
}

.table-contact,
.address-count {
       display: inline-flex;
       align-items: center;
       gap: 7px
}

.table-contact svg,
.address-count svg {
       color: #64748b
}

.status-pill {
       display: inline-flex;
       align-items: center;
       gap: 6px;
       padding: 5px 9px;
       border-radius: 30px;
       font-size: 10px;
       font-weight: 700
}

.status-pill>span {
       width: 6px;
       height: 6px;
       border-radius: 50%;
       background: currentColor
}

.status-pill.active {
       color: #4ade80;
       background: #22c55e14
}

.status-pill.inactive {
       color: #94a3b8;
       background: #94a3b814
}

.actions-column {
       text-align: right !important
}

.row-actions {
       display: flex;
       justify-content: flex-end;
       gap: 5px
}

.row-actions button {
       width: 30px;
       height: 30px;
       display: grid;
       place-items: center;
       border: 0;
       border-radius: 7px;
       background: transparent;
       color: #94a3b8;
       cursor: pointer
}

.table-footer {
       padding: 13px 17px;
       color: #64748b;
       font-size: 11px
}

.loading-state,
.empty-state {
       min-height: 220px;
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       gap: 10px;
       color: #94a3b8;
       font-size: 12px
}

.empty-icon {
       width: 58px;
       height: 58px;
       display: grid;
       place-items: center;
       border-radius: 17px;
       background: #3b82f615;
       color: #60a5fa
}

.empty-state h3 {
       margin: 5px 0 0;
       color: #e2e8f0;
       font-size: 15px
}

.empty-state p {
       margin: 0 0 8px;
       color: #94a3b8
}

.spin {
       animation: spin 1s linear infinite
}

@keyframes spin {
       to {
              transform: rotate(360deg)
       }
}

.modal-overlay {
       position: fixed;
       inset: 0;
       z-index: 1000;
       background: #020617b8;
       backdrop-filter: blur(7px);
       display: flex;
       align-items: center;
       justify-content: center;
       padding: 20px
}

.modal-card {
       width: min(100%, 590px);
       max-height: 92vh;
       overflow: auto;
       border: 1px solid #ffffff18;
       border-radius: 17px;
       background: #111827;
       box-shadow: 0 25px 80px #0009
}

.modal-header {
       position: sticky;
       top: 0;
       z-index: 2;
       display: flex;
       align-items: center;
       justify-content: space-between;
       padding: 20px 22px;
       background: #111827;
       border-bottom: 1px solid #ffffff12
}

.modal-header h2 {
       margin: 6px 0 0;
       font-size: 19px
}

.modal-close {
       width: 34px;
       height: 34px;
       display: grid;
       place-items: center;
       border: 0;
       border-radius: 8px;
       background: #ffffff0a;
       color: #94a3b8;
       cursor: pointer
}

.modal-close:hover {
       background: #ffffff16;
       color: white
}

.modal-body {
       padding: 21px
}

.form-grid {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 15px
}

.form-field {
       display: flex;
       flex-direction: column;
       gap: 7px;
       min-width: 0
}

.form-field.full,
.switch-field.full {
       grid-column: 1/-1
}

.form-field>span {
       font-size: 11px;
       color: #cbd5e1;
       font-weight: 650
}

.form-field input,
.form-field textarea {
       width: 100%;
       box-sizing: border-box;
       border: 1px solid #ffffff16;
       border-radius: 9px;
       background: #080f1d;
       color: #e2e8f0;
       padding: 11px 12px;
       outline: none;
       font: inherit;
       font-size: 12px;
       resize: vertical
}

.form-field input:focus,
.form-field textarea:focus {
       border-color: #3b82f6;
       box-shadow: 0 0 0 3px #3b82f61a
}

.form-field input::placeholder,
.form-field textarea::placeholder {
       color: #64748b
}

.switch-field {
       position: relative;
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       padding: 13px;
       border: 1px solid #ffffff12;
       border-radius: 10px;
       background: #ffffff05
}

.switch-field span {
       display: flex;
       flex-direction: column;
       gap: 4px
}

.switch-field strong {
       font-size: 11px;
       color: #e2e8f0
}

.switch-field small {
       font-size: 10px;
       color: #64748b
}

.switch-field input {
       position: absolute;
       opacity: 0
}

.switch-field i {
       width: 37px;
       height: 21px;
       flex-shrink: 0;
       border-radius: 20px;
       background: #475569;
       position: relative;
       cursor: pointer;
       transition: .2s
}

.switch-field i:after {
       content: '';
       position: absolute;
       top: 3px;
       left: 3px;
       width: 15px;
       height: 15px;
       border-radius: 50%;
       background: white;
       transition: .2s
}

.switch-field input:checked+i {
       background: #2563eb
}

.switch-field input:checked+i:after {
       transform: translateX(16px)
}

.modal-footer {
       display: flex;
       justify-content: flex-end;
       gap: 9px;
       margin-top: 22px
}

.details-modal {
       width: min(100%, 720px)
}

.details-profile {
       display: flex;
       align-items: center;
       gap: 14px;
       padding: 20px 22px
}

.profile-avatar {
       width: 52px;
       height: 52px;
       font-size: 16px;
       border-radius: 15px
}

.profile-main {
       flex: 1
}

.profile-main h3 {
       margin: 0 0 7px;
       font-size: 16px
}

.compact {
       padding: 8px 12px
}

.details-tabs {
       display: flex;
       gap: 5px;
       padding: 0 22px;
       border-bottom: 1px solid #ffffff12
}

.details-tabs button {
       display: flex;
       align-items: center;
       gap: 7px;
       padding: 12px 13px;
       background: none;
       border: 0;
       border-bottom: 2px solid transparent;
       color: #94a3b8;
       font-size: 11px;
       cursor: pointer
}

.details-tabs button.selected {
       border-bottom-color: #3b82f6;
       color: #93c5fd
}

.details-tabs button span {
       padding: 2px 6px;
       border-radius: 10px;
       background: #ffffff12;
       font-size: 9px
}

.details-content {
       display: grid;
       grid-template-columns: 1fr 1fr;
       gap: 12px;
       padding: 22px
}

.detail-item {
       padding: 13px;
       border: 1px solid #ffffff10;
       border-radius: 10px;
       background: #ffffff04;
       min-width: 0
}

.detail-item>span {
       display: flex;
       align-items: center;
       gap: 7px;
       color: #94a3b8;
       font-size: 10px;
       margin-bottom: 9px
}

.detail-item strong {
       font-size: 12px;
       color: #e2e8f0;
       overflow-wrap: anywhere
}

.detail-item.full {
       grid-column: 1/-1
}

.detail-item p {
       margin: 0;
       color: #cbd5e1;
       font-size: 12px;
       line-height: 1.6
}

.addresses-content {
       padding: 20px 22px
}

.addresses-heading {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 12px;
       margin-bottom: 15px
}

.addresses-heading h3 {
       font-size: 13px;
       margin: 0 0 5px
}

.addresses-heading p {
       font-size: 10px;
       color: #94a3b8;
       margin: 0
}

.primary-button.small {
       padding: 8px 11px;
       font-size: 10px
}

.address-list {
       display: grid;
       grid-template-columns: 1fr 1fr;
       gap: 10px
}

.address-card {
       padding: 13px;
       border: 1px solid #ffffff12;
       border-radius: 11px;
       background: #ffffff04;
       min-width: 0
}

.address-card-top {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 7px
}

.address-label {
       display: flex;
       align-items: center;
       gap: 7px;
       min-width: 0;
       color: #93c5fd
}

.address-label strong {
       font-size: 11px;
       color: #e2e8f0;
       overflow: hidden;
       text-overflow: ellipsis
}

.address-card p {
       font-size: 11px;
       color: #cbd5e1;
       margin: 12px 0 6px;
       line-height: 1.5
}

.address-card>small {
       display: block;
       color: #94a3b8;
       font-size: 10px;
       margin-top: 4px;
       overflow-wrap: anywhere
}

.default-badge {
       display: inline-flex;
       align-items: center;
       gap: 3px;
       padding: 3px 6px;
       border-radius: 5px;
       background: #f59e0b18;
       color: #fbbf24;
       font-size: 9px;
       white-space: nowrap
}

.empty-addresses {
       display: flex;
       flex-direction: column;
       align-items: center;
       gap: 8px;
       padding: 35px 10px;
       color: #64748b
}

.empty-addresses strong {
       color: #cbd5e1;
       font-size: 12px
}

.empty-addresses span {
       font-size: 10px
}

.address-form {
       margin-top: 18px;
       padding: 16px;
       border: 1px solid #3b82f640;
       border-radius: 12px;
       background: #3b82f608
}

.address-form-heading {
       display: flex;
       align-items: center;
       justify-content: space-between;
       margin-bottom: 15px
}

.address-form-heading h4 {
       margin: 0;
       font-size: 13px
}

.address-form-actions {
       display: flex;
       justify-content: flex-end;
       gap: 8px;
       margin-top: 16px
}

@media(max-width:850px) {
       .customers-table {
              min-width: 850px
       }
}

@media(max-width:650px) {
       .page-heading {
              align-items: flex-start;
              flex-direction: column
       }

       .customer-stats {
              grid-template-columns: 1fr
       }

       .panel-toolbar {
              flex-direction: column
       }

       .search-box {
              max-width: none
       }

       .toolbar-actions select {
              flex: 1;
              height: 40px
       }

       .form-grid,
       .details-content,
       .address-list {
              grid-template-columns: 1fr
       }

       .form-field.full,
       .switch-field.full,
       .detail-item.full {
              grid-column: auto
       }

       .addresses-heading {
              align-items: flex-start;
              flex-direction: column
       }

       .modal-overlay {
              padding: 9px
       }

       .modal-card {
              max-height: 96vh
       }

       .details-profile {
              flex-wrap: wrap
       }

       .profile-main {
              min-width: 120px
       }
}
</style>
