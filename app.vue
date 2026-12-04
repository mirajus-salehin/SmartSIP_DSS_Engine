<script setup lang="ts">
import { onMounted } from 'vue'
import { useSmartSipStore } from '~/composables/useSmartSipStore'

const store = useSmartSipStore()

onMounted(() => {
  store.hydrateFromStorage()
})
</script>

<template>
  <div>
    <VitePwaManifest />
    <NuxtPage />
  </div>
</template>
