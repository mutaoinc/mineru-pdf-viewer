<script setup lang="ts">
  import { useRouter } from 'vue-router';

  const router = useRouter();

  function goToViewer() {
    router.push('/pdf/viewer');
  }
</script>

<template>
  <div class="flex items-center justify-center h-screen bg-gray-50">
    <div class="text-center">
      <h1 class="text-4xl font-bold mb-8 text-gray-800">PDF & Markdown 双向同步查看器</h1>
      <button
        @click="goToViewer"
        class="px-8 py-4 bg-blue-500 text-white rounded-lg hover:bg-blue-700 transition-colors text-lg font-medium"
      >
        打开 PDF 查看器
      </button>
    </div>
  </div>
</template>
