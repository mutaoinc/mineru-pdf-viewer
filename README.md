# PDF & Markdown 双向同步查看器

基于 Vue 3 + PDF.js + Marked 实现的 PDF 与 Markdown 双向同步高亮与滚动查看器。利用 MinerU 解析 PDF 后的坐标数据，实现左侧 PDF、右侧 Markdown 的精准对应，方便快速核对文档内容。

![预览图片](./preview.png)

## ✨ 核心功能

- 📄 **PDF 渲染** - 使用 PDF.js 高质量渲染 PDF 文档
- 📝 **Markdown 渲染** - 使用 Marked 解析并渲染 Markdown 内容，支持 KaTeX 数学公式
- 🎯 **双向高亮** - 点击 PDF 或 Markdown 段落，对应内容高亮显示
- 🖱️ **鼠标悬停高亮** - 鼠标悬停在内容上时自动高亮对应区域
- 🔄 **双向滚动同步** - 滚动任意一侧，另一侧自动同步到对应位置
- 📍 **精准坐标映射** - 基于 MinerU 输出的坐标数据实现精准对应
- 📑 **页面导航** - 支持上一页/下一页/跳转指定页面
- 🔍 **缩放控制** - 支持放大/缩小 PDF 显示（0.5x - 3.0x）
- 👁️ **边框显示切换** - 可切换显示/隐藏 PDF 文本块边框
- 📋 **页眉页脚控制** - 可切换显示/隐藏 Markdown 中的页眉页脚内容
- ✏️ **段落编辑** - 双击 Markdown 段落即可编辑，支持 Esc/Ctrl+Enter 保存
- 💾 **Markdown 导出** - 一键导出当前 Markdown 内容为文件
- 📄 **页码分隔符** - Markdown 中显示页码分隔符，清晰标识页面边界
- 🎨 **响应式布局** - 左右分屏，支持独立滚动
- ⚡ **性能优化** - 滚动节流处理，流畅的交互体验

## 🛠️ 技术栈

- **前端框架**: Vue 3.5.17
- **PDF 渲染**: PDF.js 5.4.394
- **Markdown 解析**: Marked 17.0.1
- **数学公式**: KaTeX 0.16.25
- **图标库**: FontAwesome 6.7.2
- **构建工具**: Vite 7.0.0
- **类型系统**: TypeScript 5.8.0
- **样式框架**: Tailwind CSS 3.4.1
- **路由管理**: Vue Router 4.5.1 + @wemt/vue3-auto-router 1.0.25
- **包管理器**: pnpm

## 🚀 快速开始

### 环境要求

- Node.js >= 18.0.0
- pnpm >= 8.0.0

### 安装依赖

```bash
# 使用 pnpm 安装依赖
pnpm install
```

### 开发模式

```bash
# 启动开发服务器
pnpm dev
```

### 使用组件

在 Vue 组件中导入并使用 `PdfViewer` 组件：

```vue
<template>
  <PdfViewer
    api-url="/mock/api.json"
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
```

#### Props 说明

- `api-url` (string, 必填): MinerU 解析接口的 URL 地址，返回包含 `layout_url`、`full_md_link` 和 `url` 的 JSON 数据
- `scale` (number, 必填): PDF 渲染的基础缩放比例，建议值 1.0 - 2.0（可通过工具栏进一步缩放）

#### 事件说明

组件支持以下事件（可选监听）：

- `@load`: 数据加载完成时触发，参数为 `ApiResponse`
- `@error`: 加载出错时触发，参数为 `Error`
- `@block-click`: 点击 PDF 文本块时触发，参数为 `index: number`（文本块的 uniqueId）
- `@paragraph-click`: 点击 Markdown 段落时触发，参数为 `index: number`（段落的 uniqueId）
- `@paragraph-edit`: 编辑 Markdown 段落完成时触发（失去焦点、按 Esc 或 Ctrl+Enter），参数为 `uniqueId: number, content: string`

## 🔍 技术实现

### 坐标转换

PDF 坐标系统原点在左下角，浏览器坐标系统原点在左上角，需要进行转换：

```typescript
// PDF 坐标 [x0, y0, x1, y1] 转换为 Canvas 坐标
const canvasY0 = (pageHeight - pdfY1) * scale;
const canvasY1 = (pageHeight - pdfY0) * scale;
```

