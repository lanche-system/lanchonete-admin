<script setup>
import { ref, computed, reactive, onMounted } from 'vue'
import {
       TicketPercent,
       Tag,
       Plus,
       Search,
       RefreshCw,
       Percent,
       CalendarDays,
       TrendingUp,
       CircleDollarSign,
       MoreHorizontal,
       Pencil,
       Power,
       Copy,
       X,
       Check,
       Gift,
       Ticket,
       Clock,
       ShoppingBag,
       AlertCircle,
       LoaderCircle,
       ChevronDown,
       BadgePercent,
       Ban,
       Receipt,
       Hash,
       Sparkles
} from 'lucide-vue-next'

import api from '../services/api'
import Swal from 'sweetalert2'

const promotions = ref([])
const coupons = ref([])
const loading = ref(false)
const saving = ref(false)

const activeTab = ref('promotions')
const search = ref('')
const statusFilter = ref('ALL')
const discountFilter = ref('ALL')

const showPromotionModal = ref(false)
const showCouponModal = ref(false)
const showApplyModal = ref(false)
const editingPromotion = ref(null)
const selectedPromotion = ref(null)

const promotionForm = reactive({
       name: '',
       description: '',
       discountType: 'PERCENTAGE',
       discountValue: '',
       status: 'ACTIVE',
       startsAt: '',
       endsAt: '',
       minimumOrderValue: '',
       usageLimit: ''
})

const couponForm = reactive({
       code: '',
       usageLimit: ''
})

const applyForm = reactive({
       orderId: '',
       couponCode: ''
})

const filteredPromotions = computed(() => {
       return promotions.value.filter(promotion => {
              const term = search.value.toLowerCase().trim()

              const matchesSearch = !term ||
                     promotion.name?.toLowerCase().includes(term) ||
                     promotion.description?.toLowerCase().includes(term)

              const matchesStatus = statusFilter.value === 'ALL' ||
                     promotion.status === statusFilter.value

              const matchesDiscount = discountFilter.value === 'ALL' ||
                     promotion.discountType === discountFilter.value

              return matchesSearch && matchesStatus && matchesDiscount
       })
})

const filteredCoupons = computed(() => {
       const term = search.value.toLowerCase().trim()

       return coupons.value.filter(coupon => {
              const matchesSearch = !term ||
                     coupon.code?.toLowerCase().includes(term) ||
                     coupon.promotion?.name?.toLowerCase().includes(term)

              return matchesSearch
       })
})

const stats = computed(() => {
       return {
              total: promotions.value.length,
              active: promotions.value.filter(item => item.status === 'ACTIVE').length,
              scheduled: promotions.value.filter(item => item.status === 'SCHEDULED').length,
              coupons: coupons.value.filter(item => item.isActive).length
       }
})

function money(value) {
       return Number(value || 0).toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL'
       })
}

function formatDate(value) {
       if (!value) return 'Sem limite'

       return new Date(value).toLocaleDateString('pt-BR')
}

function formatDateTime(value) {
       if (!value) return 'Não definido'

       return new Date(value).toLocaleString('pt-BR')
}

function toLocalDateTime(value) {
       if (!value) return ''

       const date = new Date(value)
       const offset = date.getTimezoneOffset() * 60000

       return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function promotionStatusLabel(status) {
       const labels = {
              ACTIVE: 'Ativa',
              INACTIVE: 'Inativa',
              SCHEDULED: 'Agendada',
              EXPIRED: 'Expirada'
       }

       return labels[status] || status
}

function promotionStatusClass(status) {
       return {
              ACTIVE: 'status-active',
              INACTIVE: 'status-inactive',
              SCHEDULED: 'status-scheduled',
              EXPIRED: 'status-expired'
       }[status] || ''
}

function discountLabel(promotion) {
       if (promotion.discountType === 'PERCENTAGE') {
              return `${Number(promotion.discountValue)}%`
       }

       return money(promotion.discountValue)
}

function usageLabel(item) {
       const count = Number(item.usageCount || 0)

       if (item.usageLimit === null || item.usageLimit === undefined) {
              return `${count} utilizações`
       }

       return `${count} / ${item.usageLimit}`
}

function usagePercentage(item) {
       if (!item.usageLimit) return 0

       return Math.min(
              100,
              (Number(item.usageCount || 0) / Number(item.usageLimit)) * 100
       )
}

function resetPromotionForm() {
       Object.assign(promotionForm, {
              name: '',
              description: '',
              discountType: 'PERCENTAGE',
              discountValue: '',
              status: 'ACTIVE',
              startsAt: '',
              endsAt: '',
              minimumOrderValue: '',
              usageLimit: ''
       })
}

function resetCouponForm() {
       Object.assign(couponForm, {
              code: '',
              usageLimit: ''
       })
}

function resetApplyForm() {
       Object.assign(applyForm, {
              orderId: '',
              couponCode: ''
       })
}

function showError(error, fallback = 'Não foi possível realizar a operação.') {
       const message =
              error?.response?.data?.message ||
              error?.response?.data?.errors?.[0]?.message ||
              fallback

       Swal.fire({
              icon: 'error',
              title: 'Ops!',
              text: message,
              confirmButtonText: 'Entendi'
       })
}

async function loadAll() {
       loading.value = true

       try {
              const [promotionResponse, couponResponse] = await Promise.all([
                     api.get('/promotions'),
                     api.get('/promotions/coupons')
              ])

              promotions.value = promotionResponse.data.data || []
              coupons.value = couponResponse.data.data || []
       } catch (error) {
              showError(error, 'Erro ao carregar promoções e cupons.')
       } finally {
              loading.value = false
       }
}

function openCreatePromotion() {
       editingPromotion.value = null
       resetPromotionForm()
       showPromotionModal.value = true
}

function openEditPromotion(promotion) {
       editingPromotion.value = promotion

       Object.assign(promotionForm, {
              name: promotion.name || '',
              description: promotion.description || '',
              discountType: promotion.discountType,
              discountValue: Number(promotion.discountValue),
              status: promotion.status,
              startsAt: toLocalDateTime(promotion.startsAt),
              endsAt: toLocalDateTime(promotion.endsAt),
              minimumOrderValue: promotion.minimumOrderValue === null
                     ? ''
                     : Number(promotion.minimumOrderValue),
              usageLimit: promotion.usageLimit ?? ''
       })

       showPromotionModal.value = true
}

function buildPromotionPayload() {
       const payload = {
              name: promotionForm.name.trim(),
              description: promotionForm.description.trim() || null,
              discountType: promotionForm.discountType,
              discountValue: Number(promotionForm.discountValue),
              status: promotionForm.status,
              startsAt: promotionForm.startsAt
                     ? new Date(promotionForm.startsAt).toISOString()
                     : null,
              endsAt: promotionForm.endsAt
                     ? new Date(promotionForm.endsAt).toISOString()
                     : null,
              minimumOrderValue: promotionForm.minimumOrderValue === ''
                     ? null
                     : Number(promotionForm.minimumOrderValue),
              usageLimit: promotionForm.usageLimit === ''
                     ? null
                     : Number(promotionForm.usageLimit)
       }

       return payload
}

async function savePromotion() {
       if (saving.value) return

       if (
              promotionForm.discountType === 'PERCENTAGE' &&
              Number(promotionForm.discountValue) > 100
       ) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Desconto inválido',
                     text: 'O desconto percentual não pode ultrapassar 100%.'
              })
       }

       if (
              promotionForm.startsAt &&
              promotionForm.endsAt &&
              new Date(promotionForm.endsAt) <= new Date(promotionForm.startsAt)
       ) {
              return Swal.fire({
                     icon: 'warning',
                     title: 'Período inválido',
                     text: 'A data final deve ser posterior à data inicial.'
              })
       }

       saving.value = true

       try {
              const payload = buildPromotionPayload()

              if (editingPromotion.value) {
                     await api.put(
                            `/promotions/${editingPromotion.value.id}`,
                            payload
                     )
              } else {
                     await api.post('/promotions', payload)
              }

              showPromotionModal.value = false

              await Swal.fire({
                     icon: 'success',
                     title: editingPromotion.value
                            ? 'Promoção atualizada!'
                            : 'Promoção criada!',
                     text: 'As informações foram salvas com sucesso.',
                     timer: 1800,
                     showConfirmButton: false
              })

              await loadAll()
       } catch (error) {
              showError(error, 'Erro ao salvar promoção.')
       } finally {
              saving.value = false
       }
}

