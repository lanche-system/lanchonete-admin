<script setup>
import { ref } from 'vue'
import AppSidebar from '../components/layout/AppSidebar.vue'
import AppHeader from '../components/layout/AppHeader.vue'

const sidebarOpen = ref(false)
</script>

<template>
       <div class="admin-layout">
              <div v-if="sidebarOpen" class="sidebar-overlay" @click="sidebarOpen = false"></div>

              <AppSidebar class="admin-sidebar" :class="{ 'admin-sidebar--mobile-open': sidebarOpen }" />

              <main class="admin-main">
                     <AppHeader @toggle-sidebar="sidebarOpen = !sidebarOpen" />

                     <div class="admin-content">
                            <RouterView />
                     </div>
              </main>
       </div>
</template>
