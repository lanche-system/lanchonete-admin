import axios from 'axios'

const TOKEN_KEY = 'lanche-admin-token'

const api = axios.create({
       baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
       timeout: 15000,
       headers: {
              'Content-Type': 'application/json'
       }
})

// Envia token automaticamente
api.interceptors.request.use((config) => {
       const token = localStorage.getItem(TOKEN_KEY)

       if (token) {
              config.headers.Authorization = `Bearer ${token}`
       }

       return config
})

// Trata sessão inválida/expirada
api.interceptors.response.use(
       (response) => response,

       (error) => {
              if (error.response?.status === 401) {
                     localStorage.removeItem(TOKEN_KEY)

                     const currentPath = window.location.pathname

                     if (currentPath !== '/login') {
                            window.location.href = '/login'
                     }
              }

              return Promise.reject(error)
       }
)

export default api