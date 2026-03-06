<script setup></script>

<template>
  <div class="app-shell grid min-h-svh grid-rows-[auto_1fr]">
    <Header />
    <UMain class="overflow-x-clip">
      <slot />
    </UMain>
  </div>
</template>
