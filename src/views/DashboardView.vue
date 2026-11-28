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
const pendingOrders = ref([])
const lowStockItems = ref([])
const cashSession = ref(null)
const transactions = ref([])

const period = ref('7 dias')

const currentDate = new Intl.DateTimeFormat('pt-BR', {
       weekday: 'long',
       day: '2-digit',
       month: 'long',
       year: 'numeric'
}).format(new Date())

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
              api.get('/orders', {
                     params: {
                            startDate: startToday.toISOString(),
                            endDate: endToday.toISOString(),
                            page: 1,
                            limit: 100
                     }
              }),

              api.get('/orders', {
                     params: {
                            status: 'PENDING',
                            page: 1,
                            limit: 100
                     }
              }),

              api.get('/cash/current'),

              api.get('/inventory', {
                     params: {
                            lowStock: true,
                            page: 1,
                            limit: 5
                     }
              }),

              api.get('/finance/transactions', {
                     params: {
                            type: 'INCOME',
                            status: 'PAID',
                            startDate: toLocalDateString(start),
                            endDate: toLocalDateString(end)
                     }
              })
       ])

       const [ordersResult, pendingResult, cashResult, stockResult, financeResult] = requests

       if (ordersResult.status === 'fulfilled') {
              todayOrders.value = ordersResult.value.data.data || []
       } else {
              todayOrders.value = []
       }

       if (pendingResult.status === 'fulfilled') {
              pendingOrders.value = pendingResult.value.data.data || []
       } else {
              pendingOrders.value = []
       }

       if (cashResult.status === 'fulfilled') {
              cashSession.value = cashResult.value.data.data || null
       } else {
              cashSession.value = null
       }

       if (stockResult.status === 'fulfilled') {
              lowStockItems.value = stockResult.value.data.data || []
       } else {
              lowStockItems.value = []
       }

       if (financeResult.status === 'fulfilled') {
              transactions.value = financeResult.value.data.data || []
       } else {
              transactions.value = []
       }

       const failedRequests = requests.filter(item => item.status === 'rejected')
       if (failedRequests.length) {
              errorMessage.value = 'Algumas informações não puderam ser carregadas. Verifique suas permissões ou tente atualizar.'
       }

       loading.value = false
       refreshing.value = false
}

const todayRevenue = computed(() => {
       return transactions.value.reduce((total, transaction) => {
              return total + Number(transaction.amount || 0)
       }, 0)
})

const cashExpected = computed(() => {
       return Number(cashSession.value?.summary?.expectedAmount || 0)
})

const metrics = computed(() => [
       {
              label: 'Faturamento no período',
              value: currency(todayRevenue.value),
              description: 'Entradas financeiras pagas',
              icon: Wallet,
              tone: 'blue'
       },
       {
              label: 'Pedidos hoje',
              value: String(todayOrders.value.length),
              description: 'Pedidos registrados hoje',
              icon: ShoppingBag,
              tone: 'purple'
       },
       {
              label: 'Pedidos pendentes',
              value: String(pendingOrders.value.length),
              description: 'Aguardando confirmação',
              icon: Clock3,
              tone: 'orange'
       },
       {
              label: 'Estoque baixo',
              value: String(lowStockItems.value.length),
              description: 'Itens abaixo do mínimo',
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

                            <h2>Bom dia! <span>Vamos trabalhar?</span></h2>
                            <p>Veja o que está acontecendo na sua lanchonete.</p>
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

                     <DashboardPanel title="Resumo da operação" subtitle="Acompanhamento da loja" type="operation"
                            :cash-session="cashSession" :cash-expected="cashExpected" />
              </section>

              <section class="dashboard-bottom-grid">
                     <DashboardPanel title="Pedidos recentes" subtitle="Últimos pedidos recebidos" type="orders"
                            :orders="todayOrders.slice(0, 5)" />

                     <DashboardPanel title="Atenção ao estoque" subtitle="Produtos que precisam de atenção" type="stock"
                            :stock-items="lowStockItems" />
              </section>

              <footer class="dashboard-footer">
                     <span>LancheSystem <strong>Admin</strong></span>
                     <span>Plataforma de gestão da lanchonete</span>
              </footer>
       </div>
</template>
