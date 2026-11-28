<script setup>
defineProps({
       label: String,
       value: {
              type: String,
              default: '--'
       },
       description: String,
       icon: {
              type: Object,
              required: true
       },
       tone: {
              type: String,
              default: 'blue'
       },
       loading: Boolean
})
</script>

<template>
       <article class="metric-card glass-card">
              <div class="metric-card__top">
                     <span>{{ label }}</span>

                     <div class="metric-icon" :class="`tone-${tone}`">
                            <component :is="icon" :size="19" />
                     </div>
              </div>

              <div class="metric-card__value">
                     <span v-if="loading" class="metric-skeleton"></span>
                     <template v-else>{{ value }}</template>
              </div>

              <div class="metric-card__bottom">
                     <span class="metric-indicator" :class="`tone-text-${tone}`">
                            <span class="metric-indicator__dot"></span>
                            {{ description }}
                     </span>
              </div>
       </article>
</template>
