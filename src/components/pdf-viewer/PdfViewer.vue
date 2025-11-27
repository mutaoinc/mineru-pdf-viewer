<template>
  <div class="h-screen flex flex-col">
    <!-- 加载状态 -->
    <div
      v-if="loading"
      class="flex items-center justify-center h-full"
    >
      <div class="text-lg">加载中...</div>
    </div>

    <!-- 错误状态 -->
    <div
      v-else-if="error"
      class="flex items-center justify-center h-full"
    >
      <div class="text-red-500">{{ error }}</div>
    </div>

    <!-- 主内容 -->
    <div
      v-else
      class="grid grid-cols-2 h-full overflow-hidden"
    >
      <!-- 左侧 PDF 预览 -->
      <div
        ref="pdfContainer"
        class="col-span-1 overflow-auto relative bg-gray-100"
        @scroll="handlePdfScroll"
      >
        <div class="relative inline-block">
          <canvas
            ref="pdfCanvas"
            class="block"
          ></canvas>
          <!-- PDF 高亮层 -->
          <div
            v-for="(block, idx) in paraBlocks"
            :key="idx"
            :style="getBlockStyle(block)"
            class="absolute cursor-pointer transition-all duration-200 border border-blue-400"
            :class="{
              'bg-blue-500 bg-opacity-20':
                highlightedPdfIndex === block.index ||
                hoveredPdfIndex === block.index ||
                hoveredMdIndex === block.index,
            }"
            @click="handlePdfBlockClick(block.index)"
            @mouseenter="() => (hoveredPdfIndex = block.index)"
            @mouseleave="() => (hoveredPdfIndex = null)"
          ></div>
        </div>
      </div>

      <!-- 右侧 Markdown 预览 -->
      <div
        ref="mdContainer"
        class="col-span-1 overflow-auto p-8 bg-white"
        @scroll="handleMdScroll"
      >
        <div
          v-for="(para, idx) in mdParagraphs"
          :key="idx"
          :ref="el => setMdParagraphRef(el, idx)"
          class="mb-4 p-2 cursor-pointer transition-all duration-200 border"
          :class="
            highlightedMdIndex === para.index ||
            hoveredMdIndex === para.index ||
            hoveredPdfIndex === para.index
              ? 'border-blue-400 bg-blue-500 bg-opacity-10'
              : 'border-transparent'
          "
          @click="handleMdParagraphClick(para.index)"
          @mouseenter="() => (hoveredMdIndex = para.index)"
          @mouseleave="() => (hoveredMdIndex = null)"
          v-html="renderMarkdown(para.content)"
        ></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { onMounted } from 'vue';
  import type { PdfViewerProps, PdfViewerEmits } from './types';
  import { usePdfViewer } from './composables';

  // 定义 Props（必传）
  const props = defineProps<PdfViewerProps>();

  // 定义 Emits
  const emit = defineEmits<PdfViewerEmits>();

  // 使用组合式函数
  const {
    loading,
    error,
    pdfCanvas,
    pdfContainer,
    mdContainer,
    paraBlocks,
    mdParagraphs,
    highlightedPdfIndex,
    highlightedMdIndex,
    hoveredPdfIndex,
    hoveredMdIndex,
    loadData,
    setMdParagraphRef,
    getBlockStyle,
    renderMarkdown,
    handlePdfBlockClick,
    handleMdParagraphClick,
    handlePdfScroll,
    handleMdScroll,
  } = usePdfViewer(props, emit);

  // 生命周期
  onMounted(() => {
    loadData();
  });
</script>

<style scoped>
  /* 使用 Tailwind CSS 类，避免自定义样式 */
</style>
