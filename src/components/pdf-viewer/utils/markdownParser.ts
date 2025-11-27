// Markdown 解析工具

/**
 * 将 Markdown 文本按段落分割，并建立与 para_blocks 索引的对应关系
 * @param markdown Markdown 文本
 * @returns 段落数组，每个元素包含内容和对应的索引
 */
export function parseMarkdownParagraphs(
  markdown: string
): Array<{ content: string; index: number }> {
  const lines = markdown.split('\n');
  const paragraphs: Array<{ content: string; index: number }> = [];
  let currentParagraph = '';
  let index = 0;

  for (const line of lines) {
    const trimmedLine = line.trim();

    if (trimmedLine === '') {
      // 空行表示段落结束
      if (currentParagraph) {
        paragraphs.push({ content: currentParagraph, index: index++ });
        currentParagraph = '';
      }
    } else {
      // 累积当前段落
      currentParagraph += (currentParagraph ? '\n' : '') + line;
    }
  }

  // 处理最后一个段落
  if (currentParagraph) {
    paragraphs.push({ content: currentParagraph, index: index++ });
  }

  return paragraphs;
}

