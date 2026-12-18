<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

import AppSidebar from '../components/layout/AppSidebar.vue'
import AppHeader from '../components/layout/AppHeader.vue'

const sidebarOpen = ref(false)
const sidebarCollapsed = ref(false)

function handleResize() {
       if (window.innerWidth <= 900) {
              sidebarCollapsed.value = false
       } else {
              sidebarOpen.value = false
       }
}

onMounted(() => {
       handleResize()
       window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
       window.removeEventListener('resize', handleResize)
})
</script>

<template>
       <div class="admin-layout">
              <div v-if="sidebarOpen" class="sidebar-overlay" @click="sidebarOpen = false"></div>

              <AppSidebar v-model:collapsed="sidebarCollapsed" class="admin-sidebar" :class="{
                     'admin-sidebar--mobile-open': sidebarOpen
              }" />

              <main class="admin-main" :class="{
                     'admin-main--collapsed': sidebarCollapsed
              }">
                     <AppHeader @toggle-sidebar="sidebarOpen = !sidebarOpen" />

                     <div class="admin-content">
                            <RouterView />
                     </div>
              </main>
       </div>
</template>
