// PDF 查看器相关类型定义

export interface ApiResponse {
  code: number;
  msg: string;
  data: {
    task_id: string;
    layout_url: string;
    full_md_link: string;
    url: string;
    file_info: {
      pages: number;
      file_size: number;
    };
  };
}

export interface ParaBlock {
  bbox: [number, number, number, number]; // [x0, y0, x1, y1]
  type: 'title' | 'text' | 'header' | 'footer' | 'list' | 'image' | 'page_number';
  angle: number;
  lines: Array<{
    bbox: [number, number, number, number];
    spans: Array<{
      bbox: [number, number, number, number];
      type: string;
      content: string;
    }>;
  }>;
  index: number;
  blocks?: ParaBlock[]; // 用于嵌套块（如 list、image）
}

export interface PageInfo {
  para_blocks: ParaBlock[];
  discarded_blocks?: any[];
  page_size: [number, number]; // [width, height]
  page_idx: number;
}

export interface LayoutData {
  pdf_info: PageInfo[];
  _backend: string;
  _version_name: string;
}

export interface PdfViewerProps {
  apiUrl: string;
  scale: number;
}

export interface PdfViewerEmits {
  load: [data: ApiResponse];
  error: [error: Error];
  blockClick: [index: number];
  paragraphClick: [index: number];
  paragraphEdit: [uniqueId: number, content: string];
}

// Emit 函数类型辅助
export type EmitFn<T> = <K extends keyof T>(event: K, ...args: T[K]) => void;
export type PdfViewerEmitFn = EmitFn<PdfViewerEmits>;

