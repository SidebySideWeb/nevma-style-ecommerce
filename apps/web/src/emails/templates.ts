import { emailCopy } from './copy';
import { brandHtml, textToParagraphs } from './layout';

export type RenderedEmail = { subject: string; text: string; html: string };

export function renderNotifyConfirm(dropCode: string, dropName: string): RenderedEmail {
  const subject = emailCopy.notifyConfirm.subject(dropCode);
  const text = emailCopy.notifyConfirm.text(dropName, dropCode);
  return {
    subject,
    text,
    html: brandHtml({ title: subject, paragraphs: textToParagraphs(text) }),
  };
}

export function renderNewsletterConfirm(): RenderedEmail {
  const subject = emailCopy.newsletterConfirm.subject;
  const text = emailCopy.newsletterConfirm.text;
  return {
    subject,
    text,
    html: brandHtml({ title: subject, paragraphs: textToParagraphs(text) }),
  };
}

export function renderContactConfirm(): RenderedEmail {
  const subject = emailCopy.contactConfirm.subject;
  const text = emailCopy.contactConfirm.text;
  return {
    subject,
    text,
    html: brandHtml({ title: subject, paragraphs: textToParagraphs(text) }),
  };
}

export function renderContactCare(input: {
  name: string;
  email: string;
  topic: string;
  message: string;
  orderNumber?: string;
  reference?: string;
}): RenderedEmail {
  const subject = emailCopy.contactCare.subject(input.topic);
  const text = emailCopy.contactCare.text(input);
  return {
    subject,
    text,
    html: brandHtml({ title: subject, paragraphs: textToParagraphs(text) }),
  };
}

export function renderDropOpen(dropCode: string, dropName: string, url: string): RenderedEmail {
  const subject = emailCopy.dropOpen.subject(dropCode, dropName);
  const text = emailCopy.dropOpen.text(dropCode, dropName, url);
  return {
    subject,
    text,
    html: brandHtml({
      title: subject,
      paragraphs: textToParagraphs(text),
      cta: { label: 'See the drop', href: url },
    }),
  };
}

export function renderPieceNotifyConfirm(title: string, dayAtTime?: string): RenderedEmail {
  const subject = emailCopy.pieceNotifyConfirm.subject(title);
  const text = emailCopy.pieceNotifyConfirm.text(title, dayAtTime);
  return {
    subject,
    text,
    html: brandHtml({ title: subject, paragraphs: textToParagraphs(text) }),
  };
}

export function renderPieceOpen(title: string, url: string): RenderedEmail {
  const subject = emailCopy.pieceOpen.subject(title);
  const text = emailCopy.pieceOpen.text(title, url);
  return {
    subject,
    text,
    html: brandHtml({
      title: subject,
      paragraphs: textToParagraphs(text),
      cta: { label: 'See the piece', href: url },
    }),
  };
}

export function renderLastPiece(title: string, url: string): RenderedEmail {
  const subject = emailCopy.lastPiece.subject(title);
  const text = emailCopy.lastPiece.text(title, url);
  return {
    subject,
    text,
    html: brandHtml({
      title: subject,
      paragraphs: textToParagraphs(text),
      cta: { label: 'See the piece', href: url },
    }),
  };
}

export function renderPreorderConfirm(input: {
  firstName: string;
  pieceTitle: string;
  colour: string;
  size: string;
  dropCode: string;
  reference: string;
  url: string;
}): RenderedEmail {
  const subject = emailCopy.preorderConfirm.subject(input.pieceTitle);
  const text = emailCopy.preorderConfirm.text(input);
  return {
    subject,
    text,
    html: brandHtml({
      title: subject,
      paragraphs: textToParagraphs(text),
      cta: { label: 'See the piece', href: input.url },
    }),
  };
}

export function renderPreorderAvailable(input: {
  pieceTitle: string;
  colour: string;
  size: string;
  url: string;
}): RenderedEmail {
  const subject = emailCopy.preorderAvailable.subject(input.pieceTitle, input.size);
  const text = emailCopy.preorderAvailable.text(input);
  return {
    subject,
    text,
    html: brandHtml({
      title: subject,
      paragraphs: textToParagraphs(text),
      cta: { label: 'Buy it now', href: input.url },
    }),
  };
}

export function renderPreorderStaff(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  pieceTitle: string;
  colour: string;
  size: string;
  handle: string;
  dropCode?: string;
}): RenderedEmail {
  const subject = emailCopy.preorderStaff.subject(input.pieceTitle, input.size);
  const text = emailCopy.preorderStaff.text(input);
  return {
    subject,
    text,
    html: brandHtml({ title: subject, paragraphs: textToParagraphs(text) }),
  };
}
