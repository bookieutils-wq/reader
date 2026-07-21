export type HighlightMode = 'sentence' | 'line' | 'word';

export interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WordUnit {
  id: number;
  text: string;
  page: number;
  bbox: BBox;
}

export interface RangeUnit {
  id: number;
  page: number;
  startWordId: number;
  endWordId: number;
  text: string;
}

export interface PreparedPage {
  pageNumber: number;
  width: number;
  height: number;
}

export interface PreparedBook {
  id: string;
  title: string;
  classLabel: string;
  language: string;
  pdfPath: string;
  pages: PreparedPage[];
  words: WordUnit[];
  lines: RangeUnit[];
  sentences: RangeUnit[];
}

export interface LibraryEntry {
  id: string;
  title: string;
  classLabel: string;
  language: string;
  preparedPath: string;
}
