<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useAuthStore } from '../../stores/auth'
import { useRouter, useRoute } from 'vue-router'

import {
       Search,
       Bell,
       Plus,
       ChevronDown,
       Menu,
       LogOut,
       X,
       ArrowUpRight
} from 'lucide-vue-next'

const emit = defineEmits(['toggle-sidebar'])

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const showNotifications = ref(false)
const showAccountMenu = ref(false)
const showSearch = ref(false)

const searchTerm = ref('')
const searchInput = ref(null)

const pageConfig = {
       '/': {
              title: 'Visão geral',
              description: 'Acompanhe o desempenho da sua lanchonete.',
              section: 'PAINEL DE CONTROLE'
       },

       '/dashboard': {
              title: 'Visão geral',
              description: 'Acompanhe o desempenho da sua lanchonete.',
              section: 'PAINEL DE CONTROLE'
       },

       '/orders': {
              title: 'Pedidos',
              description: 'Acompanhe e gerencie os pedidos da sua lanchonete.',
              section: 'OPERAÇÃO'
       },

       '/products': {
              title: 'Produtos',
              description: 'Gerencie os produtos, preços e disponibilidade.',
              section: 'CATÁLOGO'
       },

       '/customers': {
              title: 'Clientes',
              description: 'Consulte e gerencie os clientes cadastrados.',
              section: 'RELACIONAMENTO'
       },

       '/finance': {
              title: 'Financeiro',
              description: 'Acompanhe as movimentações e os resultados financeiros.',
              section: 'GESTÃO'
       },

       '/settings': {
              title: 'Configurações',
              description: 'Gerencie as configurações do sistema.',
              section: 'SISTEMA'
       }
}

const currentPage = computed(() => {
       const meta = route.meta || {}
       const config = pageConfig[route.path] || {}

       return {
              title: meta.headerTitle || meta.title || config.title || 'Painel',
              description:
                     meta.headerDescription ||
                     meta.description ||
                     config.description ||
                     'Gerencie sua lanchonete pelo LancheSystem.',
              section: meta.headerSection || config.section || 'LANCHESYSTEM'
       }
})

const userName = computed(() => {
       return auth.userName || auth.userEmail?.split('@')[0] || 'Usuário'
})

const userEmail = computed(() => {
       return auth.userEmail || 'Conta do sistema'
})

const userInitials = computed(() => {
       const name = String(userName.value || 'US').trim()

       if (!name) return 'US'

       const parts = name.split(/\s+/).filter(Boolean)

       if (parts.length >= 2) {
              return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
       }

       return name.slice(0, 2).toUpperCase()
})

const searchableRoutes = computed(() => {
       const routes = router.getRoutes()
       const uniqueRoutes = new Map()

       routes.forEach((item) => {
              if (
                     !item.path ||
                     item.path.includes(':') ||
                     item.path.includes('*') ||
                     item.meta?.hideInSearch
              ) {
                     return
              }

              const config = pageConfig[item.path] || {}

              const title =
                     item.meta?.headerTitle ||
                     item.meta?.title ||
                     config.title ||
                     item.name

              if (!title || uniqueRoutes.has(item.path)) return

              uniqueRoutes.set(item.path, {
                     path: item.path,
                     title: String(title),
                     description:
                            item.meta?.headerDescription ||
                            item.meta?.description ||
                            config.description ||
                            'Acessar esta página'
              })
       })

       return Array.from(uniqueRoutes.values())
})

const filteredRoutes = computed(() => {
       const term = searchTerm.value.trim().toLowerCase()

       if (!term) {
              return searchableRoutes.value.slice(0, 6)
       }

       return searchableRoutes.value
              .filter((item) => {
                     return (
                            item.title.toLowerCase().includes(term) ||
                            item.path.toLowerCase().includes(term) ||
                            item.description.toLowerCase().includes(term)
                     )
              })
              .slice(0, 8)
})

function closeMenus() {
       showNotifications.value = false
       showAccountMenu.value = false
       showSearch.value = false
}

function toggleNotifications() {
       showNotifications.value = !showNotifications.value
       showAccountMenu.value = false
       showSearch.value = false
}

function toggleAccountMenu() {
       showAccountMenu.value = !showAccountMenu.value
       showNotifications.value = false
       showSearch.value = false
}

async function toggleSearch() {
       const shouldOpen = !showSearch.value

       showSearch.value = shouldOpen
       showNotifications.value = false
       showAccountMenu.value = false

       if (shouldOpen) {
              await nextTick()
              searchInput.value?.focus()
       } else {
              searchTerm.value = ''
       }
}

function navigateTo(path) {
       closeMenus()
       searchTerm.value = ''

       if (route.path !== path) {
              router.push(path)
       }
}

function goToOrders() {
       closeMenus()
       searchTerm.value = ''

       router.push({
              path: '/orders',
              query: {
                     ...route.query,
                     action: 'new'
              }
       })
}

function logout() {
       closeMenus()
       auth.logout()
       router.push('/login')
}

function handleOutsideClick(event) {
       const targets = [
              '.notification-wrapper',
              '.header-account-wrapper',
              '.header-search-wrapper'
       ]

       const clickedInside = targets.some((selector) => {
              return event.target.closest(selector)
       })

       if (!clickedInside) {
              closeMenus()
       }
}

