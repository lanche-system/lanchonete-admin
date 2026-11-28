<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

import {
       ChefHat,
       Eye,
       EyeOff,
       ArrowRight,
       ShieldCheck
} from 'lucide-vue-next'

const router = useRouter()
const auth = useAuthStore()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const errorMessage = ref('')
const loading = ref(false)

async function handleLogin() {
       errorMessage.value = ''

       if (!email.value.trim() || !password.value) {
              errorMessage.value = 'Preencha seu e-mail e senha.'
              return
       }

       loading.value = true

       try {
              await auth.login(email.value, password.value)

              auth.initialized = true

              const redirect = router.currentRoute.value.query.redirect

              await router.push(
                     typeof redirect === 'string' ? redirect : '/'
              )
       } catch (error) {
              errorMessage.value =
                     error.response?.data?.message ||
                     'Não foi possível realizar o login. Verifique suas credenciais.'
       } finally {
              loading.value = false
       }
}
</script>

<template>
       <main class="login-page">

              <div class="login-background">
                     <div class="login-glow login-glow--one"></div>
                     <div class="login-glow login-glow--two"></div>
              </div>

              <section class="login-container">

                     <div class="login-brand">
                            <div class="login-brand__icon">
                                   <ChefHat :size="27" />
                            </div>

                            <div>
                                   <h1>LancheSystem</h1>
                                   <span>Management platform</span>
                            </div>
                     </div>

                     <div class="login-card">

                            <div class="login-card__header">
                                   <div class="login-card__badge">
                                          <ShieldCheck :size="15" />
                                          <span>ACESSO RESTRITO</span>
                                   </div>

                                   <h2>Bem-vindo de volta</h2>

                                   <p>
                                          Entre com suas credenciais para acessar
                                          o painel administrativo.
                                   </p>
                            </div>

                            <form @submit.prevent="handleLogin">

                                   <div class="login-field">
                                          <label for="email">E-mail</label>

                                          <input id="email" v-model="email" type="email" placeholder="seu@email.com"
                                                 autocomplete="username" required />
                                   </div>

                                   <div class="login-field">
                                          <label for="password">Senha</label>

                                          <div class="login-password-wrapper">
                                                 <input id="password" v-model="password"
                                                        :type="showPassword ? 'text' : 'password'"
                                                        placeholder="Digite sua senha" autocomplete="current-password"
                                                        required />

                                                 <button type="button" class="login-password-toggle"
                                                        @click="showPassword = !showPassword"
                                                        :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'">
                                                        <EyeOff v-if="showPassword" :size="18" />
                                                        <Eye v-else :size="18" />
                                                 </button>
                                          </div>
                                   </div>

                                   <div v-if="errorMessage" class="login-error">
                                          {{ errorMessage }}
                                   </div>

                                   <button type="submit" class="login-submit" :disabled="loading">
                                          <span>
                                                 {{ loading ? 'Entrando...' : 'Entrar no painel' }}
                                          </span>

                                          <ArrowRight v-if="!loading" :size="18" />
                                   </button>

                            </form>

                            <div class="login-security">
                                   <ShieldCheck :size="15" />

                                   <span>
                                          Ambiente protegido e acesso monitorado.
                                   </span>
                            </div>

                     </div>

                     <footer class="login-footer">
                            <span>LancheSystem</span>
                            <span>© {{ new Date().getFullYear() }} · Administração</span>
                     </footer>

              </section>

       </main>
</template>