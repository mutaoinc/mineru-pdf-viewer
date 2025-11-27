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
            class="absolute cursor-pointer transition-all duration-200 border-2 border-blue-400"
            :class="{
              'bg-blue-500 bg-opacity-30':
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
          class="mb-4 p-2 rounded cursor-pointer transition-all duration-200 border-2 border-transparent"
          :class="{
            'border-blue-400 bg-blue-500 bg-opacity-30':
              highlightedMdIndex === para.index ||
              hoveredMdIndex === para.index ||
              hoveredPdfIndex === para.index,
          }"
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
      console.log('开始加载数据...');

      // 加载 API 数据
      const apiResponse = await fetch('/mock/api.json');
      if (!apiResponse.ok) {
        throw new Error(`API 加载失败: ${apiResponse.status}`);
      }
      const apiData: ApiResponse = await apiResponse.json();
      console.log('API 数据加载成功:', apiData);

      // 加载 layout 数据
      const layoutResponse = await fetch('/mock/layout.json');
      if (!layoutResponse.ok) {
        throw new Error(`Layout 加载失败: ${layoutResponse.status}`);
      }
      const layoutData: LayoutData = await layoutResponse.json();
      console.log('Layout 数据加载成功');

      // 加载 Markdown
      const mdResponse = await fetch('/mock/full.md');
      if (!mdResponse.ok) {
        throw new Error(`Markdown 加载失败: ${mdResponse.status}`);
      }
      const mdText = await mdResponse.text();
      console.log('Markdown 加载成功');

      // 解析数据
      const pageInfo = layoutData.pdf_info[0];
      paraBlocks.value = pageInfo.para_blocks;
      pageHeight.value = pageInfo.page_size[1];
      mdParagraphs.value = parseMarkdownParagraphs(mdText);
      console.log('数据解析完成，段落数:', paraBlocks.value.length);

      // 先设置 loading 为 false，让 DOM 渲染
      loading.value = false;

      // 等待 DOM 更新完成后再渲染 PDF
      await nextTick();
      console.log('DOM 更新完成，Canvas 元素:', pdfCanvas.value);

      // 渲染 PDF
      const pdfPath = `/mock/${apiData.data.url}`;
      console.log('开始加载 PDF:', pdfPath);
      await renderPdf(pdfPath);
      console.log('PDF 渲染完成');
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

    console.log('PDF.js 版本:', pdfjsLib.version);
    console.log('Worker 路径:', pdfjsLib.GlobalWorkerOptions.workerSrc);

    try {
      const loadingTask = pdfjsLib.getDocument(pdfUrl);
      console.log('PDF 加载任务创建成功');

      const pdf = await loadingTask.promise;
      console.log('PDF 文档加载成功，页数:', pdf.numPages);

      const page = await pdf.getPage(1);
      console.log('第一页加载成功');

      const viewport = page.getViewport({ scale: scale.value });
      console.log('视口尺寸:', viewport.width, 'x', viewport.height);

      const canvas = pdfCanvas.value;
      const context = canvas.getContext('2d')!;

      canvas.height = viewport.height;
      canvas.width = viewport.width;
      console.log('Canvas 尺寸设置完成');

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
        canvas: canvas,
      };
      await page.render(renderContext).promise;
      console.log('PDF 渲染完成');
    } catch (err) {
      console.error('PDF 渲染错误:', err);
      throw err;
    }
  }

  // 获取 PDF 块的样式
  function getBlockStyle(block: ParaBlock) {
    const [x0, y0, x1, y1] = pdfToCanvasCoords(block.bbox, pageHeight.value, scale.value);

    // 调试：打印第一个块的坐标
    if (block.index === 0) {
      console.log('第一个块坐标转换:');
      console.log('  原始 bbox:', block.bbox);
      console.log('  页面高度:', pageHeight.value);
      console.log('  缩放比例:', scale.value);
      console.log('  转换后:', [x0, y0, x1, y1]);
      console.log('  Canvas 高度:', pdfCanvas.value?.height);
    }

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
