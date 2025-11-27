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
  // MinerU 输出的坐标已经是正常坐标系（原点在左上角），直接缩放即可
  return [
    x0 * scale,
    y0 * scale,
    x1 * scale,
    y1 * scale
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
