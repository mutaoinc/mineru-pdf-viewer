# KaTeX 公式渲染使用说明

PDF Viewer 组件现在支持在 Markdown 中渲染数学公式，使用 KaTeX 库。

## 支持的公式格式

### 1. 行内公式
使用单个 `$` 符号包裹公式：

```markdown
这是一个行内公式 $E = mc^2$，它会在文本中显示。
```

### 2. 块级公式（独立一行）
使用双 `$$` 符号包裹公式：

```markdown
$$
\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}
$$
```

### 3. 代码块公式
使用 math 语言标记的代码块：

````markdown
```math
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
```
````

## 示例

### 行内公式示例
- 勾股定理：$a^2 + b^2 = c^2$
- 二次方程：$x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}$

### 块级公式示例

$$
f(x) = \int_{-\infty}^{\infty} \hat{f}(\xi) e^{2\pi i \xi x} d\xi
$$

$$
\nabla \times \vec{E} = -\frac{\partial \vec{B}}{\partial t}
$$

## 技术实现

- 使用 `katex` 库进行公式渲染
- 支持 `displayMode` 和行内模式
- 设置 `throwOnError: false` 以优雅处理错误
- KaTeX CSS 已在组件中导入

## 注意事项

1. 公式中的特殊字符需要使用反斜杠转义
2. 块级公式前后需要空行以确保正确解析
3. 如果公式渲染失败，会显示原始文本