async function changePromotionStatus(promotion) {
       const nextStatus = promotion.status === 'ACTIVE'
              ? 'INACTIVE'
              : 'ACTIVE'

       const result = await Swal.fire({
              icon: 'question',
              title: nextStatus === 'ACTIVE'
                     ? 'Ativar promoção?'
                     : 'Desativar promoção?',
              text: `Deseja ${nextStatus === 'ACTIVE' ? 'ativar' : 'desativar'} "${promotion.name}"?`,
              showCancelButton: true,
              confirmButtonText: 'Confirmar',
              cancelButtonText: 'Cancelar',
              reverseButtons: true
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/promotions/${promotion.id}/status`, {
                     status: nextStatus
              })

              await loadAll()

              Swal.fire({
                     icon: 'success',
                     title: 'Status atualizado!',
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              showError(error, 'Não foi possível alterar o status.')
       }
}

function openCreateCoupon(promotion) {
       selectedPromotion.value = promotion
       resetCouponForm()
       showCouponModal.value = true
}

async function saveCoupon() {
       if (!selectedPromotion.value || saving.value) return

       saving.value = true

       try {
              const payload = {
                     code: couponForm.code.trim().toUpperCase().replace(/\s+/g, ''),
                     usageLimit: couponForm.usageLimit === ''
                            ? null
                            : Number(couponForm.usageLimit)
              }

              await api.post(
                     `/promotions/${selectedPromotion.value.id}/coupons`,
                     payload
              )

              showCouponModal.value = false

              await Swal.fire({
                     icon: 'success',
                     title: 'Cupom criado!',
                     text: 'O cupom já está vinculado à promoção.',
                     timer: 1800,
                     showConfirmButton: false
              })

              await loadAll()
       } catch (error) {
              showError(error, 'Erro ao criar cupom.')
       } finally {
              saving.value = false
       }
}

async function deactivateCoupon(coupon) {
       const result = await Swal.fire({
              icon: 'warning',
              title: 'Desativar cupom?',
              text: `O código ${coupon.code} não poderá mais ser utilizado.`,
              showCancelButton: true,
              confirmButtonText: 'Desativar',
              cancelButtonText: 'Cancelar',
              reverseButtons: true
       })

       if (!result.isConfirmed) return

       try {
              await api.patch(`/promotions/coupons/${coupon.id}/deactivate`)

              await loadAll()

              Swal.fire({
                     icon: 'success',
                     title: 'Cupom desativado!',
                     timer: 1500,
                     showConfirmButton: false
              })
       } catch (error) {
              showError(error, 'Erro ao desativar cupom.')
       }
}

async function copyCoupon(code) {
       try {
              await navigator.clipboard.writeText(code)

              Swal.fire({
                     toast: true,
                     position: 'top-end',
                     icon: 'success',
                     title: 'Código copiado!',
                     showConfirmButton: false,
                     timer: 1500
              })
       } catch {
              Swal.fire({
                     icon: 'info',
                     title: 'Código do cupom',
                     text: code
              })
       }
}

function openApplyDiscount() {
       resetApplyForm()
       showApplyModal.value = true
}

async function applyDiscount() {
       if (saving.value) return

       saving.value = true

       try {
              const payload = {
                     orderId: applyForm.orderId.trim(),
                     ...(applyForm.couponCode.trim()
                            ? { couponCode: applyForm.couponCode.trim().toUpperCase() }
                            : {})
              }

              const response = await api.post('/promotions/apply', payload)
              const order = response.data.data

              showApplyModal.value = false

              await Swal.fire({
                     icon: 'success',
                     title: 'Desconto aplicado!',
                     html: `
        <div class="promotion-result">
          <p>Desconto: <strong>${money(order.discountTotal)}</strong></p>
          <p>Novo total: <strong>${money(order.total)}</strong></p>
        </div>
      `,
                     confirmButtonText: 'Fechar'
              })

              await loadAll()
       } catch (error) {
              showError(error, 'Não foi possível aplicar o desconto.')
       } finally {
              saving.value = false
       }
}

function switchTab(tab) {
       activeTab.value = tab
       search.value = ''
}

onMounted(loadAll)
</script>

<template>
       <div class="promotions-page">
              <header class="page-header">
                     <div>
                            <div class="page-eyebrow">
                                   <Sparkles :size="15" />
                                   GESTÃO COMERCIAL
                            </div>

                            <h1>Promoções</h1>
                            <p>Crie ofertas, gerencie cupons e acompanhe seus descontos.</p>
                     </div>

                     <div class="header-actions">
                            <button class="btn btn-secondary" @click="loadAll" :disabled="loading">
                                   <RefreshCw :size="17" :class="{ spinning: loading }" />
                                   Atualizar
                            </button>

                            <button class="btn btn-primary" @click="openCreatePromotion">
                                   <Plus :size="18" />
                                   Nova promoção
                            </button>
                     </div>
              </header>

              <section class="stats-grid">
                     <article class="stat-card">
                            <div class="stat-icon purple">
                                   <Gift :size="21" />
                            </div>
                            <div>
                                   <span>Total de promoções</span>
                                   <strong>{{ stats.total }}</strong>
                                   <small>Cadastradas no sistema</small>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon green">
                                   <TrendingUp :size="21" />
                            </div>
                            <div>
                                   <span>Promoções ativas</span>
                                   <strong>{{ stats.active }}</strong>
                                   <small>Com status ativo</small>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon orange">
                                   <CalendarDays :size="21" />
                            </div>
                            <div>
                                   <span>Agendadas</span>
                                   <strong>{{ stats.scheduled }}</strong>
                                   <small>Promoções programadas</small>
                            </div>
                     </article>

                     <article class="stat-card">
                            <div class="stat-icon blue">
                                   <TicketPercent :size="21" />
                            </div>
                            <div>
                                   <span>Cupons ativos</span>
                                   <strong>{{ stats.coupons }}</strong>
                                   <small>Códigos disponíveis</small>
                            </div>
                     </article>
              </section>

              <section class="content-card">
                     <div class="tabs-header">
                            <div class="tabs">
                                   <button :class="{ active: activeTab === 'promotions' }"
                                          @click="switchTab('promotions')">
                                          <Tag :size="17" />
                                          Promoções
                                          <span>{{ promotions.length }}</span>
                                   </button>

                                   <button :class="{ active: activeTab === 'coupons' }" @click="switchTab('coupons')">
                                          <Ticket :size="17" />
                                          Cupons
                                          <span>{{ coupons.length }}</span>
                                   </button>
                            </div>

                            <button class="btn btn-discount" @click="openApplyDiscount">
                                   <BadgePercent :size="17" />
                                   Aplicar desconto em pedido
                            </button>
                     </div>

                     <div class="filters">
                            <div class="search-box">
                                   <Search :size="18" />
                                   <input v-model="search" :placeholder="activeTab === 'promotions'
                                          ? 'Buscar promoção...'
                                          : 'Buscar cupom ou promoção...'" />
                                   <button v-if="search" @click="search = ''" aria-label="Limpar busca">
                                          <X :size="15" />
                                   </button>
                            </div>

                            <template v-if="activeTab === 'promotions'">
                                   <div class="select-box">
                                          <select v-model="statusFilter">
                                                 <option value="ALL">Todos os status</option>
                                                 <option value="ACTIVE">Ativas</option>
                                                 <option value="INACTIVE">Inativas</option>
                                                 <option value="SCHEDULED">Agendadas</option>
                                                 <option value="EXPIRED">Expiradas</option>
                                          </select>
                                          <ChevronDown :size="16" />
                                   </div>

                                   <div class="select-box">
                                          <select v-model="discountFilter">
                                                 <option value="ALL">Todos os descontos</option>
                                                 <option value="PERCENTAGE">Percentual</option>
                                                 <option value="FIXED">Valor fixo</option>
                                          </select>
                                          <ChevronDown :size="16" />
                                   </div>
                            </template>
                     </div>

                     <div v-if="loading" class="loading-state">
                            <LoaderCircle class="spinning" :size="30" />
                            <span>Carregando informações...</span>
                     </div>

                     <template v-else-if="activeTab === 'promotions'">
                            <div v-if="filteredPromotions.length" class="promotion-list">
                                   <article v-for="promotion in filteredPromotions" :key="promotion.id"
                                          class="promotion-card">
                                          <div class="promotion-main">
                                                 <div class="promotion-symbol">
                                                        <Percent v-if="promotion.discountType === 'PERCENTAGE'"
                                                               :size="23" />
                                                        <CircleDollarSign v-else :size="23" />
                                                 </div>

                                                 <div class="promotion-info">
                                                        <div class="promotion-title-row">
                                                               <h3>{{ promotion.name }}</h3>
                                                               <span class="status-badge"
                                                                      :class="promotionStatusClass(promotion.status)">
                                                                      {{ promotionStatusLabel(promotion.status) }}
                                                               </span>
                                                        </div>

                                                        <p>{{ promotion.description || 'Sem descrição cadastrada.' }}
                                                        </p>

                                                        <div class="promotion-meta">
                                                               <span>
                                                                      <CalendarDays :size="14" />
                                                                      {{ formatDate(promotion.startsAt) }}
                                                                      até
                                                                      {{ formatDate(promotion.endsAt) }}
                                                               </span>

                                                               <span v-if="promotion.minimumOrderValue">
                                                                      <ShoppingBag :size="14" />
                                                                      Mínimo {{ money(promotion.minimumOrderValue) }}
                                                               </span>

                                                               <span>
                                                                      <Tag :size="14" />
                                                                      {{ promotion.coupons?.length || 0 }} cupom(ns)
                                                               </span>
                                                        </div>
                                                 </div>
                                          </div>

                                          <div class="promotion-discount">
                                                 <strong>{{ discountLabel(promotion) }}</strong>
                                                 <small>de desconto</small>
                                          </div>

                                          <div class="promotion-usage">
                                                 <div class="usage-heading">
                                                        <span>Utilizações</span>
                                                        <strong>{{ usageLabel(promotion) }}</strong>
                                                 </div>

                                                 <div class="progress-track">
                                                        <div class="progress-value"
                                                               :style="{ width: `${usagePercentage(promotion)}%` }" />
                                                 </div>
                                          </div>

                                          <div class="promotion-actions">
                                                 <button class="icon-button" title="Criar cupom"
                                                        @click="openCreateCoupon(promotion)">
                                                        <Ticket :size="17" />
                                                 </button>

                                                 <button class="icon-button" title="Editar promoção"
                                                        @click="openEditPromotion(promotion)">
                                                        <Pencil :size="17" />
                                                 </button>

                                                 <button class="icon-button"
                                                        :title="promotion.status === 'ACTIVE' ? 'Desativar' : 'Ativar'"
                                                        @click="changePromotionStatus(promotion)">
                                                        <Power :size="17" />
                                                 </button>
                                          </div>
                                   </article>
                            </div>

                            <div v-else class="empty-state">
                                   <div class="empty-icon">
                                          <Gift :size="30" />
                                   </div>
                                   <h3>Nenhuma promoção encontrada</h3>
                                   <p>
                                          {{ search || statusFilter !== 'ALL' || discountFilter !== 'ALL'
                                                 ? 'Tente alterar os filtros da busca.'
                                          : 'Crie sua primeira promoção para começar.' }}
                                   </p>
                                   <button v-if="!search && statusFilter === 'ALL' && discountFilter === 'ALL'"
                                          class="btn btn-primary" @click="openCreatePromotion">
                                          <Plus :size="17" />
                                          Criar promoção
                                   </button>
                            </div>
                     </template>

                     <template v-else>
                            <div v-if="filteredCoupons.length" class="coupon-list">
                                   <article v-for="coupon in filteredCoupons" :key="coupon.id" class="coupon-card">
                                          <div class="coupon-symbol">
                                                 <TicketPercent :size="22" />
                                          </div>

                                          <div class="coupon-info">
                                                 <div class="coupon-code-row">
                                                        <strong>{{ coupon.code }}</strong>
                                                        <span class="status-badge"
                                                               :class="coupon.isActive ? 'status-active' : 'status-inactive'">
                                                               {{ coupon.isActive ? 'Ativo' : 'Inativo' }}
                                                        </span>
                                                 </div>

                                                 <p>{{ coupon.promotion?.name || 'Promoção não identificada' }}</p>

                                                 <div class="coupon-meta">
                                                        <span>
                                                               <TrendingUp :size="14" />
                                                               {{ usageLabel(coupon) }}
                                                        </span>
                                                        <span v-if="coupon.usageLimit">
                                                               <Hash :size="14" />
                                                               Limite de {{ coupon.usageLimit }}
                                                        </span>
                                                 </div>
                                          </div>

                                          <div class="coupon-actions">
                                                 <button class="icon-button" title="Copiar código"
                                                        @click="copyCoupon(coupon.code)">
                                                        <Copy :size="17" />
                                                 </button>

                                                 <button v-if="coupon.isActive" class="icon-button danger"
                                                        title="Desativar cupom" @click="deactivateCoupon(coupon)">
                                                        <Ban :size="17" />
                                                 </button>
                                          </div>
                                   </article>
                            </div>

                            <div v-else class="empty-state">
                                   <div class="empty-icon">
                                          <Ticket :size="30" />
                                   </div>
                                   <h3>Nenhum cupom encontrado</h3>
                                   <p>Os cupons criados para suas promoções aparecerão aqui.</p>
                            </div>
                     </template>
              </section>

              <!-- MODAL: PROMOÇÃO -->
              <div v-if="showPromotionModal" class="modal-overlay" @click.self="showPromotionModal = false">
                     <section class="modal modal-large">
                            <header class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">GESTÃO DE OFERTAS</span>
                                          <h2>{{ editingPromotion ? 'Editar promoção' : 'Nova promoção' }}</h2>
                                          <p>Configure as regras e condições do desconto.</p>
                                   </div>
                                   <button class="close-button" @click="showPromotionModal = false">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <form class="modal-form" @submit.prevent="savePromotion">
                                   <div class="form-group">
                                          <label>Nome da promoção *</label>
                                          <input v-model="promotionForm.name" required minlength="2" maxlength="120"
                                                 placeholder="Ex.: Sextou com desconto" />
                                   </div>

                                   <div class="form-group">
                                          <label>Descrição</label>
                                          <textarea v-model="promotionForm.description" maxlength="500" rows="3"
                                                 placeholder="Descreva as condições da promoção..." />
                                   </div>

                                   <div class="form-grid">
                                          <div class="form-group">
                                                 <label>Tipo de desconto *</label>
                                                 <select v-model="promotionForm.discountType" required>
                                                        <option value="PERCENTAGE">Porcentagem (%)</option>
                                                        <option value="FIXED">Valor fixo (R$)</option>
                                                 </select>
                                          </div>

                                          <div class="form-group">
                                                 <label>
                                                        Valor do desconto *
                                                        {{ promotionForm.discountType === 'PERCENTAGE' ? '(%)' : '(R$)'
                                                        }}
                                                 </label>
                                                 <input v-model.number="promotionForm.discountValue" type="number"
                                                        min="0.01"
                                                        :max="promotionForm.discountType === 'PERCENTAGE' ? 100 : undefined"
                                                        step="0.01" required placeholder="Ex.: 10" />
                                          </div>
                                   </div>

                                   <div class="form-group">
                                          <label>Status inicial</label>
                                          <select v-model="promotionForm.status">
                                                 <option value="ACTIVE">Ativa</option>
                                                 <option value="INACTIVE">Inativa</option>
                                                 <option value="SCHEDULED">Agendada</option>
                                                 <option value="EXPIRED">Expirada</option>
                                          </select>
                                   </div>

                                   <div class="form-grid">
                                          <div class="form-group">
                                                 <label>Início da promoção</label>
                                                 <input v-model="promotionForm.startsAt" type="datetime-local" />
                                                 <small>Deixe vazio para não definir início.</small>
                                          </div>

                                          <div class="form-group">
                                                 <label>Fim da promoção</label>
                                                 <input v-model="promotionForm.endsAt" type="datetime-local" />
                                                 <small>Deixe vazio para não definir encerramento.</small>
                                          </div>
                                   </div>

                                   <div class="form-grid">
                                          <div class="form-group">
                                                 <label>Pedido mínimo (R$)</label>
                                                 <input v-model="promotionForm.minimumOrderValue" type="number"
                                                        min="0.01" step="0.01" placeholder="Sem valor mínimo" />
                                          </div>

                                          <div class="form-group">
                                                 <label>Limite de utilizações</label>
                                                 <input v-model="promotionForm.usageLimit" type="number" min="1"
                                                        step="1" placeholder="Ilimitado" />
                                          </div>
                                   </div>

                                   <div class="form-hint">
                                          <AlertCircle :size="17" />
                                          <span>
                                                 O desconto será aplicado sobre o subtotal do pedido.
                                                 A taxa de entrega não recebe desconto.
                                          </span>
                                   </div>

                                   <footer class="modal-footer">
                                          <button type="button" class="btn btn-secondary"
                                                 @click="showPromotionModal = false">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="btn btn-primary" :disabled="saving">
                                                 <LoaderCircle v-if="saving" class="spinning" :size="17" />
                                                 <Check v-else :size="17" />
                                                 {{ editingPromotion ? 'Salvar alterações' : 'Criar promoção' }}
                                          </button>
                                   </footer>
                            </form>
                     </section>
              </div>

              <!-- MODAL: CUPOM -->
              <div v-if="showCouponModal" class="modal-overlay" @click.self="showCouponModal = false">
                     <section class="modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">CÓDIGO PROMOCIONAL</span>
                                          <h2>Novo cupom</h2>
                                          <p>
                                                 Vinculado à promoção
                                                 <strong>{{ selectedPromotion?.name }}</strong>.
                                          </p>
                                   </div>
                                   <button class="close-button" @click="showCouponModal = false">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <form class="modal-form" @submit.prevent="saveCoupon">
                                   <div class="form-group">
                                          <label>Código do cupom *</label>
                                          <input v-model="couponForm.code" required minlength="3" maxlength="40"
                                                 placeholder="Ex.: BEMVINDO10"
                                                 @input="couponForm.code = couponForm.code.toUpperCase().replace(/\s+/g, '')" />
                                          <small>O código será salvo automaticamente em letras maiúsculas.</small>
                                   </div>

                                   <div class="form-group">
                                          <label>Limite de utilizações</label>
                                          <input v-model="couponForm.usageLimit" type="number" min="1" step="1"
                                                 placeholder="Ilimitado" />
                                   </div>

                                   <div class="form-hint">
                                          <TicketPercent :size="17" />
                                          <span>
                                                 Cada cupom pertence a uma promoção e utiliza as mesmas regras
                                                 de desconto e valor mínimo dela.
                                          </span>
                                   </div>

                                   <footer class="modal-footer">
                                          <button type="button" class="btn btn-secondary"
                                                 @click="showCouponModal = false">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="btn btn-primary" :disabled="saving">
                                                 <LoaderCircle v-if="saving" class="spinning" :size="17" />
                                                 <Check v-else :size="17" />
                                                 Criar cupom
                                          </button>
                                   </footer>
                            </form>
                     </section>
              </div>

              <!-- MODAL: APLICAR DESCONTO -->
              <div v-if="showApplyModal" class="modal-overlay" @click.self="showApplyModal = false">
                     <section class="modal">
                            <header class="modal-header">
                                   <div>
                                          <span class="modal-eyebrow">APLICAÇÃO DE DESCONTO</span>
                                          <h2>Aplicar desconto</h2>
                                          <p>Informe o pedido e, se houver, o código do cupom.</p>
                                   </div>
                                   <button class="close-button" @click="showApplyModal = false">
                                          <X :size="20" />
                                   </button>
                            </header>

                            <form class="modal-form" @submit.prevent="applyDiscount">
                                   <div class="form-group">
                                          <label>ID do pedido *</label>
                                          <input v-model="applyForm.orderId" required
                                                 placeholder="Cole o identificador UUID do pedido" />
                                          <small>
                                                 O desconto só pode ser aplicado em pedidos com status pendente
                                                 e que ainda não tenham recebido outro desconto.
                                          </small>
                                   </div>

                                   <div class="form-group">
                                          <label>Código do cupom</label>
                                          <input v-model="applyForm.couponCode" placeholder="Ex.: BEMVINDO10"
                                                 @input="applyForm.couponCode = applyForm.couponCode.toUpperCase().replace(/\s+/g, '')" />
                                          <small>
                                                 Se deixar vazio, o sistema buscará a melhor promoção automática
                                                 elegível para o pedido.
                                          </small>
                                   </div>

                                   <div class="form-hint">
                                          <AlertCircle :size="17" />
                                          <span>
                                                 Quando houver mais de uma promoção automática elegível,
                                                 o sistema aplicará somente a que oferecer o maior desconto.
                                          </span>
                                   </div>

                                   <footer class="modal-footer">
                                          <button type="button" class="btn btn-secondary"
                                                 @click="showApplyModal = false">
                                                 Cancelar
                                          </button>

                                          <button type="submit" class="btn btn-primary" :disabled="saving">
                                                 <LoaderCircle v-if="saving" class="spinning" :size="17" />
                                                 <BadgePercent v-else :size="17" />
                                                 Aplicar desconto
                                          </button>
                                   </footer>
                            </form>
                     </section>
              </div>
       </div>
</template>

<style scoped>
.promotions-page {
       display: flex;
       flex-direction: column;
       gap: 24px;
       color: var(--text-primary, #f1f5f9);
       min-width: 0;
}

.page-header {
       display: flex;
       align-items: flex-end;
       justify-content: space-between;
       gap: 20px;
}

.page-eyebrow,
.modal-eyebrow {
       display: flex;
       align-items: center;
       gap: 7px;
       color: var(--primary, #60a5fa);
       font-size: 11px;
       font-weight: 800;
       letter-spacing: 1.2px;
       margin-bottom: 9px;
}

.page-header h1 {
       margin: 0;
       font-size: 28px;
       font-weight: 750;
       letter-spacing: -0.8px;
}

.page-header p {
       margin: 7px 0 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 13px;
}

.header-actions {
       display: flex;
       gap: 10px;
       flex-wrap: wrap;
}

.btn {
       display: inline-flex;
       align-items: center;
       justify-content: center;
       gap: 8px;
       border: 1px solid transparent;
       border-radius: 9px;
       padding: 10px 15px;
       min-height: 40px;
       font-size: 12px;
       font-weight: 700;
       cursor: pointer;
       transition: 0.2s ease;
       white-space: nowrap;
}

.btn:disabled {
       opacity: 0.55;
       cursor: not-allowed;
}

.btn-primary {
       background: var(--primary, #3b82f6);
       color: #fff;
}

.btn-primary:hover:not(:disabled) {
       filter: brightness(1.1);
       transform: translateY(-1px);
}

.btn-secondary {
       background: var(--bg-card, #151e2d);
       border-color: var(--border-color, #273449);
       color: var(--text-primary, #e2e8f0);
}

.btn-secondary:hover {
       background: var(--bg-hover, #202c40);
}

.btn-discount {
       background: rgba(139, 92, 246, 0.12);
       color: #b69aff;
       border-color: rgba(139, 92, 246, 0.2);
}

.stats-grid {
       display: grid;
       grid-template-columns: repeat(4, minmax(0, 1fr));
       gap: 14px;
}

.stat-card {
       display: flex;
       align-items: center;
       gap: 14px;
       padding: 18px;
       min-width: 0;
       border: 1px solid var(--border-color, #273449);
       background: var(--bg-card, #151e2d);
       border-radius: 12px;
}

.stat-icon {
       display: grid;
       place-items: center;
       width: 44px;
       height: 44px;
       flex: 0 0 44px;
       border-radius: 11px;
}

.stat-icon.purple {
       background: rgba(139, 92, 246, 0.13);
       color: #a78bfa;
}

.stat-icon.green {
       background: rgba(34, 197, 94, 0.12);
       color: #4ade80;
}

.stat-icon.orange {
       background: rgba(249, 115, 22, 0.12);
       color: #fb923c;
}

.stat-icon.blue {
       background: rgba(59, 130, 246, 0.12);
       color: #60a5fa;
}

.stat-card span,
.stat-card small {
       display: block;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
}

.stat-card strong {
       display: block;
       margin: 4px 0;
       font-size: 23px;
       line-height: 1.2;
       font-weight: 750;
}

.stat-card small {
       font-size: 10px;
}

.content-card {
       border: 1px solid var(--border-color, #273449);
       background: var(--bg-card, #151e2d);
       border-radius: 13px;
       overflow: hidden;
       min-width: 0;
}

.tabs-header {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 15px;
       padding: 0 20px;
       border-bottom: 1px solid var(--border-color, #273449);
}

.tabs {
       display: flex;
       gap: 24px;
}

.tabs button {
       display: flex;
       align-items: center;
       gap: 8px;
       padding: 18px 2px;
       background: transparent;
       color: var(--text-secondary, #94a3b8);
       border: 0;
       border-bottom: 2px solid transparent;
       font-size: 12px;
       font-weight: 700;
       cursor: pointer;
}

.tabs button.active {
       color: var(--text-primary, #f1f5f9);
       border-bottom-color: var(--primary, #3b82f6);
}

.tabs button span {
       padding: 2px 7px;
       border-radius: 20px;
       background: rgba(148, 163, 184, 0.12);
       font-size: 10px;
}

.filters {
       display: flex;
       align-items: center;
       gap: 10px;
       padding: 17px 20px;
       border-bottom: 1px solid var(--border-color, #273449);
}

.search-box {
       display: flex;
       align-items: center;
       gap: 9px;
       flex: 1;
       max-width: 440px;
       height: 39px;
       padding: 0 11px;
       border: 1px solid var(--border-color, #273449);
       background: var(--bg-input, #101827);
       border-radius: 8px;
       color: var(--text-secondary, #94a3b8);
}

.search-box input {
       width: 100%;
       min-width: 0;
       background: transparent;
       border: 0;
       outline: 0;
       color: var(--text-primary, #f1f5f9);
       font-size: 12px;
}

.search-box input::placeholder {
       color: var(--text-muted, #64748b);
}

.search-box button {
       display: grid;
       place-items: center;
       border: 0;
       background: transparent;
       color: var(--text-secondary, #94a3b8);
       cursor: pointer;
}

.select-box {
       position: relative;
       display: flex;
       align-items: center;
       min-width: 150px;
       height: 39px;
       border: 1px solid var(--border-color, #273449);
       background: var(--bg-input, #101827);
       border-radius: 8px;
       color: var(--text-secondary, #94a3b8);
}

.select-box select {
       width: 100%;
       height: 100%;
       appearance: none;
       padding: 0 32px 0 11px;
       background: transparent;
       border: 0;
       outline: 0;
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
       cursor: pointer;
}

.select-box option {
       background: #172235;
       color: #f1f5f9;
}

.select-box>svg {
       position: absolute;
       right: 10px;
       pointer-events: none;
}

.promotion-list,
.coupon-list {
       display: flex;
       flex-direction: column;
}

.promotion-card {
       display: grid;
       grid-template-columns: minmax(230px, 1.7fr) minmax(100px, 0.55fr) minmax(130px, 0.8fr) auto;
       align-items: center;
       gap: 20px;
       padding: 19px 20px;
       border-bottom: 1px solid var(--border-color, #273449);
       transition: background 0.2s ease;
}

.promotion-card:last-child,
.coupon-card:last-child {
       border-bottom: 0;
}

.promotion-card:hover,
.coupon-card:hover {
       background: var(--bg-hover, rgba(148, 163, 184, 0.035));
}

.promotion-main {
       display: flex;
       align-items: flex-start;
       gap: 13px;
       min-width: 0;
}

.promotion-symbol,
.coupon-symbol {
       display: grid;
       place-items: center;
       width: 43px;
       height: 43px;
       flex: 0 0 43px;
       color: #a78bfa;
       background: rgba(139, 92, 246, 0.12);
       border-radius: 11px;
}

.promotion-info {
       min-width: 0;
}

.promotion-title-row,
.coupon-code-row {
       display: flex;
       align-items: center;
       flex-wrap: wrap;
       gap: 8px;
}

.promotion-title-row h3 {
       margin: 0;
       font-size: 13px;
       font-weight: 750;
}

.promotion-info>p,
.coupon-info>p {
       margin: 6px 0 9px;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       line-height: 1.5;
}

.promotion-meta,
.coupon-meta {
       display: flex;
       align-items: center;
       flex-wrap: wrap;
       gap: 11px;
}

.promotion-meta span,
.coupon-meta span {
       display: inline-flex;
       align-items: center;
       gap: 5px;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.status-badge {
       display: inline-flex;
       align-items: center;
       padding: 4px 8px;
       border-radius: 20px;
       font-size: 9px;
       font-weight: 750;
       white-space: nowrap;
}

.status-active {
       color: #4ade80;
       background: rgba(34, 197, 94, 0.11);
}

.status-inactive {
       color: #94a3b8;
       background: rgba(148, 163, 184, 0.12);
}

.status-scheduled {
       color: #60a5fa;
       background: rgba(59, 130, 246, 0.12);
}

.status-expired {
       color: #fb923c;
       background: rgba(249, 115, 22, 0.12);
}

.promotion-discount {
       display: flex;
       flex-direction: column;
       align-items: center;
}

.promotion-discount strong {
       color: #a78bfa;
       font-size: 22px;
       font-weight: 800;
       white-space: nowrap;
}

.promotion-discount small {
       margin-top: 3px;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.promotion-usage {
       min-width: 0;
}

.usage-heading {
       display: flex;
       align-items: center;
       justify-content: space-between;
       gap: 8px;
       margin-bottom: 9px;
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
}

.usage-heading strong {
       color: var(--text-primary, #e2e8f0);
       font-size: 10px;
}

.progress-track {
       width: 100%;
       height: 5px;
       overflow: hidden;
       background: rgba(148, 163, 184, 0.14);
       border-radius: 10px;
}

.progress-value {
       height: 100%;
       background: #8b5cf6;
       border-radius: inherit;
       transition: width 0.25s ease;
}

.promotion-actions,
.coupon-actions {
       display: flex;
       align-items: center;
       gap: 5px;
}

.icon-button {
       display: grid;
       place-items: center;
       width: 33px;
       height: 33px;
       border: 1px solid transparent;
       background: transparent;
       color: var(--text-secondary, #94a3b8);
       border-radius: 7px;
       cursor: pointer;
       transition: 0.2s ease;
}

.icon-button:hover {
       color: var(--text-primary, #fff);
       background: rgba(148, 163, 184, 0.1);
       border-color: var(--border-color, #273449);
}

.icon-button.danger:hover {
       color: #f87171;
       background: rgba(239, 68, 68, 0.1);
}

.coupon-card {
       display: flex;
       align-items: center;
       gap: 14px;
       padding: 17px 20px;
       border-bottom: 1px solid var(--border-color, #273449);
}

.coupon-symbol {
       color: #60a5fa;
       background: rgba(59, 130, 246, 0.12);
}

.coupon-info {
       flex: 1;
       min-width: 0;
}

.coupon-code-row strong {
       font-size: 14px;
       letter-spacing: 0.7px;
}

.loading-state,
.empty-state {
       display: flex;
       flex-direction: column;
       align-items: center;
       justify-content: center;
       padding: 55px 20px;
       color: var(--text-secondary, #94a3b8);
       gap: 10px;
}

.loading-state {
       flex-direction: row;
       font-size: 12px;
}

.empty-icon {
       display: grid;
       place-items: center;
       width: 60px;
       height: 60px;
       margin-bottom: 5px;
       color: var(--text-secondary, #94a3b8);
       background: rgba(148, 163, 184, 0.09);
       border-radius: 17px;
}

.empty-state h3 {
       margin: 0;
       color: var(--text-primary, #e2e8f0);
       font-size: 14px;
}

.empty-state p {
       margin: 0 0 8px;
       font-size: 11px;
       text-align: center;
}

.modal-overlay {
       position: fixed;
       inset: 0;
       z-index: 1000;
       display: flex;
       align-items: center;
       justify-content: center;
       padding: 20px;
       overflow-y: auto;
       background: rgba(2, 6, 23, 0.75);
       backdrop-filter: blur(5px);
}

.modal {
       width: 100%;
       max-width: 510px;
       max-height: calc(100vh - 40px);
       overflow-y: auto;
       background: var(--bg-card, #151e2d);
       border: 1px solid var(--border-color, #334155);
       border-radius: 15px;
       box-shadow: 0 25px 80px rgba(0, 0, 0, 0.4);
}

.modal-large {
       max-width: 650px;
}

.modal-header {
       display: flex;
       align-items: flex-start;
       justify-content: space-between;
       gap: 15px;
       padding: 23px 24px 18px;
       border-bottom: 1px solid var(--border-color, #273449);
}

.modal-header h2 {
       margin: 0;
       font-size: 19px;
       font-weight: 750;
}

.modal-header p {
       margin: 6px 0 0;
       color: var(--text-secondary, #94a3b8);
       font-size: 11px;
       line-height: 1.5;
}

.modal-header p strong {
       color: var(--text-primary, #e2e8f0);
}

.close-button {
       display: grid;
       place-items: center;
       width: 34px;
       height: 34px;
       flex: 0 0 34px;
       border: 1px solid var(--border-color, #334155);
       background: transparent;
       color: var(--text-secondary, #94a3b8);
       border-radius: 8px;
       cursor: pointer;
}

.close-button:hover {
       color: var(--text-primary, #fff);
       background: rgba(148, 163, 184, 0.1);
}

.modal-form {
       display: flex;
       flex-direction: column;
       gap: 16px;
       padding: 22px 24px 24px;
}

.form-group {
       display: flex;
       flex-direction: column;
       gap: 7px;
       min-width: 0;
}

.form-group label {
       color: var(--text-primary, #e2e8f0);
       font-size: 11px;
       font-weight: 700;
}

.form-group input,
.form-group select,
.form-group textarea {
       width: 100%;
       min-width: 0;
       padding: 11px 12px;
       color: var(--text-primary, #f1f5f9);
       background: var(--bg-input, #101827);
       border: 1px solid var(--border-color, #334155);
       border-radius: 8px;
       outline: 0;
       font-family: inherit;
       font-size: 12px;
       transition: border-color 0.2s ease;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
       border-color: var(--primary, #3b82f6);
}

.form-group select option {
       background: #172235;
}

.form-group textarea {
       resize: vertical;
}

.form-group small {
       color: var(--text-secondary, #94a3b8);
       font-size: 10px;
       line-height: 1.5;
}

.form-grid {
       display: grid;
       grid-template-columns: repeat(2, minmax(0, 1fr));
       gap: 13px;
}

.form-hint {
       display: flex;
       align-items: flex-start;
       gap: 9px;
       padding: 12px;
       color: var(--text-secondary, #94a3b8);
       background: rgba(59, 130, 246, 0.07);
       border: 1px solid rgba(59, 130, 246, 0.16);
       border-radius: 9px;
       font-size: 10px;
       line-height: 1.6;
}

.form-hint svg {
       flex: 0 0 auto;
       color: #60a5fa;
       margin-top: 1px;
}

.modal-footer {
       display: flex;
       justify-content: flex-end;
       gap: 9px;
       padding-top: 5px;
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
       .stats-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
       }

       .promotion-card {
              grid-template-columns: minmax(0, 1fr) auto;
       }

       .promotion-discount {
              grid-column: 2;
              grid-row: 1;
       }

       .promotion-usage {
              grid-column: 1;
       }

       .promotion-actions {
              grid-column: 2;
              grid-row: 2;
              justify-content: flex-end;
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

       .header-actions .btn {
              flex: 1;
       }

       .tabs-header {
              align-items: flex-start;
              flex-direction: column;
              padding: 0 15px 13px;
       }

       .tabs {
              width: 100%;
              gap: 20px;
       }

       .tabs button {
              padding: 15px 0;
       }

       .btn-discount {
              width: 100%;
       }

       .filters {
              flex-wrap: wrap;
              padding: 14px;
       }

       .search-box {
              flex-basis: 100%;
              max-width: none;
       }

       .select-box {
              flex: 1;
              min-width: 0;
       }

       .promotion-card {
              grid-template-columns: minmax(0, 1fr) auto;
              gap: 14px 10px;
              padding: 16px;
       }

       .promotion-main {
              grid-column: 1 / -1;
       }

       .promotion-discount {
              grid-column: 1;
              grid-row: 2;
              align-items: flex-start;
       }

       .promotion-usage {
              grid-column: 1 / -1;
              grid-row: 3;
       }

       .promotion-actions {
              grid-column: 2;
              grid-row: 2;
       }

       .promotion-meta {
              gap: 8px;
       }

       .coupon-card {
              padding: 15px;
       }

       .form-grid {
              grid-template-columns: 1fr;
       }

       .modal-overlay {
              align-items: flex-start;
              padding: 10px;
       }

       .modal {
              max-height: calc(100vh - 20px);
       }

       .modal-header,
       .modal-form {
              padding-left: 17px;
              padding-right: 17px;
       }
}

@media (max-width: 420px) {
       .stats-grid {
              grid-template-columns: 1fr 1fr;
              gap: 9px;
       }

       .stat-card {
              align-items: flex-start;
              flex-direction: column;
              gap: 9px;
              padding: 13px;
       }

       .stat-card strong {
              font-size: 20px;
       }

       .stat-card small {
              line-height: 1.4;
       }

       .page-header h1 {
              font-size: 24px;
       }

       .modal-footer {
              flex-direction: column-reverse;
       }

       .modal-footer .btn {
              width: 100%;
       }
}
</style>
