<script setup>
import {
       Package,
       ClipboardList,
       Wallet
} from 'lucide-vue-next'

defineProps({
       title: String,
       subtitle: String,
       type: {
              type: String,
              default: 'orders'
       },
       orders: {
              type: Array,
              default: () => []
       },
       stockItems: {
              type: Array,
              default: () => []
       },
       cashSession: {
              type: Object,
              default: null
       },
       cashExpected: {
              type: Number,
              default: 0
       }
})

const currency = value => new Intl.NumberFormat('pt-BR', {
       style: 'currency',
       currency: 'BRL'
}).format(Number(value || 0))

const statusLabels = {
       PENDING: 'Pendente',
       CONFIRMED: 'Confirmado',
       PREPARING: 'Preparando',
       READY: 'Pronto',
       OUT_FOR_DELIVERY: 'Saiu para entrega',
       COMPLETED: 'Concluído',
       CANCELLED: 'Cancelado'
}
</script>

<template>
       <section class="glass-card dashboard-panel">
              <div class="panel-heading">
                     <div>
                            <h2>{{ title }}</h2>
                            <p>{{ subtitle }}</p>
                     </div>
              </div>

              <!-- PEDIDOS -->
              <div v-if="type === 'orders'" class="dashboard-list">
                     <div v-for="order in orders" :key="order.id" class="dashboard-list-item">
                            <div class="dashboard-list-icon">
                                   <ClipboardList :size="17" />
                            </div>

                            <div class="dashboard-list-content">
                                   <strong>Pedido #{{ order.orderNumber }}</strong>
                                   <span>
                                          {{ order.customer?.name || 'Cliente não identificado' }}
                                   </span>
                            </div>

                            <div class="dashboard-list-info">
                                   <strong>{{ currency(order.total) }}</strong>

                                   <span :class="`order-status status-${order.status?.toLowerCase()}`">
                                          {{ statusLabels[order.status] || order.status }}
                                   </span>
                            </div>
                     </div>

                     <div v-if="!orders.length" class="empty-panel">
                            <div class="empty-panel__icon">
                                   <ClipboardList :size="22" />
                            </div>

                            <strong>Nenhum pedido recebido hoje</strong>
                            <span>Os novos pedidos aparecerão aqui.</span>
                     </div>
              </div>

              <!-- ESTOQUE -->
              <div v-else-if="type === 'stock'" class="dashboard-list">
                     <div v-for="item in stockItems" :key="item.id" class="dashboard-list-item">
                            <div class="dashboard-list-icon stock-warning-icon">
                                   <Package :size="17" />
                            </div>

                            <div class="dashboard-list-content">
                                   <strong>
                                          {{ item.product?.name
                                                 || item.variant?.name
                                                 || item.ingredient?.name
                                                 || 'Item de estoque' }}
                                   </strong>

                                   <span>
                                          Mínimo necessário:
                                          {{ item.minimumQuantity }}
                                   </span>
                            </div>

                            <div class="dashboard-list-info">
                                   <strong>
                                          {{ Number(item.availableQuantity || 0) }}
                                   </strong>

                                   <span class="order-status status-pending">
                                          Disponível
                                   </span>
                            </div>
                     </div>

                     <div v-if="!stockItems.length" class="empty-panel">
                            <div class="empty-panel__icon">
                                   <Package :size="22" />
                            </div>

                            <strong>Estoque em dia</strong>
                            <span>Nenhum item abaixo do estoque mínimo.</span>
                     </div>
              </div>

              <!-- CAIXA -->
              <div v-else class="operation-summary">
                     <div class="operation-summary-icon">
                            <Wallet :size="20" />
                     </div>

                     <div class="operation-summary-content">
                            <span>Status do caixa</span>

                            <strong>
                                   {{ cashSession ? 'Caixa aberto' : 'Caixa fechado' }}
                            </strong>
                     </div>

                     <span class="cash-status-dot" :class="{ 'cash-status-dot--open': cashSession }"></span>

                     <div class="operation-summary-balance">
                            <span>Saldo esperado</span>
                            <strong>{{ currency(cashExpected) }}</strong>
                     </div>

                     <div v-if="cashSession?.openedBy" class="operation-summary-user">
                            Aberto por {{ cashSession.openedBy.name }}
                     </div>

                     <div v-else class="operation-summary-user">
                            Abra o caixa para iniciar as operações.
                     </div>
              </div>
       </section>
</template>
