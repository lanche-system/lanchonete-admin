<script setup>
import { computed } from 'vue'
import { ChevronDown, TrendingUp, TrendingDown } from 'lucide-vue-next'

const props = defineProps({
       transactions: {
              type: Array,
              default: () => []
       },
       period: {
              type: String,
              default: '7 dias'
       },
       loading: Boolean
})

const emit = defineEmits(['change-period'])

const periods = ['7 dias', '30 dias', '90 dias', '12 meses']

const currency = value => new Intl.NumberFormat('pt-BR', {
       style: 'currency',
       currency: 'BRL'
}).format(Number(value || 0))

function startOfDay(date) {
       const result = new Date(date)
       result.setHours(0, 0, 0, 0)
       return result
}

function addDays(date, days) {
       const result = new Date(date)
       result.setDate(result.getDate() + days)
       return result
}

function dateKey(date) {
       const year = date.getFullYear()
       const month = String(date.getMonth() + 1).padStart(2, '0')
       const day = String(date.getDate()).padStart(2, '0')

       return `${year}-${month}-${day}`
}

function getBucketLabel(date, monthly) {
       if (monthly) {
              return new Intl.DateTimeFormat('pt-BR', {
                     month: 'short',
                     year: '2-digit'
              }).format(date)
       }

       return new Intl.DateTimeFormat('pt-BR', {
              day: '2-digit',
              month: '2-digit'
       }).format(date)
}

function getTransactionDate(transaction) {
       return transaction.paidAt
              ? new Date(transaction.paidAt)
              : null
}

const chartData = computed(() => {
       const today = startOfDay(new Date())
       const monthly = props.period === '12 meses'

       const days = props.period === '90 dias'
              ? 90
              : props.period === '30 dias'
                     ? 30
                     : 7

       const interval = props.period === '90 dias'
              ? 7
              : props.period === '30 dias'
                     ? 3
                     : 1

       const buckets = []

       if (monthly) {
              const firstMonth = new Date(
                     today.getFullYear(),
                     today.getMonth() - 11,
                     1
              )

              for (let i = 0; i < 12; i++) {
                     const start = new Date(
                            firstMonth.getFullYear(),
                            firstMonth.getMonth() + i,
                            1
                     )

                     const end = new Date(
                            start.getFullYear(),
                            start.getMonth() + 1,
                            0,
                            23,
                            59,
                            59,
                            999
                     )

                     buckets.push({
                            key: `${start.getFullYear()}-${start.getMonth()}`,
                            start,
                            end,
                            label: getBucketLabel(start, true),
                            income: 0,
                            refunds: 0
                     })
              }
       } else {
              const firstDay = addDays(today, -(days - 1))

              for (let offset = 0; offset < days; offset += interval) {
                     const start = addDays(firstDay, offset)

                     const end = addDays(
                            start,
                            Math.min(interval - 1, days - offset - 1)
                     )

                     end.setHours(23, 59, 59, 999)

                     buckets.push({
                            key: dateKey(start),
                            start,
                            end,
                            label: getBucketLabel(start, false),
                            income: 0,
                            refunds: 0
                     })
              }
       }

       for (const transaction of props.transactions) {
              const date = getTransactionDate(transaction)

              if (!date || Number.isNaN(date.getTime())) continue

              const bucket = buckets.find(item => {
                     return date >= item.start && date <= item.end
              })

              if (!bucket) continue

              const amount = Number(transaction.amount || 0)

              if (transaction.type === 'INCOME') {
                     bucket.income += amount
              }

              if (
                     transaction.type === 'EXPENSE' &&
                     transaction.category === 'ESTORNO DE VENDA'
              ) {
                     bucket.refunds += amount
              }
       }

       return buckets
})

const totalIncome = computed(() =>
       props.transactions
              .filter(item => item.type === 'INCOME')
              .reduce((sum, item) => sum + Number(item.amount || 0), 0)
)

const totalRefunds = computed(() =>
       props.transactions
              .filter(item =>
                     item.type === 'EXPENSE' &&
                     item.category === 'ESTORNO DE VENDA'
              )
              .reduce((sum, item) => sum + Number(item.amount || 0), 0)
)

const totalRevenue = computed(() =>
       totalIncome.value - totalRefunds.value
)

const maxValue = computed(() =>
       Math.max(...chartData.value.map(item => item.income), 1)
)

const bars = computed(() =>
       chartData.value.map(item => ({
              ...item,
              height: item.income > 0
                     ? Math.max((item.income / maxValue.value) * 100, 4)
                     : 0
       }))
)

const hasFinancialData = computed(() =>
       totalIncome.value > 0 || totalRefunds.value > 0
)

function selectNextPeriod() {
       const index = periods.indexOf(props.period)

       emit(
              'change-period',
              periods[(index + 1) % periods.length]
       )
}
</script>

<template>
       <section class="glass-card sales-card">
              <div class="panel-heading">
                     <div>
                            <span class="eyebrow">DESEMPENHO</span>
                            <h2>Visão de vendas</h2>
                            <p>Acompanhe receitas recebidas e estornos.</p>
                     </div>

                     <button class="period-select" type="button" @click="selectNextPeriod">
                            {{ period }}
                            <ChevronDown :size="15" />
                     </button>
              </div>

              <div class="sales-summary">
                     <div>
                            <span>Faturamento líquido</span>

                            <strong>
                                   {{ loading ? 'Carregando...' : currency(totalRevenue) }}
                            </strong>
                     </div>

                     <div class="sales-comparison">
                            <TrendingUp :size="16" />
                            {{ transactions.length }} lançamento(s) financeiro(s)
                     </div>
              </div>

              <div class="sales-financial-details">
                     <div>
                            <span>Receitas recebidas</span>
                            <strong>{{ loading ? '...' : currency(totalIncome) }}</strong>
                     </div>

                     <div>
                            <span>Estornos</span>
                            <strong class="refund-value">
                                   {{ loading ? '...' : currency(totalRefunds) }}
                            </strong>
                     </div>
              </div>

              <div class="chart-area chart-area--bars">
                     <div class="chart-content">
                            <div class="chart-grid">
                                   <span v-for="n in 5" :key="n"></span>
                            </div>

                            <div v-if="loading" class="chart-empty">
                                   <strong>Carregando dados...</strong>
                            </div>

                            <div v-else-if="!hasFinancialData" class="chart-empty">
                                   <div class="chart-empty__icon">
                                          <TrendingUp :size="24" />
                                   </div>

                                   <strong>Sem movimentações no período</strong>

                                   <span>
                                          As receitas e os estornos aparecerão aqui.
                                   </span>
                            </div>

                            <div v-else class="chart-bars">
                                   <div v-for="bar in bars" :key="bar.key" class="chart-bar-column">
                                          <div class="chart-bar-track">
                                                 <div class="chart-bar" :style="{ height: `${bar.height}%` }"
                                                        :title="`${bar.label}: ${currency(bar.income)}`"></div>
                                          </div>

                                          <span>{{ bar.label }}</span>
                                   </div>
                            </div>
                     </div>
              </div>

              <div class="chart-footer">
                     <span>Receitas recebidas por período</span>
                     <span>Fonte: LancheSystem API</span>
              </div>
       </section>
</template>
