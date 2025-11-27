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
            @mouseenter="hoveredPdfIndex = block.index"
            @mouseleave="hoveredPdfIndex = null"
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
          @mouseenter="hoveredMdIndex = para.index"
          @mouseleave="hoveredMdIndex = null"
          v-html="renderMarkdown(para.content)"
        ></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ref, onMounted, nextTick } from 'vue';
  import * as pdfjsLib from 'pdfjs-dist';
  import { marked } from 'marked';
  import type { ApiResponse, LayoutData, ParaBlock } from '@/types/pdf';
  import { parseMarkdownParagraphs } from '@/utils/markdownParser';
  import { pdfToCanvasCoords } from '@/utils/pdfCoordinates';

  // 配置 PDF.js worker - 使用 public 目录中的文件
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  // 状态
  const loading = ref(true);
  const error = ref<string | null>(null);
  const pdfCanvas = ref<HTMLCanvasElement | null>(null);
  const pdfContainer = ref<HTMLDivElement | null>(null);
  const mdContainer = ref<HTMLDivElement | null>(null);
  const mdParagraphRefs = ref<Map<number, HTMLElement>>(new Map());

  // 数据
  const paraBlocks = ref<ParaBlock[]>([]);
  const mdParagraphs = ref<Array<{ content: string; index: number }>>([]);
  const pageHeight = ref(0);
  const scale = ref(1.5);

  // 高亮状态
  const highlightedPdfIndex = ref<number | null>(null);
  const highlightedMdIndex = ref<number | null>(null);
  const hoveredPdfIndex = ref<number | null>(null);
  const hoveredMdIndex = ref<number | null>(null);

  // 滚动同步控制
  let isScrollingPdf = false;
  let isScrollingMd = false;
  let scrollTimeout: number | null = null;

  // 设置 Markdown 段落引用
  const setMdParagraphRef = (el: any, index: number) => {
    if (el) {
      mdParagraphRefs.value.set(index, el);
    }
  };

  // 加载数据
  onMounted(async () => {
    try {
      // 加载 API 数据
      const apiResponse = await fetch('/mock/api.json');
      if (!apiResponse.ok) {
        throw new Error(`API 加载失败: ${apiResponse.status}`);
      }
      const apiData: ApiResponse = await apiResponse.json();

      // 从 API 数据中获取 URL，统一从 api.json 获取
      const layoutUrl = `/mock/${apiData.data.layout_url}`;
      const mdUrl = `/mock/${apiData.data.full_md_link}`;

      // 加载 layout 数据
      const layoutResponse = await fetch(layoutUrl);
      if (!layoutResponse.ok) {
        throw new Error(`Layout 加载失败: ${layoutResponse.status}`);
      }
      const layoutData: LayoutData = await layoutResponse.json();

      // 加载 Markdown
      const mdResponse = await fetch(mdUrl);
      if (!mdResponse.ok) {
        throw new Error(`Markdown 加载失败: ${mdResponse.status}`);
      }
      const mdText = await mdResponse.text();

      // 解析数据
      const pageInfo = layoutData.pdf_info[0];
      paraBlocks.value = pageInfo.para_blocks;
      pageHeight.value = pageInfo.page_size[1];
      mdParagraphs.value = parseMarkdownParagraphs(mdText);

      // 先设置 loading 为 false，让 DOM 渲染
      loading.value = false;

      // 等待 DOM 更新完成后再渲染 PDF
      await nextTick();

      // 渲染 PDF
      const pdfPath = `/mock/${apiData.data.url}`;
      await renderPdf(pdfPath);
    } catch (err) {
      console.error('加载错误:', err);
      error.value = `加载失败: ${err}`;
      loading.value = false;
    }
  });

  // 渲染 PDF
  async function renderPdf(pdfUrl: string) {
    if (!pdfCanvas.value) {
      console.error('Canvas 元素未找到');
      return;
    }

    try {
      const loadingTask = pdfjsLib.getDocument(pdfUrl);
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: scale.value });

      const canvas = pdfCanvas.value;
      const context = canvas.getContext('2d')!;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
        canvas: canvas,
      };
      await page.render(renderContext).promise;
    } catch (err) {
      console.error('PDF 渲染错误:', err);
      throw err;
    }
  }

  // 获取 PDF 块的样式
  function getBlockStyle(block: ParaBlock) {
    const [x0, y0, x1, y1] = pdfToCanvasCoords(block.bbox, pageHeight.value, scale.value);

    return {
      left: `${x0}px`,
      top: `${y0}px`,
      width: `${x1 - x0}px`,
      height: `${y1 - y0}px`,
    };
  }

  // 渲染 Markdown
  function renderMarkdown(content: string): string {
    return marked.parse(content) as string;
  }

  // PDF 块点击事件
  function handlePdfBlockClick(index: number) {
    highlightedPdfIndex.value = index;
    highlightedMdIndex.value = index;

    // 滚动到对应的 Markdown 段落
    const mdElement = mdParagraphRefs.value.get(index);
    if (mdElement && mdContainer.value) {
      isScrollingPdf = true;
      mdElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

      if (scrollTimeout) clearTimeout(scrollTimeout);
      scrollTimeout = window.setTimeout(() => {
        isScrollingPdf = false;
      }, 1000);
    }
  }

  // Markdown 段落点击事件
  function handleMdParagraphClick(index: number) {
    highlightedMdIndex.value = index;
    highlightedPdfIndex.value = index;

    // 滚动到对应的 PDF 块
    const block = paraBlocks.value.find(b => b.index === index);
    if (block && pdfContainer.value) {
      const [, y0] = pdfToCanvasCoords(block.bbox, pageHeight.value, scale.value);
      isScrollingMd = true;
      pdfContainer.value.scrollTo({ top: y0 - 100, behavior: 'smooth' });

      if (scrollTimeout) clearTimeout(scrollTimeout);
      scrollTimeout = window.setTimeout(() => {
        isScrollingMd = false;
      }, 1000);
    }
  }

  // PDF 滚动事件
  function handlePdfScroll() {
    if (isScrollingMd) return;

    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = window.setTimeout(() => {
      syncMdScrollFromPdf();
    }, 150);
  }

  // Markdown 滚动事件
  function handleMdScroll() {
    if (isScrollingPdf) return;

    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = window.setTimeout(() => {
      syncPdfScrollFromMd();
    }, 150);
  }

  // 从 PDF 滚动同步到 Markdown
  function syncMdScrollFromPdf() {
    if (!pdfContainer.value || !mdContainer.value) return;

    const pdfScrollTop = pdfContainer.value.scrollTop;
    const pdfScrollHeight = pdfContainer.value.scrollHeight - pdfContainer.value.clientHeight;
    const scrollRatio = pdfScrollTop / pdfScrollHeight;

    const mdScrollHeight = mdContainer.value.scrollHeight - mdContainer.value.clientHeight;
    isScrollingPdf = true;
    mdContainer.value.scrollTop = scrollRatio * mdScrollHeight;

    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = window.setTimeout(() => {
      isScrollingPdf = false;
    }, 100);
  }

  // 从 Markdown 滚动同步到 PDF
  function syncPdfScrollFromMd() {
    if (!pdfContainer.value || !mdContainer.value) return;

    const mdScrollTop = mdContainer.value.scrollTop;
    const mdScrollHeight = mdContainer.value.scrollHeight - mdContainer.value.clientHeight;
    const scrollRatio = mdScrollTop / mdScrollHeight;

    const pdfScrollHeight = pdfContainer.value.scrollHeight - pdfContainer.value.clientHeight;
    isScrollingMd = true;
    pdfContainer.value.scrollTop = scrollRatio * pdfScrollHeight;

    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = window.setTimeout(() => {
      isScrollingMd = false;
    }, 100);
  }
</script>
