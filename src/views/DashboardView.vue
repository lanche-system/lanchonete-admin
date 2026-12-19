<script setup>
import { ref, computed, onMounted } from 'vue'
import {
       Wallet,
       ShoppingBag,
       Clock3,
       Package,
       CalendarDays,
       RefreshCw
} from 'lucide-vue-next'

import api from '../services/api'
import MetricCard from '../components/dashboard/MetricCard.vue'
import SalesChart from '../components/dashboard/SalesChart.vue'
import DashboardPanel from '../components/dashboard/DashboardPanel.vue'

const loading = ref(true)
const refreshing = ref(false)
const errorMessage = ref('')

const todayOrders = ref([])
const todayOrdersTotal = ref(0)

const pendingOrders = ref([])
const pendingOrdersTotal = ref(0)

const lowStockItems = ref([])
const lowStockTotal = ref(0)

const cashSession = ref(null)
const transactions = ref([])

const period = ref('7 dias')

const currentDate = new Intl.DateTimeFormat('pt-BR', {
       weekday: 'long',
       day: '2-digit',
       month: 'long',
       year: 'numeric'
}).format(new Date())

const greeting = computed(() => {
       const hour = new Date().getHours()

       if (hour >= 5 && hour < 12) return 'Bom dia!'
       if (hour >= 12 && hour < 18) return 'Boa tarde!'

       return 'Boa noite!'
})

const currency = value => new Intl.NumberFormat('pt-BR', {
       style: 'currency',
       currency: 'BRL'
}).format(Number(value || 0))

function getDateRange(selectedPeriod) {
       const end = new Date()
       const start = new Date(end)

       if (selectedPeriod === '12 meses') {
              start.setMonth(start.getMonth() - 11)
              start.setDate(1)
       } else {
              const days = selectedPeriod === '30 dias'
                     ? 30
                     : selectedPeriod === '90 dias'
                            ? 90
                            : 7

              start.setDate(start.getDate() - (days - 1))
       }

       start.setHours(0, 0, 0, 0)
       end.setHours(23, 59, 59, 999)

       return { start, end }
}

function toLocalDateString(date) {
       const year = date.getFullYear()
       const month = String(date.getMonth() + 1).padStart(2, '0')
       const day = String(date.getDate()).padStart(2, '0')

       return `${year}-${month}-${day}`
}

function getResponseItems(response) {
       const items = response?.data?.data

       return Array.isArray(items) ? items : []
}

function getResponsePagination(response) {
       return response?.data?.pagination
              || response?.data?.meta?.pagination
              || response?.data?.meta
              || {}
}

function getResponseTotal(response, fallback = 0) {
       const pagination = getResponsePagination(response)

       const total = Number(
              pagination.total
              ?? pagination.totalItems
              ?? response?.data?.total
              ?? fallback
       )

       return Number.isFinite(total) ? total : fallback
}

async function loadFirstPage(url, params = {}) {
       const response = await api.get(url, {
              params: {
                     ...params,
                     page: 1
              }
       })

       return {
              items: getResponseItems(response),
              total: getResponseTotal(
                     response,
                     getResponseItems(response).length
              )
       }
}

async function loadAllPages(url, params = {}, limit = 100) {
       const firstResponse = await api.get(url, {
              params: {
                     ...params,
                     page: 1,
                     limit
              }
       })

       const firstItems = getResponseItems(firstResponse)
       const total = getResponseTotal(firstResponse, firstItems.length)

       const pagination = getResponsePagination(firstResponse)

       const totalPages = Number(
              pagination.totalPages
              ?? pagination.pages
              ?? Math.ceil(total / limit)
              ?? 1
       )

       if (!Number.isFinite(totalPages) || totalPages <= 1) {
              return firstItems
       }

       const remainingPages = await Promise.all(
              Array.from(
                     { length: Math.min(totalPages - 1, 99) },
                     (_, index) => api.get(url, {
                            params: {
                                   ...params,
                                   page: index + 2,
                                   limit
                            }
                     })
              )
       )

       return [
              ...firstItems,
              ...remainingPages.flatMap(getResponseItems)
       ]
}

