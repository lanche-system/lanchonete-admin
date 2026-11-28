<script setup>
import {
       Wallet,
       ShoppingBag,
       Clock3,
       Package,
       CalendarDays,
       ArrowUpRight
} from 'lucide-vue-next'

import MetricCard from '../components/dashboard/MetricCard.vue'
import SalesChart from '../components/dashboard/SalesChart.vue'
import DashboardPanel from '../components/dashboard/DashboardPanel.vue'

const metrics = [
       {
              label: 'Faturamento hoje',
              value: '--',
              description: 'Aguardando integração',
              icon: Wallet,
              tone: 'blue'
       },
       {
              label: 'Pedidos hoje',
              value: '--',
              description: 'Aguardando integração',
              icon: ShoppingBag,
              tone: 'purple'
       },
       {
              label: 'Pedidos pendentes',
              value: '--',
              description: 'Aguardando integração',
              icon: Clock3,
              tone: 'orange'
       },
       {
              label: 'Estoque baixo',
              value: '--',
              description: 'Aguardando integração',
              icon: Package,
              tone: 'green'
       }
]

const currentDate = new Intl.DateTimeFormat('pt-BR', {
       weekday: 'long',
       day: '2-digit',
       month: 'long',
       year: 'numeric'
}).format(new Date())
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

                     <div class="date-chip">
                            <CalendarDays :size="17" />
                            {{ currentDate }}
                     </div>
              </div>

              <section class="metrics-grid">
                     <MetricCard v-for="metric in metrics" :key="metric.label" v-bind="metric" />
              </section>

              <section class="dashboard-main-grid">
                     <SalesChart />

                     <DashboardPanel title="Resumo da operação" subtitle="Acompanhamento da loja" type="operation" />
              </section>

              <section class="dashboard-bottom-grid">
                     <DashboardPanel title="Pedidos recentes" subtitle="Últimos pedidos recebidos" type="orders" />

                     <DashboardPanel title="Atenção ao estoque" subtitle="Produtos que precisam de atenção"
                            type="stock" />
              </section>

              <footer class="dashboard-footer">
                     <span>LancheSystem <strong>Admin</strong></span>
                     <span>Plataforma de gestão da lanchonete</span>
              </footer>
       </div>
</template>
