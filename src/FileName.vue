<script setup>
defineProps({ name: { type: String, required: true }, focusable: Boolean });
</script>
<template>
  <span class="filename" :title="name" :tabindex="focusable ? 0 : undefined">{{
    name
  }}</span>
</template>
