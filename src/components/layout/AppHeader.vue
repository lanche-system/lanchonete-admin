<script setup>
import { ref } from 'vue'
import { useAuthStore } from '../../stores/auth'
import { useRouter } from 'vue-router'

import {
       Search,
       Bell,
       Plus,
       ChevronDown,
       Menu,
       LogOut
} from 'lucide-vue-next'

const emit = defineEmits(['toggle-sidebar'])

const showNotifications = ref(false)
const showAccountMenu = ref(false)

const auth = useAuthStore()
const router = useRouter()

function logout() {
       auth.logout()
       router.push('/login')
}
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

                            <p>
                                   Acompanhe o desempenho da sua lanchonete.
                            </p>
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

                                   <p>
                                          Você não possui notificações novas.
                                   </p>
                            </div>
                     </div>

                     <button class="create-button" @click="$router.push('/orders')">
                            <Plus :size="18" />
                            <span>Novo pedido</span>
                     </button>

                     <div class="header-account-wrapper">
                            <button class="header-account" @click="showAccountMenu = !showAccountMenu">
                                   <div class="profile-avatar">
                                          {{ auth.userName.slice(0, 2).toUpperCase() }}
                                   </div>

                                   <ChevronDown :size="15" />
                            </button>

                            <div v-if="showAccountMenu" class="account-popover">
                                   <div class="account-popover__user">
                                          <strong>{{ auth.userName }}</strong>
                                          <span>{{ auth.userEmail }}</span>
                                   </div>

                                   <button @click="logout">
                                          <LogOut :size="16" />
                                          <span>Sair da conta</span>
                                   </button>
                            </div>
                     </div>

              </div>

       </header>
</template>
