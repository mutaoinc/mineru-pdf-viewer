<template>
  <PdfViewer
    api-url="/mock/1/api.json"
    :scale="1.5"
  />
</template>

<script setup lang="ts">
  import { PdfViewer } from '@/components/pdf-viewer';
</script>
