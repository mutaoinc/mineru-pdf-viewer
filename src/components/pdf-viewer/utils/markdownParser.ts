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
  let inListBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();
    const nextLine = i < lines.length - 1 ? lines[i + 1].trim() : '';

    if (trimmedLine === '') {
      // 空行表示段落结束
      if (currentParagraph) {
        paragraphs.push({ content: currentParagraph, index: index++ });
        currentParagraph = '';
        inListBlock = false;
      }
    } else {
      // 检测是否是列表项（以两个空格结尾的行，表示 Markdown 的硬换行）
      const isListItem = line.endsWith('  ') && nextLine !== '';
      
      if (isListItem) {
        // 列表项：每行作为独立段落
        if (currentParagraph) {
          paragraphs.push({ content: currentParagraph, index: index++ });
        }
        paragraphs.push({ content: line.trimEnd(), index: index++ });
        currentParagraph = '';
        inListBlock = true;
      } else if (inListBlock && trimmedLine !== '' && !line.startsWith('#')) {
        // 在列表块中的非空行，作为独立段落
        if (currentParagraph) {
          paragraphs.push({ content: currentParagraph, index: index++ });
        }
        paragraphs.push({ content: line, index: index++ });
        currentParagraph = '';
      } else {
        // 普通段落：累积多行
        currentParagraph += (currentParagraph ? '\n' : '') + line;
        inListBlock = false;
      }
    }
  }

  // 处理最后一个段落
  if (currentParagraph) {
    paragraphs.push({ content: currentParagraph, index: index++ });
  }

  return paragraphs;
}

