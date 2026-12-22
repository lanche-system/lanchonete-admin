
import { createRouter, createWebHistory } from 'vue-router'

import { useAuthStore } from '../stores/auth'

const routes = [
       {
              path: '/login',
              name: 'login',
              component: () => import('../views/LoginView.vue'),
              meta: {
                     guestOnly: true
              }
       },

       {
              path: '/',
              component: () => import('../layouts/AdminLayout.vue'),
              meta: {
                     requiresAuth: true
              },
              children: [
                     {
                            path: '',
                            name: 'dashboard',
                            component: () => import('../views/DashboardView.vue')
                     },
                     {
                            path: 'orders',
                            name: 'orders',
                            component: () => import('../views/OrdersView.vue')
                     },
                     {
                            path: 'products',
                            name: 'products',
                            component: () => import('../views/ProductsView.vue')
                     },
                     {
                            path: 'categories',
                            name: 'categories',
                            component: () => import('../views/CategoriesView.vue')
                     },
                     {
                            path: 'addons',
                            name: 'addons',
                            component: () => import('../views/AddonsView.vue')
                     },
                     {
                            path: 'combos',
                            name: 'combos',
                            component: () => import('../views/CombosView.vue')
                     },
                     {
                            path: 'customers',
                            name: 'customers',
                            component: () => import('../views/CustomersView.vue'),
                            meta: { requiresAuth: true }
                     },
                     {
                            path: 'inventory',
                            name: 'inventory',
                            component: () => import('../views/InventoryView.vue'),
                            meta: { requiresAuth: true }
                     },
                     {
                            path: 'purchases',
                            name: 'purchases',
                            component: () => import('../views/PurchasesView.vue'),
                            meta: { requiresAuth: true }
                     },
                     {
                            path: 'deliveries',
                            name: 'deliveries',
                            component: () => import('../views/DeliveriesView.vue'),
                            meta: { requiresAuth: true }
                     },
                     {
                            path: 'cash',
                            name: 'cash',
                            component: () => import('../views/CashView.vue'),
                            meta: { requiresAuth: true }
                     },
                     {
                            path: 'finance',
                            name: 'finance',
                            component: () => import('../views/FinanceView.vue'),
                            meta: { requiresAuth: true }
                     },
                     {
                            path: 'promotions',
                            name: 'promotions',
                            component: () => import('../views/PromotionsView.vue'),
                            meta: { requiresAuth: true }
                     },
                     {
                            path: 'settings',
                            name: 'settings',
                            component: () => import('../views/SettingsView.vue')
                     },
                     {
                            path: 'pos',
                            name: 'pos',
                            component: () => import('../views/PosView.vue')
                     },
                     {
                            path: 'users',
                            name: 'users',
                            component: () => import('../views/UsersView.vue'),
                            meta: {
                                   permission: 'users.view'
                            }
                     }
              ]
       },

       {
              path: '/:pathMatch(.*)*',
              redirect: '/'
       }
]

const router = createRouter({
       history: createWebHistory(),
       routes
})

router.beforeEach(async (to) => {
       const auth = useAuthStore()

       await auth.initialize()

       if (to.meta.guestOnly) {
              if (auth.isAuthenticated) {
                     return '/'
              }

              return true
       }

       if (to.meta.requiresAuth && !auth.isAuthenticated) {
              return {
                     name: 'login',
                     query: {
                            redirect: to.fullPath
                     }
              }
       }

       return true
})

export default router
