<script setup>
import { ref } from 'vue'
import { ChevronDown, TrendingUp } from 'lucide-vue-next'

const period = ref('7 dias')

const periods = ['7 dias', '30 dias', '90 dias', '12 meses']
</script>

<template>
       <section class="glass-card sales-card">
              <div class="panel-heading">
                     <div>
                            <span class="eyebrow">DESEMPENHO</span>
                            <h2>Visão de vendas</h2>
                            <p>Acompanhe a evolução do faturamento.</p>
                     </div>

                     <button class="period-select"
                            @click="period = periods[(periods.indexOf(period) + 1) % periods.length]">
                            {{ period }}
                            <ChevronDown :size="15" />
                     </button>
              </div>

              <div class="sales-summary">
                     <div>
                            <span>Faturamento no período</span>
                            <strong>--</strong>
                     </div>

                     <div class="sales-comparison">
                            <TrendingUp :size="16" />
                            Aguardando dados
                     </div>
              </div>

              <div class="chart-area">
                     <div class="chart-y-labels">
                            <span>--</span>
                            <span>--</span>
                            <span>--</span>
                            <span>--</span>
                            <span>R$ 0</span>
                     </div>

                     <div class="chart-content">
                            <div class="chart-grid">
                                   <span v-for="n in 5" :key="n"></span>
                            </div>

                            <div class="chart-empty">
                                   <div class="chart-empty__icon">
                                          <TrendingUp :size="24" />
                                   </div>
                                   <strong>Sem dados disponíveis</strong>
                                   <span>O gráfico será preenchido após a integração com a API.</span>
                            </div>
                     </div>
              </div>

              <div class="chart-footer">
                     <span>Dados do período selecionado</span>
                     <span>Fonte: LancheSystem API</span>
              </div>
       </section>
</template>
