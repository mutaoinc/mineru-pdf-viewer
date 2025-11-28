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
                highlightedPdfIndex === block.uniqueId ||
                hoveredPdfIndex === block.uniqueId ||
                hoveredMdIndex === block.uniqueId,
            }"
            @click="handlePdfBlockClick(block.uniqueId)"
            @mouseenter="() => (hoveredPdfIndex = block.uniqueId)"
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
        <template
          v-for="(para, idx) in mdParagraphs"
          :key="idx"
        >
          <!-- 页码分隔符 -->
          <div
            v-if="para.isPageBreak"
            class="relative mt-1 mb-1 text-sm"
          >
            <div class="absolute inset-0 flex items-center">
              <div class="w-full border-t border-neutral-200"></div>
            </div>
            <div class="relative flex justify-center">
              <span class="px-4 bg-white text-black/[0.35]">第 {{ para.pageNum }} 页</span>
            </div>
          </div>

          <!-- 普通段落 -->
          <div
            v-else
            :ref="el => setMdParagraphRef(el, para.uniqueId)"
            class="cursor-pointer transition-all duration-200 border"
            :class="[
              highlightedMdIndex === para.uniqueId ||
              hoveredMdIndex === para.uniqueId ||
              hoveredPdfIndex === para.uniqueId
                ? 'border-blue-400 bg-blue-500 bg-opacity-10'
                : 'border-transparent',
              para.type === 'title'
                ? 'text-2xl font-bold p-4'
                : para.type === 'header'
                ? 'text-xs text-gray-500 p-2'
                : para.type === 'footer'
                ? 'text-xs text-gray-500 p-2'
                : para.type === 'list'
                ? 'p-2 pl-4'
                : 'p-2',
            ]"
            @click="handleMdParagraphClick(para.uniqueId)"
            @mouseenter="() => (hoveredMdIndex = para.uniqueId)"
            @mouseleave="() => (hoveredMdIndex = null)"
            v-html="renderMarkdown(para.content)"
          ></div>
        </template>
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
  /* WebKit 浏览器（Chrome、Edge、Safari） */
  .overflow-auto::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  .overflow-auto::-webkit-scrollbar-track {
    background: transparent;
    border-radius: 4px;
  }

  .overflow-auto::-webkit-scrollbar-thumb {
    background: rgba(156, 163, 175, 0.8);
    border-radius: 4px;
    transition: background 0.2s ease;
  }

  .overflow-auto::-webkit-scrollbar-thumb:hover {
    background: rgba(156, 163, 175, 0.8);
  }

  /* Firefox 浏览器 */
  .overflow-auto {
    scrollbar-width: thin;
    scrollbar-color: rgba(156, 163, 175, 0.8) transparent;
  }

  /* Markdown 渲染样式 */

  /* KaTeX 公式样式 */
  @import 'katex/dist/katex.min.css';

  :deep(.katex-block) {
    margin: 1rem 0;
    overflow-x: auto;
    overflow-y: hidden;
  }

  :deep(.katex) {
    font-size: 1.1em;
  }

  :deep(table) {
    width: 100%;
    border-collapse: collapse;
    margin: 1rem 0;
    font-size: 0.875rem;
  }

  :deep(table thead) {
    background-color: #f3f4f6;
  }

  :deep(table th) {
    padding: 0.5rem;
    text-align: left;
    font-weight: 600;
    color: #374151;
    border: 1px solid #e5e7eb;
  }

  :deep(table td) {
    padding: 0.5rem;
    border: 1px solid #e5e7eb;
    color: #1f2937;
  }

  :deep(img) {
    max-width: 100%;
    max-height: 300px;
    height: auto;
    border-radius: 0.5rem;
    margin: 1rem 0;
    box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
    object-fit: contain;
  }
</style>
