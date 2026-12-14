declare module 'write-excel-file/browser' {
  type Cell = { value?: string | number | boolean | Date | null; type?: unknown };
  type Row = Cell[];
  type Options = {
    fileName?: string;
    sheets?: string[];
  };
  export default function writeXlsxFile(
    data: Row[] | Row[][],
    options?: Options,
  ): Promise<void>;
}
