// PDF 坐标转换工具

import type { ParaBlock } from '@/types/pdf'

/**
 * 将 PDF 坐标（原点在左下角）转换为 Canvas 坐标（原点在左上角）
 * @param bbox PDF 坐标 [x0, y0, x1, y1]
 * @param pageHeight PDF 页面高度
 * @param scale 缩放比例
 */
export function pdfToCanvasCoords(
  bbox: [number, number, number, number],
  pageHeight: number,
  scale: number = 1
): [number, number, number, number] {
  const [x0, y0, x1, y1] = bbox
  // PDF 坐标系原点在左下角，需要转换为 Canvas 坐标系（原点在左上角）
  return [
    x0 * scale,
    (pageHeight - y1) * scale, // y1 是 PDF 中的上边界
    x1 * scale,
    (pageHeight - y0) * scale  // y0 是 PDF 中的下边界
  ]
}

/**
 * 获取段落块的内容
 */
export function getBlockContent(block: ParaBlock): string {
  return block.lines
    .flatMap(line => line.spans.map(span => span.content))
    .join('')
}
