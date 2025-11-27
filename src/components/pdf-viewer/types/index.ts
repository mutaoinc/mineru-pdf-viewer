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
  type: 'title' | 'text';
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
}

