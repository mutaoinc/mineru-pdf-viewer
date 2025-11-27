# PDF & Markdown 双向同步查看器

基于 Vue 3 + PDF.js + Marked 实现的 PDF 与 Markdown 双向同步高亮与滚动查看器。利用 MinerU 解析 PDF 后的坐标数据，实现左侧 PDF、右侧 Markdown 的精准对应，方便快速核对文档内容。

## ✨ 核心功能

- 📄 **PDF 渲染** - 使用 PDF.js 高质量渲染 PDF 文档
- 📝 **Markdown 渲染** - 使用 Marked 解析并渲染 Markdown 内容
- 🎯 **双向高亮** - 点击 PDF 或 Markdown 段落，对应内容高亮显示
- 🔄 **双向滚动同步** - 滚动任意一侧，另一侧自动同步到对应位置
- 📍 **精准坐标映射** - 基于 MinerU 输出的坐标数据实现精准对应
- 🎨 **响应式布局** - 左右分屏，支持独立滚动
- ⚡ **性能优化** - 滚动节流处理，流畅的交互体验

## 🛠️ 技术栈

- **前端框架**: Vue 3.5.17
- **PDF 渲染**: PDF.js 5.4.394
- **Markdown 解析**: Marked 17.0.1
- **构建工具**: Vite 7.0.0
- **类型系统**: TypeScript 5.8.0
- **样式框架**: Tailwind CSS 3.4.1
- **路由管理**: Vue Router 4.5.1
- **包管理器**: pnpm

## 📁 项目结构

```
kivii-vue3-template/
├── public/                 # 静态资源
│   └── favicon.ico
├── src/
│   ├── components/         # 组件目录
│   ├── composables/        # 组合式函数
│   ├── router/            # 路由配置
│   │   └── auto/          # 自动生成的路由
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
├── package.json           # 项目配置
├── vite.config.ts         # Vite 配置
├── tailwind.config.js     # Tailwind 配置
└── tsconfig.json          # TypeScript 配置
```

## 🚀 快速开始

### 环境要求

- Node.js >= 18.0.0
- pnpm >= 8.0.0

### 安装依赖

```bash
# 使用 pnpm 安装依赖（已完成，无需重复安装）
pnpm install
```

### 开发模式

```bash
# 启动开发服务器
pnpm dev
```

访问 [http://localhost:5173](http://localhost:5173) 查看应用，点击"打开 PDF 查看器"按钮进入主功能页面。

### 构建生产版本

```bash
# 构建生产版本
pnpm build

# 预览生产构建
pnpm preview
```

### 类型检查

```bash
# 运行 TypeScript 类型检查
pnpm type-check
```

## 📖 使用指南

### 功能说明

1. **PDF 高亮与同步**
   - 点击 PDF 中的任意文本块，该块会高亮显示
   - 右侧 Markdown 会自动滚动到对应段落并高亮
   - 滚动 PDF 时，Markdown 会按比例同步滚动

2. **Markdown 高亮与同步**
   - 点击 Markdown 中的任意段落，该段落会高亮显示
   - 左侧 PDF 会自动滚动到对应区域并高亮
   - 滚动 Markdown 时，PDF 会按比例同步滚动

3. **数据格式**
   - `mock/api.json`: MinerU 解析接口数据
   - `mock/layout.json`: PDF 坐标和段落信息
   - `mock/full.md`: 完整的 Markdown 文本
   - `mock/*.pdf`: PDF 原文件

### 自定义数据

如需使用自己的 PDF 文档：

1. 使用 MinerU 解析 PDF，获取 `layout.json` 和 `full.md`
2. 将文件放入 `mock/` 目录
3. 更新 `mock/api.json` 中的文件路径
4. 刷新页面即可查看

## 🔧 配置说明

### Vite 配置

- 支持 Vue 3 和 TypeScript
- 集成 Vue DevTools
- 配置路径别名 `@` 指向 `src` 目录
- 自动路由插件

### Tailwind 配置

- 扫描 `src` 目录下的所有 Vue、JS、TS 文件
- 支持响应式设计
- 可扩展主题配置

### TypeScript 配置

- 严格的类型检查
- 支持 Vue 3 类型推导
- 路径映射支持

## 🔍 技术实现

### 坐标转换

PDF 坐标系统原点在左下角，浏览器坐标系统原点在左上角，需要进行转换：

```typescript
// PDF 坐标 [x0, y0, x1, y1] 转换为 Canvas 坐标
const canvasY0 = (pageHeight - pdfY1) * scale
const canvasY1 = (pageHeight - pdfY0) * scale
```

### 段落映射

通过 `para_blocks[].index` 与 Markdown 段落建立一一对应关系：

- `layout.json` 中的 `para_blocks` 按 `index` 排序
- Markdown 按段落（空行分隔）解析，顺序与 `index` 对应
- 点击或滚动时通过 `index` 查找对应元素

### 滚动同步

使用滚动比例实现双向同步：

```typescript
const scrollRatio = scrollTop / (scrollHeight - clientHeight)
targetScrollTop = scrollRatio * (targetScrollHeight - targetClientHeight)
```

### 性能优化

- 滚动事件使用 150ms 节流
- 使用标志位防止循环触发
- 高亮使用 CSS transition 提升体验

## 📝 项目结构

```
src/
├── types/
│   └── pdf.ts              # PDF 相关类型定义
├── utils/
│   ├── markdownParser.ts   # Markdown 解析工具
│   └── pdfCoordinates.ts   # PDF 坐标转换工具
└── views/
    ├── home.vue            # 首页
    └── pdf/
        └── viewer.vue      # PDF 查看器主组件
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可

MIT License