### 段落映射

通过 `para_blocks[].index` 与 Markdown 段落建立一一对应关系：

- `layout.json` 中的 `para_blocks` 按 `index` 排序
- Markdown 按段落（空行分隔）解析，顺序与 `index` 对应
- 点击或滚动时通过 `index` 查找对应元素

### 滚动同步

使用滚动比例实现双向同步：

```typescript
const scrollRatio = scrollTop / (scrollHeight - clientHeight);
targetScrollTop = scrollRatio * (targetScrollHeight - targetClientHeight);
```

### 性能优化

- 滚动事件使用 150ms 节流
- 使用标志位防止循环触发
- 高亮使用 CSS transition 提升体验
- PDF 缩放使用 CSS transform，无需重新渲染

### Markdown 编辑

- 双击段落进入编辑模式
- 支持 Esc 或 Ctrl+Enter 保存并退出编辑
- 自动过滤连续空行，保持格式整洁
- 编辑完成后触发 `paragraph-edit` 事件

### 工具栏功能

- **PDF 工具栏**：
  - 上一页/下一页按钮
  - 页码输入框（支持直接跳转）
  - 缩放控制（放大/缩小，显示当前缩放百分比）
  - 文本块边框显示/隐藏切换

- **Markdown 工具栏**：
  - 导出 Markdown 文件
  - 页眉页脚显示/隐藏切换

## 📁 项目结构

```
kivii-vue3-template/
├── public/                 # 静态资源
│   ├── favicon.ico        # 网站图标
│   └── pdf.worker.min.mjs # PDF.js Worker 文件
├── mock/                  # 模拟数据目录
│   ├── 1/                 # 示例数据 1
│   │   ├── api.json       # MinerU 解析接口数据
│   │   ├── layout.json    # PDF 坐标和段落信息
│   │   ├── full.md        # 完整的 Markdown 文本
│   │   └── *.pdf          # PDF 原文件
│   ├── 2/                 # 示例数据 2
│   └── 3/                 # 示例数据 3
├── src/
│   ├── components/        # 组件目录
│   │   └── pdf-viewer/    # PDF 查看器组件
│   │       ├── composables/     # 组合式函数
│   │       │   ├── index.ts     # 导出文件
│   │       │   └── usePdfViewer.ts # PDF 查看器核心逻辑
│   │       ├── types/           # 类型定义
│   │       │   └── index.ts     # 类型导出
│   │       ├── utils/           # 工具函数
│   │       │   ├── index.ts     # 导出文件
│   │       │   ├── markdownParser.ts # Markdown 解析工具
│   │       │   └── pdfCoordinates.ts # PDF 坐标转换工具
│   │       ├── index.ts         # 组件导出
│   │       └── PdfViewer.vue    # 主组件
│   ├── composables/       # 全局组合式函数
│   ├── router/            # 路由配置
│   │   ├── auto/          # 自动生成的路由
│   │   │   ├── config.ts  # 路由配置
│   │   │   └── routes.ts  # 路由定义
│   │   ├── guards.ts      # 路由守卫
│   │   └── index.ts       # 路由入口
│   ├── styles/            # 样式文件
│   │   ├── tailwind.css   # Tailwind CSS
│   │   └── fontawesome.css # FontAwesome 样式
│   ├── types/             # TypeScript 类型定义
│   ├── utils/             # 工具函数
│   ├── views/             # 页面组件
│   │   ├── home.vue       # 首页
│   │   └── 404.vue        # 404 页面
│   ├── App.vue            # 根组件
│   └── main.ts            # 应用入口
├── typed-router.d.ts      # 路由类型定义（自动生成）
├── index.html             # HTML 入口文件
├── package.json           # 项目配置
├── package.cjs            # CommonJS 包配置
├── pnpm-lock.yaml         # pnpm 锁文件
├── vite.config.ts         # Vite 配置
├── tailwind.config.js     # Tailwind 配置
├── postcss.config.js      # PostCSS 配置
├── tsconfig.json          # TypeScript 配置
├── tsconfig.app.json      # 应用 TypeScript 配置
└── tsconfig.node.json     # Node TypeScript 配置
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可

MIT License
