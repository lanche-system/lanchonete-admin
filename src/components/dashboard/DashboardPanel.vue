<script setup>
import { ArrowUpRight, Package, ClipboardList, Clock3 } from 'lucide-vue-next'

defineProps({
       title: String,
       subtitle: String,
       type: {
              type: String,
              default: 'orders'
       }
})
</script>

<template>
       <section class="glass-card dashboard-panel">
              <div class="panel-heading">
                     <div>
                            <h2>{{ title }}</h2>
                            <p>{{ subtitle }}</p>
                     </div>

                     <button class="panel-link">
                            Ver todos
                            <ArrowUpRight :size="15" />
                     </button>
              </div>

              <div v-if="type === 'orders'" class="empty-panel">
                     <div class="empty-panel__icon">
                            <ClipboardList :size="22" />
                     </div>
                     <strong>Nenhum pedido para exibir</strong>
                     <span>Os pedidos recentes aparecerão aqui.</span>
              </div>

              <div v-else class="empty-panel">
                     <div class="empty-panel__icon">
                            <Package v-if="type === 'stock'" :size="22" />
                            <Clock3 v-else :size="22" />
                     </div>
                     <strong>Aguardando informações</strong>
                     <span>Os dados serão carregados pela API.</span>
              </div>
       </section>
</template>
