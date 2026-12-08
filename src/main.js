
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'
import { injectSpeedInsights } from '@vercel/speed-insights'

import App from './App.vue'
import './assets/styles/main.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')

// Initialize Vercel Speed Insights
injectSpeedInsights()
