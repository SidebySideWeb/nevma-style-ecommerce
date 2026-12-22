/**
 * All outbound email copy in one place for NEVMA to review.
 * Edit subjects and bodies here; templates pull from this file.
 */

export const emailCopy = {
  brand: {
    fromName: 'NEVMA Style',
    signOff: '- NEVMA Style · London',
    footerNote: 'NEVMA Style · London. Limited by design.',
  },

  /** Shopper confirmation after notify-me (home / piece). */
  notifyConfirm: {
    subject: (dropCode: string) => `You’re on the list · ${dropCode}`,
    text: (dropName: string, dropCode: string) =>
      [
        `You’re on the list.`,
        ``,
        `We’ll email you the moment ${dropCode} · ${dropName} opens.`,
        `No newsletter unless you asked for the letter.`,
        ``,
        `- NEVMA Style · London`,
      ].join('\n'),
  },

  /** Shopper confirmation after footer subscribe. */
  newsletterConfirm: {
    subject: 'NEVMA Style letter',
    text: [
      `You’re on the NEVMA Style letter.`,
      ``,
      `Stories and early looks, about once a month. Unsubscribe any time from the link in each email.`,
      ``,
      `- NEVMA Style · London`,
    ].join('\n'),
  },

  /** Shopper confirmation after contact form. */
  contactConfirm: {
    subject: 'We have your message',
    text: [
      `Thank you. Your message reached client care; we’ll reply by tomorrow evening.`,
      ``,
      `- NEVMA Style · London`,
    ].join('\n'),
  },

  /** Internal: new contact message to client care. */
  contactCare: {
    subject: (topic: string) => `Client care · ${topic}`,
    text: (input: {
      name: string;
      email: string;
      topic: string;
      message: string;
      orderNumber?: string;
      reference?: string;
    }) =>
      [
        `New message from the site.`,
        ``,
        `From: ${input.name} <${input.email}>`,
        `Topic: ${input.topic}`,
        input.orderNumber ? `Order: ${input.orderNumber}` : null,
        input.reference ? `Reference: ${input.reference}` : null,
        ``,
        input.message,
      ]
        .filter(Boolean)
        .join('\n'),
  },

  /** Drop has opened - sent once per notify request, then the request is deleted. */
  dropOpen: {
    subject: (dropCode: string, dropName: string) => `${dropCode} · ${dropName} is open`,
    text: (dropCode: string, dropName: string, url: string) =>
      [
        `${dropCode} · ${dropName} is open.`,
        ``,
        `See the pieces and buy while they last:`,
        url,
        ``,
        `This was the one email you asked for. We won’t write again about this drop.`,
        ``,
        `- NEVMA Style · London`,
      ].join('\n'),
  },

  /** Piece notify-me confirmation (piece opens later than its drop, or unpublished in an open drop). */
  pieceNotifyConfirm: {
    subject: (title: string) => `You’re on the list · ${title}`,
    text: (title: string, dayAtTime?: string) =>
      [
        `You’re on the list.`,
        ``,
        dayAtTime
          ? `We’ll email you the moment ${title} opens, ${dayAtTime}.`
          : `We’ll email you the moment ${title} opens.`,
        `No newsletter unless you asked for the letter.`,
        ``,
        `- NEVMA Style · London`,
      ].join('\n'),
  },

  /** Piece has opened - sent once per notify request, then the request is deleted. */
  pieceOpen: {
    subject: (title: string) => `${title} is open`,
    text: (title: string, url: string) =>
      [
        `${title} is open. Numbered, made once.`,
        ``,
        `See the piece:`,
        url,
        ``,
        `This was the one email you asked for.`,
        ``,
        `- NEVMA Style · London`,
      ].join('\n'),
  },

  /** Wishlist last-piece alert. */
  lastPiece: {
    subject: (title: string) => `Last one · ${title}`,
    text: (title: string, url: string) =>
      [
        `${title} is down to its last one.`,
        ``,
        `You saved it on your wishlist. If you still want it:`,
        url,
        ``,
        `- NEVMA Style · London`,
      ].join('\n'),
  },

  /** Preorder confirmation (no payment). */
  preorderConfirm: {
    subject: (pieceTitle: string) => `Preorder received · ${pieceTitle}`,
    text: (input: {
      firstName: string;
      pieceTitle: string;
      colour: string;
      size: string;
      dropCode: string;
      reference: string;
    }) =>
      [
        `Hello ${input.firstName},`,
        ``,
        `We have your preorder.`,
        ``,
        `Piece: ${input.pieceTitle}`,
        `Colour: ${input.colour}`,
        `Size: ${input.size}`,
        input.dropCode ? `Drop: ${input.dropCode}` : null,
        input.reference ? `Reference: ${input.reference}` : null,
        ``,
        `No payment has been taken. We'll email you as soon as ${input.pieceTitle} is available in size ${input.size}; then you can buy it through the shop as usual.`,
        ``,
        `Changed your mind? Reply to this email and we'll remove you.`,
        ``,
        `- NEVMA Style · London`,
      ]
        .filter((l) => l !== null)
        .join('\n'),
  },

  /** Size now buyable for a waiting preorder. */
  preorderAvailable: {
    subject: (pieceTitle: string, size: string) => `Available now · ${pieceTitle}, size ${size}`,
    text: (input: { pieceTitle: string; colour: string; size: string; url: string }) =>
      [
        `${input.pieceTitle} in ${input.colour}, size ${input.size}, is available now.`,
        ``,
        `Numbered pieces go fast; this email does not hold one for you.`,
        ``,
        `Buy it now:`,
        input.url,
        ``,
        `- NEVMA Style · London`,
      ].join('\n'),
  },

  /** Optional staff ping for a new preorder. */
  preorderStaff: {
    subject: (pieceTitle: string, size: string) => `New preorder · ${pieceTitle} · ${size}`,
    text: (input: {
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      pieceTitle: string;
      colour: string;
      size: string;
      handle: string;
      dropCode?: string;
    }) =>
      [
        `New preorder from the site.`,
        ``,
        `Name: ${input.firstName} ${input.lastName}`,
        `Email: ${input.email}`,
        `Phone: ${input.phone}`,
        `Piece: ${input.pieceTitle}`,
        `Colour: ${input.colour}`,
        `Size: ${input.size}`,
        `Handle: ${input.handle}`,
        input.dropCode ? `Drop: ${input.dropCode}` : null,
      ]
        .filter((l) => l !== null)
        .join('\n'),
  },
} as const;
