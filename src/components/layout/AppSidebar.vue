<script setup>
import { ref } from 'vue'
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
       PanelLeftClose
} from 'lucide-vue-next'

const collapsed = ref(false)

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
                            <span v-if="!collapsed">Sistema conectado</span>
                     </div>

                     <div class="sidebar-profile">
                            <div class="profile-avatar">LS</div>

                            <div v-if="!collapsed" class="profile-info">
                                   <strong>Administrador</strong>
                                   <span>Painel da loja</span>
                            </div>

                            <ChevronLeft v-if="!collapsed" :size="16" class="profile-arrow" />
                     </div>
              </div>
       </aside>
</template>
