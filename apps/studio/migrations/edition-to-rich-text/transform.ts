/** Plain edition string → Sanity productText blocks. One paragraph per non-empty line. */

export type EditionSpan = { _type: 'span'; _key: string; text: string; marks: string[] };
export type EditionBlock = {
  _type: 'block';
  _key: string;
  style: 'normal';
  markDefs: [];
  children: EditionSpan[];
};

export function editionStringToBlocks(input: string): EditionBlock[] {
  const lines = (input || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.map((text, i) => ({
    _type: 'block',
    _key: `e${i + 1}`,
    style: 'normal',
    markDefs: [],
    children: [{ _type: 'span', _key: `s${i + 1}`, text, marks: [] }],
  }));
}
