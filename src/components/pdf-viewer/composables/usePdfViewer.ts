// PDF 查看器组合式函数

import { ref, computed, nextTick, watch, type Ref } from 'vue';
import * as pdfjsLib from 'pdfjs-dist';
import { marked } from 'marked';
import katex from 'katex';
import type { ApiResponse, LayoutData, ParaBlock, PdfViewerProps, PdfViewerEmitFn } from '../types';
import { parseMarkdownParagraphs } from '../utils/markdownParser';
import { pdfToCanvasCoords } from '../utils/pdfCoordinates';

// 配置 PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export function usePdfViewer(props: PdfViewerProps, emit: PdfViewerEmitFn) {
  // 响应式状态
  const loading = ref(true);
  const pdfLoading = ref(true); // PDF 预览区域的 loading 状态，延迟 500ms 消失
  const error = ref<string | null>(null);
  const pdfCanvas = ref<HTMLCanvasElement | null>(null);
  const pdfContainer = ref<HTMLDivElement | null>(null);
  const mdContainer = ref<HTMLDivElement | null>(null);
  const mdParagraphRefs = ref<Map<number, HTMLElement>>(new Map());

  // 扩展块类型，添加唯一 ID 和页面索引
  type ExtendedBlock = ParaBlock & { uniqueId: number; pageIdx: number };

  // 数据
  const paraBlocks = ref<ExtendedBlock[]>([]);
  const mdParagraphs = ref<
    Array<{
      content: string;
      uniqueId: number;
      isPageBreak?: boolean;
      pageNum?: number;
      type?: string;
    }>
  >([]);
  const pageHeight = ref(0);
  const renderScale = ref(props.scale); // 用于实际渲染 PDF 的 scale（固定）
  const displayScale = ref(1.0); // 用于 CSS transform 的 scale（可变，用于缩放显示）
  const pdfPages = ref<
    Array<{ pageIdx: number; pageSize: [number, number]; paraBlocks: ParaBlock[] }>
  >([]);
  const renderedPageHeights = ref<number[]>([]); // 存储实际渲染的每页高度

  // 工具栏相关状态
  const currentPage = ref(1);
  const totalPages = ref(0);
  const currentPdfUrl = ref<string>(''); // 保存当前 PDF URL，用于重新渲染

  // 高亮状态
  const highlightedPdfIndex = ref<number | null>(null);
  const highlightedMdIndex = ref<number | null>(null);
  const hoveredPdfIndex = ref<number | null>(null);
  const hoveredMdIndex = ref<number | null>(null);

  // 边框显示状态
  const showBlockBorders = ref(true);

  // 页眉页脚显示状态
  const showHeaderFooter = ref(true);

  // 原始 Markdown 文本
  const originalMarkdown = ref<string>('');

  // 编辑状态
  const editingParagraphId = ref<number | null>(null);

  // 滚动同步控制
  let isScrollingPdf = false;
  let isScrollingMd = false;
  let scrollTimeout: number | null = null;

  // 从块中提取文本内容
  const extractTextFromBlock = (block: ParaBlock): string => {
    if (!block.lines || block.lines.length === 0) {
      return '';
    }
    return block.lines
      .map(line => {
        if (!line.spans || line.spans.length === 0) {
          return '';
        }
        return line.spans.map(span => span.content || '').join('');
      })
      .join('\n');
  };

  // 展开嵌套的块（如 list、image 等类型中的 blocks），并添加唯一 ID
  let globalUniqueId = 0;
  const flattenBlocks = (blocks: ParaBlock[], pageIdx: number): ExtendedBlock[] => {
    const result: ExtendedBlock[] = [];

    for (const block of blocks) {
      // 如果块有 blocks 属性（如 list、image 类型），展开子块
      if ('blocks' in block && Array.isArray(block.blocks)) {
        // 递归展开子块
        result.push(...flattenBlocks(block.blocks as ParaBlock[], pageIdx));
      } else {
        // 普通块直接添加，并分配唯一 ID 和页面索引
        result.push({ ...block, uniqueId: globalUniqueId++, pageIdx });
      }
    }

    return result;
  };

  // 在 Markdown 段落中插入页码分隔符
  const insertPageBreaks = (
    paragraphs: Array<{ content: string; uniqueId: number; type?: string }>,
    allBlocks: ExtendedBlock[]
  ): Array<{
    content: string;
    uniqueId: number;
    isPageBreak?: boolean;
    pageNum?: number;
    type?: string;
  }> => {
    const result: Array<{
      content: string;
      uniqueId: number;
      isPageBreak?: boolean;
      pageNum?: number;
      type?: string;
    }> = [];

    // 根据块的 pageIdx 计算每页的最后一个 uniqueId
    const pageEndUniqueIds: Map<number, number> = new Map();

    for (const block of allBlocks) {
      const currentMax = pageEndUniqueIds.get(block.pageIdx) || -1;
      if (block.uniqueId > currentMax) {
        pageEndUniqueIds.set(block.pageIdx, block.uniqueId);
      }
    }

    // 转换为数组（按页面顺序）
    const sortedPageEndIds: number[] = [];
    for (let i = 0; i < pdfPages.value.length; i++) {
      const endId = pageEndUniqueIds.get(i);
      if (endId !== undefined) {
        sortedPageEndIds.push(endId);
      }
    }

    let currentPageIdx = 0;

    for (let i = 0; i < paragraphs.length; i++) {
      const para = paragraphs[i];

      // 检查是否需要在此段落前插入页码分隔符
      if (
        currentPageIdx < sortedPageEndIds.length - 1 &&
        para.uniqueId > sortedPageEndIds[currentPageIdx]
      ) {
        currentPageIdx++;
        // 插入页码分隔符（从第2页开始显示）
        result.push({
          content: '',
          uniqueId: -1, // 特殊标记
          isPageBreak: true,
          pageNum: currentPageIdx, // currentPageIdx 递增后就是实际页码（从 1 开始）
        });
      }

      result.push(para);
    }

    return result;
  };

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
      const layoutUrl = `${apiData.data.layout_url}`;
      const mdUrl = `${apiData.data.full_md_link}`;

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
      originalMarkdown.value = mdText;

      // 解析数据 - 支持多页和嵌套块
      // 重置全局唯一 ID 计数器
      globalUniqueId = 0;

      // 先保存页面信息（在展开块之前）
      pdfPages.value = layoutData.pdf_info.map(page => ({
        pageIdx: page.page_idx,
        pageSize: page.page_size,
        paraBlocks: page.para_blocks,
      }));

      // 合并所有页面的 paraBlocks 并展开嵌套块（按页面顺序）
      const mainBlocks = layoutData.pdf_info.flatMap(page =>
        flattenBlocks(page.para_blocks, page.page_idx)
      );

      // 从 discarded_blocks 中提取 header 和 footer 类型的块
      const headerFooterBlocks: ExtendedBlock[] = [];
      layoutData.pdf_info.forEach(page => {
        if (page.discarded_blocks && Array.isArray(page.discarded_blocks)) {
          page.discarded_blocks.forEach((block: any) => {
            if (block.type === 'header' || block.type === 'footer') {
              headerFooterBlocks.push({
                ...block,
                uniqueId: globalUniqueId++,
                pageIdx: page.page_idx,
              });
            }
          });
        }
      });

      // 合并主要块和页眉页脚块，并按页面和位置排序
      // 排序规则：先按页面索引，再按 y 坐标（从上到下）
      const allBlocks = [...mainBlocks, ...headerFooterBlocks].sort((a, b) => {
        if (a.pageIdx !== b.pageIdx) {
          return a.pageIdx - b.pageIdx;
        }
        // 按 bbox 的 y0 坐标排序（从上到下）
        return a.bbox[1] - b.bbox[1];
      });

      paraBlocks.value = allBlocks;

      // 使用第一页的高度作为参考（假设所有页面高度相同）
      pageHeight.value = layoutData.pdf_info[0].page_size[1];

      // 解析 Markdown，使用唯一 ID
      const baseParagraphs = parseMarkdownParagraphs(mdText);

      // 创建页眉页脚 uniqueId 的 Set，用于快速判断
      const headerFooterUniqueIds = new Set(headerFooterBlocks.map(b => b.uniqueId));

      // 创建页眉页脚对应的 Markdown 段落映射
      const headerFooterParagraphsMap = new Map<number, {
        content: string;
        uniqueId: number;
        type?: string;
      }>();
      headerFooterBlocks.forEach(block => {
        headerFooterParagraphsMap.set(block.uniqueId, {
          content: extractTextFromBlock(block),
          uniqueId: block.uniqueId,
          type: block.type,
        });
      });

      // 将 Markdown 段落映射到对应的唯一 ID 和 type
      // 需要将页眉页脚段落插入到正确的位置
      const mappedParagraphs: Array<{
        content: string;
        uniqueId: number;
        type?: string;
      }> = [];

      // 将主要块和页眉页脚块混合，按排序后的顺序
      let mainParaIdx = 0;
      for (const block of allBlocks) {
        if (headerFooterUniqueIds.has(block.uniqueId)) {
          // 这是页眉页脚块，使用提取的文本
          const hfPara = headerFooterParagraphsMap.get(block.uniqueId);
          if (hfPara) {
            mappedParagraphs.push(hfPara);
          }
        } else {
          // 这是主要块，使用 Markdown 段落
          if (mainParaIdx < baseParagraphs.length) {
            mappedParagraphs.push({
              ...baseParagraphs[mainParaIdx],
              uniqueId: block.uniqueId,
              type: block.type,
            });
            mainParaIdx++;
          }
        }
      }

      // 处理剩余的 Markdown 段落（如果有）
      while (mainParaIdx < baseParagraphs.length) {
        mappedParagraphs.push({ ...baseParagraphs[mainParaIdx], uniqueId: -1 });
        mainParaIdx++;
      }

      // 插入页码分隔符
      mdParagraphs.value = insertPageBreaks(mappedParagraphs, paraBlocks.value);

      // 先设置 loading 为 false，让 DOM 渲染
      loading.value = false;

      // 等待 DOM 更新完成后再渲染 PDF
      await nextTick();

      // 渲染 PDF
      const pdfPath = `${apiData.data.url}`;
      await renderPdf(pdfPath);
    } catch (err) {
      console.error('加载错误:', err);
      const errorObj = err instanceof Error ? err : new Error(String(err));
      error.value = `加载失败: ${errorObj.message}`;
      loading.value = false;
      emit('error', errorObj);
    }
  };

  // 渲染 PDF - 支持多页
  const renderPdf = async (pdfUrl: string) => {
    if (!pdfCanvas.value) {
      console.error('Canvas 元素未找到');
      return;
    }

    try {
      // 保存 PDF URL，用于重新渲染
      currentPdfUrl.value = pdfUrl;

      const loadingTask = pdfjsLib.getDocument(pdfUrl);
      const pdf = await loadingTask.promise;

      // 获取总页数
      const numPages = pdf.numPages;
      totalPages.value = numPages;

      // 先获取所有页面的viewport以计算总高度
      const viewports = [];
      let totalHeight = 0;
      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: renderScale.value });
        viewports.push(viewport);
        renderedPageHeights.value.push(viewport.height); // 保存实际渲染高度
        totalHeight += viewport.height;
      }

      const canvas = pdfCanvas.value;
      const context = canvas.getContext('2d')!;

      // 设置 canvas 尺寸为所有页面的实际总高度
      canvas.width = viewports[0].width;
      canvas.height = totalHeight;

      // 渲染所有页面
      let yOffset = 0;
      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const viewport = viewports[pageNum - 1];

        // 创建临时 canvas 用于渲染单页
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = viewport.width;
        tempCanvas.height = viewport.height;
        const tempContext = tempCanvas.getContext('2d')!;

        // 渲染页面到临时 canvas
        await page.render({
          canvasContext: tempContext,
          viewport: viewport,
          canvas: tempCanvas,
        }).promise;

        // 将临时 canvas 绘制到主 canvas 的正确位置
        context.drawImage(tempCanvas, 0, yOffset);

        // 累加当前页面高度
        yOffset += viewport.height;
      }
    } catch (err) {
      console.error('PDF 渲染错误:', err);
      throw err;
    }
  };

  // 在页面的块中查找（包括嵌套块）- 使用 uniqueId
  const findBlockInPage = (blocks: ParaBlock[], targetUniqueId: number): boolean => {
    for (const block of blocks) {
      const extBlock = block as ExtendedBlock;
      if (extBlock.uniqueId === targetUniqueId) {
        return true;
      }
      // 检查嵌套块
      if ('blocks' in block && Array.isArray(block.blocks)) {
        if (findBlockInPage(block.blocks as ParaBlock[], targetUniqueId)) {
          return true;
        }
      }
    }
    return false;
  };

  // 获取 PDF 块的样式 - 支持多页
  const getBlockStyle = (block: ExtendedBlock) => {
    // 使用块自带的 pageIdx
    const foundPageIdx = block.pageIdx;

    // 计算之前所有页面的累积高度（使用实际渲染的高度）
    let cumulativeHeight = 0;
    for (let i = 0; i < foundPageIdx; i++) {
      cumulativeHeight += renderedPageHeights.value[i] || 0;
    }

    // 计算坐标，加上之前页面的累积高度
    const [x0, y0, x1, y1] = pdfToCanvasCoords(block.bbox, pageHeight.value, renderScale.value);

    return {
      left: `${x0}px`,
      top: `${y0 + cumulativeHeight}px`,
      width: `${x1 - x0}px`,
      height: `${y1 - y0}px`,
    };
  };

  // 配置 marked 渲染器以支持 KaTeX
  const renderer = new marked.Renderer();

  // 自定义代码块渲染，支持 math 语言标记
  const originalCode = renderer.code.bind(renderer);
  renderer.code = function (token: any) {
    const code = token.text;
    const language = token.lang;

    if (language === 'math') {
      try {
        return `<div class="katex-block">${katex.renderToString(code, {
          displayMode: true,
          throwOnError: false,
          output: 'mathml',
        })}</div>`;
      } catch (e) {
        return `<pre><code>${code}</code></pre>`;
      }
    }
    return originalCode.call(this, token);
  };

  // 配置 marked 选项
  marked.use({
    renderer,
    breaks: true,
    gfm: true,
  });

  // 渲染 Markdown，支持行内和块级公式
  const renderMarkdown = (content: string): string => {
    let processed = content;

    // 处理块级公式 $$...$$
    processed = processed.replace(/\$\$([^\$]+)\$\$/g, (match, formula) => {
      try {
        return katex.renderToString(formula.trim(), {
          displayMode: true,
          throwOnError: false,
          output: 'mathml',
        });
      } catch (e) {
        return match;
      }
    });

    // 处理行内公式 $...$
    processed = processed.replace(/\$([^\$\n]+)\$/g, (match, formula) => {
      try {
        return katex.renderToString(formula.trim(), {
          displayMode: false,
          throwOnError: false,
          output: 'mathml',
        });
      } catch (e) {
        return match;
      }
    });

    return marked.parse(processed) as string;
  };

  // PDF 块点击事件
  const handlePdfBlockClick = (uniqueId: number) => {
    highlightedPdfIndex.value = uniqueId;
    highlightedMdIndex.value = uniqueId;
    emit('blockClick', uniqueId);

    // 滚动到对应的 Markdown 段落
    const mdElement = mdParagraphRefs.value.get(uniqueId);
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
  const handleMdParagraphClick = (uniqueId: number) => {
    highlightedMdIndex.value = uniqueId;
    highlightedPdfIndex.value = uniqueId;
    emit('paragraphClick', uniqueId);

    // 滚动到对应的 PDF 块
    const block = paraBlocks.value.find(b => b.uniqueId === uniqueId);
    if (block && pdfContainer.value) {
      // 使用块自带的 pageIdx
      const foundPageIdx = block.pageIdx;

      // 计算累积高度（使用实际渲染的高度）
      let cumulativeHeight = 0;
      for (let i = 0; i < foundPageIdx; i++) {
        cumulativeHeight += renderedPageHeights.value[i] || 0;
      }

      const [, y0] = pdfToCanvasCoords(block.bbox, pageHeight.value, renderScale.value);
      isScrollingMd = true;
      pdfContainer.value.scrollTo({ top: y0 + cumulativeHeight - 100, behavior: 'smooth' });

      if (scrollTimeout) clearTimeout(scrollTimeout);
      scrollTimeout = window.setTimeout(() => {
        isScrollingMd = false;
      }, 1000);
    }
  };

  // PDF 滚动事件
  const handlePdfScroll = () => {
    if (isScrollingMd) return;

    // 更新当前页码
    updateCurrentPageFromScroll();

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
    const pdfViewportHeight = pdfContainer.value.clientHeight;
    const pdfCenterY = pdfScrollTop + pdfViewportHeight / 2;

    // 找到 PDF 中心位置对应的块
    let targetBlock: ExtendedBlock | null = null;
    let minDistance = Infinity;

    for (const block of paraBlocks.value) {
      const style = getBlockStyle(block);
      const blockTop = parseFloat(style.top);
      const blockHeight = parseFloat(style.height);
      const blockCenterY = blockTop + blockHeight / 2;

      // 计算块中心到视口中心的距离
      const distance = Math.abs(blockCenterY - pdfCenterY);
      if (distance < minDistance) {
        minDistance = distance;
        targetBlock = block;
      }
    }

    // 如果找到对应的块，滚动到对应的 Markdown 段落
    if (targetBlock) {
      const mdElement = mdParagraphRefs.value.get(targetBlock.uniqueId);
      if (mdElement && mdContainer.value) {
        isScrollingPdf = true;
        const mdViewportHeight = mdContainer.value.clientHeight;
        const containerRect = mdContainer.value.getBoundingClientRect();
        const elementRect = mdElement.getBoundingClientRect();
        // 计算元素相对于容器的滚动位置
        const elementTopRelative = elementRect.top - containerRect.top + mdContainer.value.scrollTop;
        // 将元素中心对齐到视口中心
        const targetScrollTop = elementTopRelative + elementRect.height / 2 - mdViewportHeight / 2;

        mdContainer.value.scrollTo({
          top: Math.max(0, targetScrollTop),
          behavior: 'auto',
        });

        if (scrollTimeout) clearTimeout(scrollTimeout);
        scrollTimeout = window.setTimeout(() => {
          isScrollingPdf = false;
        }, 100);
      }
    }
  };

  // 从 Markdown 滚动同步到 PDF
  const syncPdfScrollFromMd = () => {
    if (!pdfContainer.value || !mdContainer.value) return;

    const mdScrollTop = mdContainer.value.scrollTop;
    const mdViewportHeight = mdContainer.value.clientHeight;
    const mdCenterY = mdScrollTop + mdViewportHeight / 2;

    // 找到 Markdown 中心位置对应的段落（最接近视口中心的段落）
    let targetUniqueId: number | null = null;
    let minDistance = Infinity;

    for (const [uniqueId, element] of mdParagraphRefs.value.entries()) {
      if (!element || uniqueId === -1) continue;

      const elementRect = element.getBoundingClientRect();
      const containerRect = mdContainer.value!.getBoundingClientRect();
      // 计算元素相对于容器的滚动位置
      const elementTopRelative = elementRect.top - containerRect.top + mdScrollTop;
      const elementHeight = elementRect.height;
      const elementCenterY = elementTopRelative + elementHeight / 2;

      // 计算段落中心到视口中心的距离
      const distance = Math.abs(elementCenterY - mdCenterY);
      if (distance < minDistance) {
        minDistance = distance;
        targetUniqueId = uniqueId;
      }
    }

    // 如果找到对应的段落，滚动到对应的 PDF 块
    if (targetUniqueId !== null) {
      const block = paraBlocks.value.find(b => b.uniqueId === targetUniqueId);
      if (block && pdfContainer.value) {
        const style = getBlockStyle(block);
        const blockTop = parseFloat(style.top);
        const blockHeight = parseFloat(style.height);
        const pdfViewportHeight = pdfContainer.value.clientHeight;
        const targetScrollTop = blockTop + blockHeight / 2 - pdfViewportHeight / 2;

        isScrollingMd = true;
        pdfContainer.value.scrollTo({
          top: Math.max(0, targetScrollTop),
          behavior: 'auto',
        });

        if (scrollTimeout) clearTimeout(scrollTimeout);
        scrollTimeout = window.setTimeout(() => {
          isScrollingMd = false;
        }, 100);
      }
    }
  };

  // 页码跳转
  const goToPage = async (page: number) => {
    if (page < 1 || page > totalPages.value) return;
    currentPage.value = page;

    // 滚动到指定页面
    if (pdfContainer.value) {
      let cumulativeHeight = 0;
      for (let i = 0; i < page - 1; i++) {
        cumulativeHeight += renderedPageHeights.value[i] || 0;
      }
      pdfContainer.value.scrollTo({ top: cumulativeHeight, behavior: 'smooth' });
    }
  };

  // 上一页
  const prevPage = () => {
    if (currentPage.value > 1) {
      goToPage(currentPage.value - 1);
    }
  };

  // 下一页
  const nextPage = () => {
    if (currentPage.value < totalPages.value) {
      goToPage(currentPage.value + 1);
    }
  };

  // 缩放控制 - 使用 CSS transform，不需要重新渲染
  const zoomIn = () => {
    displayScale.value = Math.min(displayScale.value + 0.1, 3.0);
  };

  const zoomOut = () => {
    displayScale.value = Math.max(displayScale.value - 0.1, 0.5);
  };

  // 计算实际显示的 scale（用于显示百分比）
  const scale = computed(() => renderScale.value * displayScale.value);

  // 根据滚动位置更新当前页码
  const updateCurrentPageFromScroll = () => {
    if (!pdfContainer.value) return;

    const scrollTop = pdfContainer.value.scrollTop;
    let cumulativeHeight = 0;
    let page = 1;

    for (let i = 0; i < renderedPageHeights.value.length; i++) {
      cumulativeHeight += renderedPageHeights.value[i];
      if (scrollTop < cumulativeHeight) {
        page = i + 1;
        break;
      }
    }

    if (page <= totalPages.value) {
      currentPage.value = page;
    }
  };

  // 切换边框显示
  const toggleBlockBorders = () => {
    showBlockBorders.value = !showBlockBorders.value;
  };

  // 过滤后的 Markdown 段落（根据 showHeaderFooter 状态）
  const filteredMdParagraphs = computed(() => {
    if (showHeaderFooter.value) {
      return mdParagraphs.value;
    }
    return mdParagraphs.value.filter(
      para => para.type !== 'header' && para.type !== 'footer'
    );
  });

  // 切换页眉页脚显示
  const toggleHeaderFooter = () => {
    showHeaderFooter.value = !showHeaderFooter.value;
  };

  // 导出 Markdown
  // 更新段落内容
  const updateParagraphContent = (uniqueId: number, newContent: string) => {
    const para = mdParagraphs.value.find(p => p.uniqueId === uniqueId);
    if (para) {
      // 过滤掉空换行：将连续的换行符（\n\n 或更多）替换为单个换行符
      const filteredContent = newContent.replace(/\n{2,}/g, '\n');
      para.content = filteredContent;
    }
  };

  // 开始编辑段落
  const startEditing = (uniqueId: number) => {
    editingParagraphId.value = uniqueId;
  };

  // 结束编辑段落
  const stopEditing = () => {
    const currentEditingId = editingParagraphId.value;
    if (currentEditingId !== null) {
      // 获取当前编辑的段落内容
      const para = mdParagraphs.value.find(p => p.uniqueId === currentEditingId);
      if (para) {
        // 触发编辑完成的回调事件
        emit('paragraphEdit', currentEditingId, para.content);
      }
    }
    editingParagraphId.value = null;
  };

  const exportMarkdown = () => {
    // 根据 showHeaderFooter 状态决定导出的内容
    let contentToExport = '';
    
    if (showHeaderFooter.value) {
      // 如果显示页眉页脚，导出所有段落（包括页眉页脚）
      contentToExport = mdParagraphs.value
        .filter(para => !para.isPageBreak) // 过滤掉页码分隔符
        .map(para => para.content)
        .join('\n\n');
    } else {
      // 如果不显示页眉页脚，只导出主要内容
      contentToExport = mdParagraphs.value
        .filter(para => !para.isPageBreak && para.type !== 'header' && para.type !== 'footer')
        .map(para => para.content)
        .join('\n\n');
    }

    // 创建 Blob 并下载
    const blob = new Blob([contentToExport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `export-${new Date().getTime()}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 监听 loading 状态，延迟 500ms 后取消 PDF loading
  let pdfLoadingTimeout: number | null = null;
  watch(loading, newValue => {
    if (pdfLoadingTimeout) {
      clearTimeout(pdfLoadingTimeout);
    }
    if (newValue) {
      pdfLoading.value = true;
    } else {
      pdfLoadingTimeout = window.setTimeout(() => {
        pdfLoading.value = false;
      }, 1000);
    }
  });

  return {
    // 状态
    loading,
    pdfLoading,
    error,
    pdfCanvas,
    pdfContainer,
    mdContainer,
    paraBlocks,
    mdParagraphs: filteredMdParagraphs,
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
    // 方法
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
    updateCurrentPageFromScroll,
    toggleBlockBorders,
    toggleHeaderFooter,
    updateParagraphContent,
    startEditing,
    stopEditing,
    exportMarkdown,
  };
}