async function loadDashboard() {
       refreshing.value = true
       errorMessage.value = ''

       const now = new Date()

       const startToday = new Date(now)
       startToday.setHours(0, 0, 0, 0)

       const endToday = new Date(now)
       endToday.setHours(23, 59, 59, 999)

       const { start, end } = getDateRange(period.value)

       const requests = await Promise.allSettled([
              loadFirstPage('/orders', {
                     startDate: startToday.toISOString(),
                     endDate: endToday.toISOString(),
                     limit: 100
              }),

              loadFirstPage('/orders', {
                     status: 'PENDING',
                     limit: 100
              }),

              api.get('/cash/current'),

              loadFirstPage('/inventory', {
                     lowStock: true,
                     limit: 5
              }),

              loadAllPages('/finance/transactions', {
                     type: 'INCOME',
                     status: 'PAID',
                     startDate: toLocalDateString(start),
                     endDate: toLocalDateString(end)
              }),

              loadAllPages('/finance/transactions', {
                     type: 'EXPENSE',
                     status: 'PAID',
                     category: 'ESTORNO DE VENDA',
                     startDate: toLocalDateString(start),
                     endDate: toLocalDateString(end)
              })
       ])

       const [
              ordersResult,
              pendingResult,
              cashResult,
              stockResult,
              incomeResult,
              refundResult
       ] = requests

       if (ordersResult.status === 'fulfilled') {
              todayOrders.value = ordersResult.value.items
              todayOrdersTotal.value = ordersResult.value.total
       } else {
              todayOrders.value = []
              todayOrdersTotal.value = 0
       }

       if (pendingResult.status === 'fulfilled') {
              pendingOrders.value = pendingResult.value.items
              pendingOrdersTotal.value = pendingResult.value.total
       } else {
              pendingOrders.value = []
              pendingOrdersTotal.value = 0
       }

       if (cashResult.status === 'fulfilled') {
              cashSession.value = cashResult.value.data.data || null
       } else {
              cashSession.value = null
       }

       if (stockResult.status === 'fulfilled') {
              lowStockItems.value = stockResult.value.items
              lowStockTotal.value = stockResult.value.total
       } else {
              lowStockItems.value = []
              lowStockTotal.value = 0
       }

       const incomeTransactions = incomeResult.status === 'fulfilled'
              ? incomeResult.value
              : []

       const refundTransactions = refundResult.status === 'fulfilled'
              ? refundResult.value
              : []

       transactions.value = [
              ...incomeTransactions,
              ...refundTransactions
       ]

       const failedRequests = requests.filter(
              item => item.status === 'rejected'
       )

       if (failedRequests.length) {
              errorMessage.value =
                     'Algumas informações não puderam ser carregadas. Verifique suas permissões ou tente atualizar.'
       }

       loading.value = false
       refreshing.value = false
}

const periodRevenue = computed(() => {
       return transactions.value.reduce((total, transaction) => {
              const amount = Number(transaction.amount || 0)

              if (transaction.type === 'INCOME') {
                     return total + amount
              }

              if (
                     transaction.type === 'EXPENSE' &&
                     transaction.category === 'ESTORNO DE VENDA'
              ) {
                     return total - amount
              }

              return total
       }, 0)
})

const cashExpected = computed(() => {
       return Number(cashSession.value?.summary?.expectedAmount || 0)
})

const metrics = computed(() => [
       {
              label: 'Faturamento no período',
              value: currency(periodRevenue.value),
              description: `Receitas pagas nos últimos ${period.value}`,
              icon: Wallet,
              tone: 'blue'
       },
       {
              label: 'Pedidos hoje',
              value: String(todayOrdersTotal.value),
              description: 'Total de pedidos registrados hoje',
              icon: ShoppingBag,
              tone: 'purple'
       },
       {
              label: 'Aguardando confirmação',
              value: String(pendingOrdersTotal.value),
              description: 'Pedidos com status pendente',
              icon: Clock3,
              tone: 'orange'
       },
       {
              label: 'Produtos com estoque baixo',
              value: String(lowStockTotal.value),
              description: 'Produtos abaixo do estoque mínimo',
              icon: Package,
              tone: 'green'
       }
])

async function changePeriod(value) {
       period.value = value
       await loadDashboard()
}

onMounted(loadDashboard)
</script>

<template>
       <div class="dashboard-view">
              <div class="dashboard-welcome">
                     <div>
                            <div class="eyebrow welcome-eyebrow">
                                   <span class="status-dot"></span>
                                   VISÃO GERAL DA OPERAÇÃO
                            </div>

                            <h2>
                                   {{ greeting }}
                                   <span>Vamos trabalhar?</span>
                            </h2>

                            <p>
                                   Acompanhe os resultados e a situação atual da sua lanchonete.
                            </p>
                     </div>

                     <div class="dashboard-actions">
                            <div class="date-chip">
                                   <CalendarDays :size="17" />
                                   {{ currentDate }}
                            </div>

                            <button class="dashboard-refresh" :disabled="refreshing" @click="loadDashboard"
                                   title="Atualizar dados">
                                   <RefreshCw :size="17" :class="{ spinning: refreshing }" />
                            </button>
                     </div>
              </div>

              <div v-if="errorMessage" class="dashboard-alert">
                     {{ errorMessage }}
              </div>

              <section class="metrics-grid">
                     <MetricCard v-for="metric in metrics" :key="metric.label" v-bind="metric" :loading="loading" />
              </section>

              <section class="dashboard-main-grid">
                     <SalesChart :transactions="transactions" :period="period" :loading="loading"
                            @change-period="changePeriod" />

                     <DashboardPanel title="Resumo da operação" subtitle="Situação atual do caixa e da loja"
                            type="operation" :cash-session="cashSession" :cash-expected="cashExpected" />
              </section>

              <section class="dashboard-bottom-grid">
                     <DashboardPanel title="Pedidos recentes" subtitle="Últimos pedidos recebidos hoje" type="orders"
                            :orders="todayOrders.slice(0, 5)" />

                     <DashboardPanel title="Atenção ao estoque" subtitle="Produtos que precisam de reposição"
                            type="stock" :stock-items="lowStockItems" />
              </section>

              <footer class="dashboard-footer">
                     <span>LancheSystem <strong>Admin</strong></span>
                     <span>Plataforma de gestão da lanchonete</span>
              </footer>
       </div>
</template>
