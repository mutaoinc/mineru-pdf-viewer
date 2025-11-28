<template>
  <PdfViewer
    api-url="/mock/1//api.json"
    :scale="1.5"
    @load="handleLoad"
    @error="handleError"
    @block-click="handleBlockClick"
    @paragraph-click="handleParagraphClick"
    @paragraph-edit="handleParagraphEdit"
  />
</template>

<script setup lang="ts">
  import { PdfViewer } from '@/components/pdf-viewer';
  import type { ApiResponse } from '@/components/pdf-viewer/types';

  const handleLoad = (data: ApiResponse) => {
    console.log('数据加载完成:', data);
  };

  const handleError = (error: Error) => {
    console.error('加载错误:', error);
  };

  const handleBlockClick = (index: number) => {
    console.log('点击了 PDF 文本块:', index);
  };

  const handleParagraphClick = (index: number) => {
    console.log('点击了 Markdown 段落:', index);
  };

  const handleParagraphEdit = (uniqueId: number, content: string) => {
    console.log('段落编辑完成:', uniqueId, content);
  };
</script>