function handleKeydown(event) {
       if (event.key === 'Escape') {
              closeMenus()
              searchTerm.value = ''
       }

       if (
              (event.ctrlKey || event.metaKey) &&
              event.key.toLowerCase() === 'k'
       ) {
              event.preventDefault()
              toggleSearch()
       }
}

watch(
       () => route.fullPath,
       () => {
              closeMenus()
              searchTerm.value = ''
       }
)

onMounted(() => {
       document.addEventListener('click', handleOutsideClick)
       document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
       document.removeEventListener('click', handleOutsideClick)
       document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
       <header class="app-header">

              <div class="header-heading">

                     <button class="icon-button mobile-menu" type="button" aria-label="Abrir menu"
                            @click="emit('toggle-sidebar')">
                            <Menu :size="20" />
                     </button>

                     <div class="header-heading__content">
                            <div class="header-greeting">
                                   <span class="greeting-dot"></span>
                                   <span>{{ currentPage.section }}</span>
                            </div>

                            <h1>{{ currentPage.title }}</h1>

                            <p>{{ currentPage.description }}</p>
                     </div>

              </div>

              <div class="header-actions">

                     <!-- Pesquisa de páginas -->
                     <div class="header-search-wrapper">

                            <button class="icon-button header-search" type="button" title="Pesquisar páginas"
                                   aria-label="Pesquisar páginas" :aria-expanded="showSearch"
                                   @click.stop="toggleSearch">
                                   <Search :size="19" />
                            </button>

                            <div v-if="showSearch" class="header-search-popover" @click.stop>
                                   <div class="header-search-popover__heading">
                                          <div>
                                                 <strong>Pesquisar páginas</strong>
                                                 <span>Encontre uma área do sistema.</span>
                                          </div>

                                          <button class="popover-close" type="button" aria-label="Fechar pesquisa"
                                                 @click="toggleSearch">
                                                 <X :size="16" />
                                          </button>
                                   </div>

                                   <div class="header-search-input">
                                          <Search :size="17" />

                                          <input ref="searchInput" v-model="searchTerm" type="text"
                                                 placeholder="Digite o nome de uma página..." autocomplete="off" />

                                          <kbd>ESC</kbd>
                                   </div>

                                   <div class="header-search-results">

                                          <span class="search-results-label">
                                                 {{ searchTerm ? 'RESULTADOS' : 'ACESSO RÁPIDO' }}
                                          </span>

                                          <button v-for="item in filteredRoutes" :key="item.path"
                                                 class="search-result-item" type="button"
                                                 @click="navigateTo(item.path)">
                                                 <div class="search-result-item__info">
                                                        <strong>{{ item.title }}</strong>
                                                        <span>{{ item.description }}</span>
                                                 </div>

                                                 <ArrowUpRight :size="16" />
                                          </button>

                                          <div v-if="filteredRoutes.length === 0" class="search-empty">
                                                 <Search :size="22" />
                                                 <strong>Nenhuma página encontrada</strong>
                                                 <span>Tente pesquisar com outro termo.</span>
                                          </div>

                                   </div>

                                   <div class="header-search-footer">
                                          <span>
                                                 <kbd>CTRL</kbd> + <kbd>K</kbd>
                                                 para abrir a pesquisa
                                          </span>
                                   </div>
                            </div>

                     </div>

                     <!-- Notificações -->
                     <div class="notification-wrapper">

                            <button class="icon-button notification-button" type="button" aria-label="Notificações"
                                   :aria-expanded="showNotifications" @click.stop="toggleNotifications">
                                   <Bell :size="19" />
                            </button>

                            <div v-if="showNotifications" class="notification-popover" @click.stop>
                                   <div class="popover-heading">
                                          <strong>Notificações</strong>
                                          <span class="notification-status">Central</span>
                                   </div>

                                   <div class="notification-empty">
                                          <div class="notification-empty__icon">
                                                 <Bell :size="21" />
                                          </div>

                                          <strong>Nenhuma notificação</strong>

                                          <p>
                                                 Quando houver novidades importantes,
                                                 elas aparecerão aqui.
                                          </p>
                                   </div>
                            </div>

                     </div>

                     <!-- Novo pedido -->
                     <button class="create-button" type="button" @click="goToOrders">
                            <Plus :size="18" />
                            <span>Novo pedido</span>
                     </button>

                     <!-- Conta do usuário -->
                     <div class="header-account-wrapper">

                            <button class="header-account" type="button" aria-label="Menu da conta"
                                   :aria-expanded="showAccountMenu" @click.stop="toggleAccountMenu">
                                   <div class="profile-avatar header-profile-avatar">
                                          {{ userInitials }}
                                   </div>

                                   <ChevronDown :size="15" class="header-account-chevron" />
                            </button>

                            <div v-if="showAccountMenu" class="account-popover" @click.stop>
                                   <div class="account-popover__user">
                                          <div class="profile-avatar account-popover__avatar">
                                                 {{ userInitials }}
                                          </div>

                                          <div class="account-popover__user-info">
                                                 <strong>{{ userName }}</strong>
                                                 <span>{{ userEmail }}</span>
                                          </div>
                                   </div>

                                   <div class="account-popover__divider"></div>

                                   <button class="account-popover__logout" type="button" @click="logout">
                                          <LogOut :size="16" />
                                          <span>Sair da conta</span>
                                   </button>
                            </div>

                     </div>

              </div>

       </header>
</template>
