<script setup>
import { ref } from 'vue'
import {
       Search,
       Bell,
       Plus,
       ChevronDown,
       Menu
} from 'lucide-vue-next'

const emit = defineEmits(['toggle-sidebar'])
const showNotifications = ref(false)
</script>

<template>
       <header class="app-header">
              <div class="header-heading">
                     <button class="icon-button mobile-menu" @click="emit('toggle-sidebar')">
                            <Menu :size="20" />
                     </button>

                     <div>
                            <div class="header-greeting">
                                   <span class="greeting-dot"></span>
                                   <span>PAINEL DE CONTROLE</span>
                            </div>

                            <h1>Visão geral</h1>
                            <p>Acompanhe o desempenho da sua lanchonete.</p>
                     </div>
              </div>

              <div class="header-actions">
                     <button class="icon-button header-search" title="Pesquisar">
                            <Search :size="19" />
                     </button>

                     <div class="notification-wrapper">
                            <button class="icon-button notification-button"
                                   @click="showNotifications = !showNotifications">
                                   <Bell :size="19" />
                                   <span class="notification-dot"></span>
                            </button>

                            <div v-if="showNotifications" class="notification-popover">
                                   <strong>Notificações</strong>
                                   <p>Você não possui notificações novas.</p>
                            </div>
                     </div>

                     <button class="create-button" @click="$router.push('/orders')">
                            <Plus :size="18" />
                            <span>Novo pedido</span>
                     </button>

                     <button class="header-account">
                            <div class="profile-avatar">LS</div>
                            <ChevronDown :size="15" />
                     </button>
              </div>
       </header>
</template>
