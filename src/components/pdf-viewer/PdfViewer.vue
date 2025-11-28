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
      <div class="col-span-1 flex flex-col overflow-hidden">
        <!-- PDF 工具栏 -->
        <div
          class="flex px-5 items-center flex-none overflow-x-hidden h-11 border-b border-gray-200 justify-center relative bg-white"
        >
          <!-- 左侧标签 -->
          <div
            class="ml-2 flex h-6 justify-center items-center gap-1.5 rounded-lg whitespace-nowrap mr-auto"
          >
            <span class="text-sm text-gray-700">原文件</span>
          </div>

          <!-- 中间控制器 -->
          <div
            class="rounded-full overflow-hidden bg-white z-10 transition-opacity duration-100 ease-out-in whitespace-nowrap absolute transform -translate-x-1/2 -translate-y-1/2 top-1/2 left-1/2"
          >
            <div class="flex items-center gap-0 h-9">
              <!-- 上一页按钮 -->
              <button
                @click="prevPage"
                :disabled="currentPage <= 1"
                class="w-6 h-6 text-[12px] flex items-center justify-center text-black rounded hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <i class="fas fa-chevron-left text-xs"></i>
              </button>

              <!-- 页码输入 -->
              <div
                class="text-black text-sm h-full leading-[100%] flex items-center justify-center text-center"
              >
                <input
                  v-model.number="currentPage"
                  @keyup.enter="goToPage(currentPage)"
                  @blur="goToPage(currentPage)"
                  type="number"
                  :min="1"
                  :max="totalPages"
                  class="w-8 py-1 text-center bg-transparent rounded outline-none hover:bg-blue-50 active:bg-blue-100 focus:bg-blue-50"
                />
                <span class="mx-1">/</span>
                <span class="w-8 text-center">{{ totalPages }}</span>
              </div>

              <!-- 下一页按钮 -->
              <button
                @click="nextPage"
                :disabled="currentPage >= totalPages"
                class="w-6 h-6 text-[12px] flex items-center justify-center text-black rounded hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <i class="fas fa-chevron-right text-xs"></i>
              </button>

              <!-- 缩放控制 -->
              <div class="items-center hidden gap-1 lg:flex ml-2">
                <!-- 缩小按钮 -->
                <button
                  @click="zoomOut"
                  class="flex items-center justify-center w-6 h-6 text-black transition-colors rounded hover:bg-blue-100"
                >
                  <i class="fas fa-minus text-xs"></i>
                </button>

                <!-- 缩放百分比 -->
                <div class="text-sm text-center text-black min-w-8">
                  {{ Math.round(scale * 100) }}%
                </div>

                <!-- 放大按钮 -->
                <button
                  @click="zoomIn"
                  class="flex items-center justify-center w-6 h-6 text-black transition-colors rounded hover:bg-blue-100"
                >
                  <i class="fas fa-plus text-xs"></i>
                </button>
              </div>
            </div>
          </div>

          <!-- 右侧切换按钮 -->
          <button
            @click="toggleBlockBorders"
            class="py-1 cursor-pointer"
          >
            <span
              class="cursor-pointer h-5 w-5 flex justify-center scale-125 mr-2 text-md text-gray-700 transition-colors"
            >
              <i
                class="text-xs"
                :class="showBlockBorders ? 'fas fa-eye-slash' : 'fas fa-eye'"
              ></i>
            </span>
          </button>
        </div>

        <!-- PDF 内容区域 -->
        <div
          ref="pdfContainer"
          class="flex-1 overflow-auto relative bg-gray-100 flex justify-center p-6"
          @scroll="handlePdfScroll"
        >
          <!-- PDF Loading 层 -->
          <div
            v-if="pdfLoading"
            class="absolute inset-0 z-50 flex items-center justify-center bg-white bg-opacity-90 backdrop-blur-sm transition-opacity duration-300"
          >
            <div class="flex flex-col items-center gap-3">
              <div
                class="w-8 h-8 border-2 border-gray-500 border-t-transparent rounded-full animate-spin"
              ></div>
              <div class="text-sm text-gray-600">加载中...</div>
            </div>
          </div>

          <div
            class="relative inline-block origin-top-left"
            :style="{ transform: `scale(${displayScale})` }"
          >
            <canvas
              ref="pdfCanvas"
              class="block"
            ></canvas>
            <!-- PDF 高亮层 -->
            <div
              v-for="(block, idx) in paraBlocks"
              :key="idx"
              :style="getBlockStyle(block)"
              class="absolute cursor-pointer transition-all duration-200"
              :class="{
                'border border-blue-400': showBlockBorders,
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
      </div>

      <!-- 右侧 Markdown 预览 -->
      <div class="col-span-1 flex flex-col overflow-hidden">
        <!-- Markdown 工具栏 -->
        <div
          class="flex px-5 items-center flex-none overflow-x-hidden h-11 border-b border-gray-200 justify-center relative bg-white"
        >
          <!-- 左侧标签 -->
          <div
            class="ml-2 flex h-6 justify-center items-center gap-1.5 rounded-lg whitespace-nowrap mr-auto"
          >
            <span class="text-sm text-gray-700">Markdown</span>
          </div>

          <!-- 右侧按钮组 -->
          <div class="flex items-center gap-2">
            <!-- 导出按钮 -->
            <button
              @click="exportMarkdown"
              class="py-1 cursor-pointer"
              title="导出 Markdown"
            >
              <span
                class="cursor-pointer h-5 w-5 flex justify-center scale-125 mr-2 text-md text-gray-700 transition-colors hover:text-blue-600"
              >
                <i class="text-xs fas fa-download"></i>
              </span>
            </button>

            <!-- 切换页眉页脚按钮 -->
            <button
              @click="toggleHeaderFooter"
              class="py-1 cursor-pointer"
              :title="showHeaderFooter ? '隐藏页眉页脚' : '显示页眉页脚'"
            >
              <span
                class="cursor-pointer h-5 w-5 flex justify-center scale-125 mr-2 text-md transition-colors"
                :class="showHeaderFooter ? 'text-gray-700' : 'text-gray-400'"
              >
                <i
                  class="text-xs fas fa-heading"
                  :class="showHeaderFooter ? '' : 'opacity-50'"
                ></i>
              </span>
            </button>
          </div>
        </div>

        <!-- Markdown 内容区域 -->
        <div
          ref="mdContainer"
          class="flex-1 overflow-auto p-8 bg-white"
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
              class="transition-all duration-200 border"
              :class="[
                highlightedMdIndex === para.uniqueId ||
                hoveredMdIndex === para.uniqueId ||
                hoveredPdfIndex === para.uniqueId
                  ? 'border-blue-400 bg-blue-100'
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
                editingParagraphId === para.uniqueId ? '' : 'cursor-pointer',
              ]"
              @click="editingParagraphId !== para.uniqueId && handleMdParagraphClick(para.uniqueId)"
              @mouseenter="editingParagraphId !== para.uniqueId && (hoveredMdIndex = para.uniqueId)"
              @mouseleave="() => (hoveredMdIndex = null)"
              @dblclick="startEditing(para.uniqueId)"
            >
              <!-- 编辑模式 -->
              <textarea
                v-if="editingParagraphId === para.uniqueId"
                :value="para.content"
                @input="e => handleTextareaInput(e, para.uniqueId)"
                @keydown="handleTextareaKeydown"
                @blur="stopEditing"
                @click.stop
                @mousedown.stop
                class="w-full min-h-[100px] p-2 outline-none resize-y bg-blue-100"
                :class="[
                  para.type === 'title'
                    ? 'text-2xl font-bold'
                    : para.type === 'header' || para.type === 'footer'
                    ? 'text-xs'
                    : '',
                ]"
                autofocus
              ></textarea>
              <!-- 显示模式 -->
              <div
                v-else
                v-html="renderMarkdown(para.content)"
              ></div>
            </div>
          </template>
        </div>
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
    pdfLoading,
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
    currentPage,
    totalPages,
    scale,
    displayScale,
    showBlockBorders,
    showHeaderFooter,
    editingParagraphId,
    loadData,
    setMdParagraphRef,
    getBlockStyle,
    renderMarkdown,
    handlePdfBlockClick,
    handleMdParagraphClick,
    handlePdfScroll,
    handleMdScroll,
    goToPage,
    prevPage,
    nextPage,
    zoomIn,
    zoomOut,
    toggleBlockBorders,
    toggleHeaderFooter,
    updateParagraphContent,
    startEditing,
    stopEditing,
    exportMarkdown,
  } = usePdfViewer(props, emit);

  // 处理 textarea 输入，禁止空换行
  const handleTextareaInput = (e: Event, uniqueId: number) => {
    const target = e.target as HTMLTextAreaElement;
    const value = target.value;
    // 过滤掉连续的空换行（\n\n 或更多）
    const filteredValue = value.replace(/\n{2,}/g, '\n');
    if (filteredValue !== value) {
      // 如果内容被过滤，需要更新 textarea 的值
      target.value = filteredValue;
      // 更新段落内容
      updateParagraphContent(uniqueId, filteredValue);
    } else {
      // 正常更新
      updateParagraphContent(uniqueId, value);
    }
  };

  // 处理按键事件
  const handleTextareaKeydown = (e: KeyboardEvent) => {
    // 处理 Esc 键退出编辑
    if (e.key === 'Escape') {
      stopEditing();
      return;
    }

    // 处理 Ctrl+Enter 退出编辑
    if (e.key === 'Enter' && e.ctrlKey) {
      stopEditing();
      return;
    }

    // 处理 Enter 键，如果当前行为空则阻止
    if (e.key === 'Enter') {
      const target = e.target as HTMLTextAreaElement;
      const cursorPos = target.selectionStart;
      const value = target.value;

      // 检查当前行是否为空（从上一个换行符到光标位置之间没有非空白字符）
      const textBeforeCursor = value.substring(0, cursorPos);
      const lastNewlineIndex = textBeforeCursor.lastIndexOf('\n');
      const currentLine = textBeforeCursor.substring(lastNewlineIndex + 1);

      // 如果当前行是空的（只有空白字符），阻止输入换行
      if (currentLine.trim() === '') {
        e.preventDefault();
      }
    }
  };

  // 生命周期
  onMounted(() => {
    loadData();
  });
</script>

<style scoped>
  /* KaTeX 公式样式 - @import 必须放在最前面 */
  @import 'katex/dist/katex.min.css';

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
