// PDF 查看器组合式函数

import { ref, nextTick, type Ref } from 'vue';
import * as pdfjsLib from 'pdfjs-dist';
import { marked } from 'marked';
import type { ApiResponse, LayoutData, ParaBlock, PdfViewerProps, PdfViewerEmits } from '../types';
import { parseMarkdownParagraphs } from '../utils/markdownParser';
import { pdfToCanvasCoords } from '../utils/pdfCoordinates';

// 配置 PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export function usePdfViewer(
  props: PdfViewerProps,
  emit: (event: keyof PdfViewerEmits, ...args: any[]) => void
) {
  // 响应式状态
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
  const scale = ref(props.scale);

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
  const loadData = async (apiUrl: string = props.apiUrl) => {
    try {
      loading.value = true;
      error.value = null;

      // 加载 API 数据
      const apiResponse = await fetch(apiUrl);
      if (!apiResponse.ok) {
        throw new Error(`API 加载失败: ${apiResponse.status}`);
      }
      const apiData: ApiResponse = await apiResponse.json();
      emit('load', apiData);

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
      const errorObj = err instanceof Error ? err : new Error(String(err));
      error.value = `加载失败: ${errorObj.message}`;
      loading.value = false;
      emit('error', errorObj);
    }
  };

  // 渲染 PDF
  const renderPdf = async (pdfUrl: string) => {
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
  };

  // 获取 PDF 块的样式
  const getBlockStyle = (block: ParaBlock) => {
    const [x0, y0, x1, y1] = pdfToCanvasCoords(block.bbox, pageHeight.value, scale.value);

    return {
      left: `${x0}px`,
      top: `${y0}px`,
      width: `${x1 - x0}px`,
      height: `${y1 - y0}px`,
    };
  };

  // 渲染 Markdown
  const renderMarkdown = (content: string): string => {
    return marked.parse(content) as string;
  };

  // PDF 块点击事件
  const handlePdfBlockClick = (index: number) => {
    highlightedPdfIndex.value = index;
    highlightedMdIndex.value = index;
    emit('blockClick', index);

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
  };

  // Markdown 段落点击事件
  const handleMdParagraphClick = (index: number) => {
    highlightedMdIndex.value = index;
    highlightedPdfIndex.value = index;
    emit('paragraphClick', index);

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
  };

  // PDF 滚动事件
  const handlePdfScroll = () => {
    if (isScrollingMd) return;

    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = window.setTimeout(() => {
      syncMdScrollFromPdf();
    }, 150);
  };

  // Markdown 滚动事件
  const handleMdScroll = () => {
    if (isScrollingPdf) return;

    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = window.setTimeout(() => {
      syncPdfScrollFromMd();
    }, 150);
  };

  // 从 PDF 滚动同步到 Markdown
  const syncMdScrollFromPdf = () => {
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
  };

  // 从 Markdown 滚动同步到 PDF
  const syncPdfScrollFromMd = () => {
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
  };

  return {
    // 状态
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
    // 方法
    loadData,
    setMdParagraphRef,
    getBlockStyle,
    renderMarkdown,
    handlePdfBlockClick,
    handleMdParagraphClick,
    handlePdfScroll,
    handleMdScroll,
  };
}

