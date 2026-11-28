import { defineStore } from 'pinia'
import { authService } from '../services/auth.service'

const TOKEN_KEY = 'lanche-admin-token'

export const useAuthStore = defineStore('auth', {
       state: () => ({
              token: localStorage.getItem(TOKEN_KEY) || null,
              user: null,
              initialized: false,
              loading: false
       }),

       getters: {
              isAuthenticated: (state) => !!state.token && !!state.user,

              userName: (state) => state.user?.name || 'Usuário',

              userEmail: (state) => state.user?.email || '',

              userRoles: (state) => state.user?.roles || [],

              permissions: (state) => state.user?.permissions || [],

              isAdmin: (state) => state.user?.roles?.includes('ADMIN') || false
       },

       actions: {
              async login(email, password) {
                     this.loading = true

                     try {
                            const data = await authService.login({
                                   email,
                                   password
                            })

                            this.token = data.token
                            this.user = data.user

                            localStorage.setItem(TOKEN_KEY, data.token)

                            return data.user
                     } finally {
                            this.loading = false
                     }
              },

              async initialize() {
                     if (this.initialized) return

                     this.initialized = true

                     if (!this.token) {
                            this.user = null
                            return
                     }

                     try {
                            this.user = await authService.me()
                     } catch (error) {
                            this.clearSession()
                     }
              },

              async refreshUser() {
                     if (!this.token) return null

                     this.user = await authService.me()

                     return this.user
              },

              logout() {
                     this.clearSession()
              },

              clearSession() {
                     this.token = null
                     this.user = null

                     localStorage.removeItem(TOKEN_KEY)
              },

              hasPermission(permission) {
                     return this.permissions.includes(permission)
              },

              hasAnyPermission(permissions) {
                     return permissions.some(permission =>
                            this.hasPermission(permission)
                     )
              }
       }
})