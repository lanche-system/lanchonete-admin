<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'

import {
       LayoutDashboard,
       ShoppingBag,
       ClipboardList,
       Truck,
       Store,
       Package,
       Tags,
       Layers,
       Users,
       Boxes,
       ShoppingCart,
       Wallet,
       ChartNoAxesCombined,
       TicketPercent,
       ShieldCheck,
       Settings,
       ChevronLeft,
       ChevronRight,
       ChefHat,
       Search,
       PanelLeftClose,
       LogOut
} from 'lucide-vue-next'

const collapsed = ref(false)

const auth = useAuthStore()
const router = useRouter()

const groups = [
       {
              label: 'OPERAÇÃO',
              items: [
                     { label: 'Visão geral', icon: LayoutDashboard, route: '/' },
                     { label: 'Pedidos', icon: ClipboardList, route: '/orders', badge: '0' },
                     { label: 'PDV', icon: Store, route: '/pos' },
                     { label: 'Entregas', icon: Truck, route: '/deliveries' }
              ]
       },
       {
              label: 'CATÁLOGO',
              items: [
                     { label: 'Produtos', icon: ShoppingBag, route: '/products' },
                     { label: 'Categorias', icon: Tags, route: '/categories' },
                     { label: 'Adicionais', icon: Layers, route: '/addons' },
                     { label: 'Combos', icon: Package, route: '/combos' }
              ]
       },
       {
              label: 'GESTÃO',
              items: [
                     { label: 'Clientes', icon: Users, route: '/customers' },
                     { label: 'Estoque', icon: Boxes, route: '/inventory' },
                     { label: 'Compras', icon: ShoppingCart, route: '/purchases' }
              ]
       },
       {
              label: 'FINANCEIRO',
              items: [
                     { label: 'Caixa', icon: Wallet, route: '/cash' },
                     { label: 'Financeiro', icon: ChartNoAxesCombined, route: '/finance' },
                     { label: 'Promoções', icon: TicketPercent, route: '/promotions' }
              ]
       },
       {
              label: 'SISTEMA',
              items: [
                     { label: 'Usuários', icon: ShieldCheck, route: '/users' },
                     { label: 'Auditoria', icon: Search, route: '/audit' },
                     { label: 'Configurações', icon: Settings, route: '/settings' }
              ]
       }
]

function logout() {
       auth.logout()
       router.push('/login')
}
</script>

<template>
       <aside class="sidebar" :class="{ 'sidebar--collapsed': collapsed }">

              <div class="sidebar__brand">
                     <div class="brand-symbol">
                            <ChefHat :size="22" />
                     </div>

                     <div v-if="!collapsed" class="brand-info">
                            <strong>LancheSystem</strong>
                            <span>Management platform</span>
                     </div>

                     <button class="icon-button sidebar-toggle" @click="collapsed = !collapsed"
                            :title="collapsed ? 'Expandir menu' : 'Recolher menu'">
                            <PanelLeftClose v-if="!collapsed" :size="17" />
                            <ChevronRight v-else :size="17" />
                     </button>
              </div>

              <div v-if="!collapsed" class="sidebar-search">
                     <Search :size="16" />
                     <input placeholder="Buscar menu..." />
                     <span>⌘ K</span>
              </div>

              <nav class="sidebar-nav">
                     <div v-for="group in groups" :key="group.label" class="nav-group">
                            <span v-if="!collapsed" class="nav-group__label">
                                   {{ group.label }}
                            </span>

                            <RouterLink v-for="item in group.items" :key="item.route" :to="item.route" class="nav-item"
                                   :title="collapsed ? item.label : undefined">
                                   <component :is="item.icon" :size="18" :stroke-width="1.8" />

                                   <span v-if="!collapsed" class="nav-item__label">
                                          {{ item.label }}
                                   </span>

                                   <span v-if="item.badge && !collapsed" class="nav-badge">
                                          {{ item.badge }}
                                   </span>
                            </RouterLink>
                     </div>
              </nav>

              <div class="sidebar__footer">

                     <div class="store-status">
                            <span class="status-dot"></span>

                            <span v-if="!collapsed">
                                   Sistema conectado
                            </span>
                     </div>

                     <div class="sidebar-profile">
                            <div class="profile-avatar">
                                   {{ auth.userName.slice(0, 2).toUpperCase() }}
                            </div>

                            <div v-if="!collapsed" class="profile-info">
                                   <strong>{{ auth.userName }}</strong>
                                   <span>
                                          {{ auth.userRoles[0] || 'Usuário' }}
                                   </span>
                            </div>

                            <button v-if="!collapsed" class="profile-logout" title="Sair" @click="logout">
                                   <LogOut :size="17" />
                            </button>
                     </div>

              </div>

       </aside>
</template>
