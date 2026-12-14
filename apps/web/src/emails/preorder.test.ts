import { describe, expect, it } from 'vitest';
import { renderPreorderAvailable, renderPreorderConfirm } from './templates';

describe('preorder emails', () => {
  it('confirm has subject and no raw tags', () => {
    const mail = renderPreorderConfirm({
      firstName: 'Alex',
      pieceTitle: 'Tee · Black',
      colour: 'Black',
      size: 'M',
      dropCode: 'STYLE 002',
      reference: 'NV-1',
      url: 'https://example.com/pieces/tee',
    });
    expect(mail.subject).toContain('Preorder received');
    expect(mail.text).toContain('Alex');
    expect(mail.text).toContain('No payment has been taken');
    expect(mail.html).not.toMatch(/<\s*script/i);
    expect(mail.html).toContain('See the piece');
  });

  it('available has buy CTA', () => {
    const mail = renderPreorderAvailable({
      pieceTitle: 'Tee · Black',
      colour: 'Black',
      size: 'L',
      url: 'https://example.com/pieces/tee?size=L',
    });
    expect(mail.subject).toContain('Available now');
    expect(mail.text).toContain('does not hold one');
    expect(mail.html).toContain('Buy it now');
  });
});
