# PdfViewer 组件

PDF 和 Markdown 双向同步查看器组件。

## 功能特性

- PDF 文档渲染
- Markdown 文档渲染
- PDF 和 Markdown 双向滚动同步
- 点击高亮交互
- 鼠标悬停高亮

## 使用方法

```vue
<template>
  <PdfViewer
    :api-url="'/mock/api.json'"
    :scale="1.5"
    @load="handleLoad"
    @error="handleError"
    @block-click="handleBlockClick"
    @paragraph-click="handleParagraphClick"
  />
</template>

<script setup lang="ts">
import { PdfViewer } from '@/components/pdf-viewer';

const handleLoad = (data) => {
  console.log('数据加载完成', data);
};

const handleError = (error) => {
  console.error('加载错误', error);
};

const handleBlockClick = (index) => {
  console.log('PDF 块点击', index);
};

const handleParagraphClick = (index) => {
  console.log('Markdown 段落点击', index);
};
</script>
```

## Props

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| apiUrl | string | '/mock/api.json' | API 数据 URL |
| scale | number | 1.5 | PDF 缩放比例 |

## Events

| 事件名 | 参数 | 说明 |
|--------|------|------|
| load | data: ApiResponse | 数据加载完成时触发 |
| error | error: Error | 加载错误时触发 |
| blockClick | index: number | PDF 块点击时触发 |
| paragraphClick | index: number | Markdown 段落点击时触发 |

## 类型定义

组件导出了所有相关的类型定义，可以在 TypeScript 中使用：

```typescript
import type {
  ApiResponse,
  ParaBlock,
  PageInfo,
  LayoutData,
  PdfViewerProps,
  PdfViewerEmits,
} from '@/components/pdf-viewer';
```

## 工具函数

组件提供了以下工具函数：

```typescript
import {
  pdfToCanvasCoords,
  getBlockContent,
  parseMarkdownParagraphs,
} from '@/components/pdf-viewer';
```

## 组合式函数

组件提供了 `usePdfViewer` 组合式函数，可以在其他组件中复用逻辑：

```typescript
import { usePdfViewer } from '@/components/pdf-viewer';

const {
  loading,
  error,
  loadData,
  // ... 其他方法和状态
} = usePdfViewer(props, emit);
```

