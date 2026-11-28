<script setup>
import { computed } from 'vue'
import { ChevronDown, TrendingUp } from 'lucide-vue-next'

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

const chartData = computed(() => {
       const now = new Date()
       const monthly = props.period === '12 meses'
       const count = monthly
              ? 12
              : props.period === '90 dias'
                     ? 12
                     : props.period === '30 dias'
                            ? 10
                            : 7

       const buckets = []

       for (let i = count - 1; i >= 0; i--) {
              const date = new Date(now)

              if (monthly) {
                     date.setDate(1)
                     date.setMonth(date.getMonth() - i)
              } else {
                     const daysPerBucket = props.period === '90 dias' ? 7 : props.period === '30 dias' ? 3 : 1
                     date.setDate(date.getDate() - (i * daysPerBucket))
              }

              const key = monthly
                     ? `${date.getFullYear()}-${date.getMonth()}`
                     : date.toDateString()

              buckets.push({
                     key,
                     label: monthly
                            ? new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date)
                            : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(date),
                     value: 0
              })
       }

       for (const transaction of props.transactions) {
              const date = new Date(transaction.paidAt || transaction.createdAt)
              if (Number.isNaN(date.getTime())) continue

              const key = monthly
                     ? `${date.getFullYear()}-${date.getMonth()}`
                     : (() => {
                            const bucketDate = new Date(date)
                            if (props.period === '90 dias') {
                                   const daysAgo = Math.floor((now - bucketDate) / 86400000)
                                   const bucketStart = Math.floor(daysAgo / 7) * 7
                                   bucketDate.setTime(now.getTime() - bucketStart * 86400000)
                            } else if (props.period === '30 dias') {
                                   const daysAgo = Math.floor((now - bucketDate) / 86400000)
                                   const bucketStart = Math.floor(daysAgo / 3) * 3
                                   bucketDate.setTime(now.getTime() - bucketStart * 86400000)
                            }
                            return bucketDate.toDateString()
                     })()

              const bucket = buckets.find(item => item.key === key)
              if (bucket) bucket.value += Number(transaction.amount || 0)
       }

       return buckets
})

const totalRevenue = computed(() =>
       chartData.value.reduce((sum, item) => sum + item.value, 0)
)

const maxValue = computed(() =>
       Math.max(...chartData.value.map(item => item.value), 1)
)

const bars = computed(() =>
       chartData.value.map(item => ({
              ...item,
              height: Math.max((item.value / maxValue.value) * 100, item.value > 0 ? 4 : 0)
       }))
)

function selectNextPeriod() {
       const index = periods.indexOf(props.period)
       emit('change-period', periods[(index + 1) % periods.length])
}
</script>

<template>
       <section class="glass-card sales-card">
              <div class="panel-heading">
                     <div>
                            <span class="eyebrow">DESEMPENHO</span>
                            <h2>Visão de vendas</h2>
                            <p>Acompanhe a evolução do faturamento.</p>
                     </div>

                     <button class="period-select" @click="selectNextPeriod">
                            {{ period }}
                            <ChevronDown :size="15" />
                     </button>
              </div>

              <div class="sales-summary">
                     <div>
                            <span>Faturamento no período</span>
                            <strong>{{ loading ? 'Carregando...' : currency(totalRevenue) }}</strong>
                     </div>

                     <div class="sales-comparison">
                            <TrendingUp :size="16" />
                            {{ transactions.length }} lançamento(s) pago(s)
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

                            <div v-else-if="!totalRevenue" class="chart-empty">
                                   <div class="chart-empty__icon">
                                          <TrendingUp :size="24" />
                                   </div>
                                   <strong>Sem vendas no período</strong>
                                   <span>As entradas financeiras pagas aparecerão aqui.</span>
                            </div>

                            <div v-else class="chart-bars">
                                   <div v-for="bar in bars" :key="bar.key" class="chart-bar-column">
                                          <div class="chart-bar-track">
                                                 <div class="chart-bar" :style="{ height: `${bar.height}%` }"
                                                        :title="`${bar.label}: ${currency(bar.value)}`"></div>
                                          </div>
                                          <span>{{ bar.label }}</span>
                                   </div>
                            </div>
                     </div>
              </div>

              <div class="chart-footer">
                     <span>Dados do período selecionado</span>
                     <span>Fonte: LancheSystem API</span>
              </div>
       </section>
</template>
