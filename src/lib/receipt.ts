/**
 * A contributor's receipt: the words on it, the picture they can keep or send,
 * and handing that picture to the phone.
 */
import { coupleIn, longDate, type Lang, type Payment } from './contribute';
import { COPY } from './contribute-copy';
import { tsh } from './money';

const NETWORK: Record<string, string> = {
  mpesa: 'M-Pesa',
  mixx_yas: 'Mixx by Yas',
  airtel: 'Airtel Money',
  halotel: 'HaloPesa',
  ttcl: 'T-Pesa',
};

export interface ReceiptFacts {
  couple: string;
  firstName: string;
  payment: Payment;
  /** Left out for a gift, which no pledge stands behind. */
  pledge?: { pledged: number; balance: number };
}

/** "Airtel Money, ending 011", "Card", "Cash". */
export function paidWith(p: Payment, lang: Lang): string {
  const t = COPY[lang];
  const name = p.how === 'mobile_money' ? (NETWORK[p.network ?? ''] ?? t.mobile) : t.how[p.how];
  return p.phoneEnding === undefined ? name : `${name}, ${t.endingIn(p.phoneEnding)}`;
}

/** "Wednesday 16 December 2026, 21:27", in Dar es Salaam. */
export function paidAt(iso: string, lang: Lang): string {
  const d = new Date(new Date(iso).getTime() + 3 * 3_600_000);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${longDate(iso, lang)}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}

export function receiptRows(f: ReceiptFacts, lang: Lang): { label: string; value: string }[] {
  const t = COPY[lang];
  return [
    { label: t.to, value: coupleIn(f.couple, lang) },
    ...(f.firstName !== '' ? [{ label: t.from, value: f.firstName }] : []),
    { label: t.paidWith, value: paidWith(f.payment, lang) },
    { label: t.when, value: paidAt(f.payment.at, lang) },
    { label: t.reference, value: f.payment.reference },
    ...(f.payment.transactionId !== undefined ? [{ label: t.networkNumber, value: f.payment.transactionId }] : []),
    ...(f.pledge !== undefined
      ? [{ label: t.yourPledgeNow, value: f.pledge.balance === 0 ? t.pledgeDone : t.pledgeLeft(tsh(f.pledge.balance)) }]
      : []),
  ];
}

const W = 1080;
const PAD = 84;
const COLOUR = { linen: '#F1EADB', paper: '#FFFFFF', herb: '#4F6A42', ink: '#1F2A1A', soft: '#4A5840', rule: '#E0DCC8' };

/** The receipt as a picture, drawn in the page's own typeface. */
export async function receiptImage(f: ReceiptFacts, lang: Lang): Promise<Blob | null> {
  const t = COPY[lang];
  const rows = receiptRows(f, lang);
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d');
  if (c === null) return null;
  await document.fonts?.ready;
  const family = getComputedStyle(document.body).fontFamily;
  const font = (size: number, weight = 400) => {
    c.font = `${weight} ${size}px ${family}`;
  };
  const rowHeight = 92;
  const height = 640 + rows.length * rowHeight + 170;
  canvas.width = W;
  canvas.height = height;

  c.fillStyle = COLOUR.linen;
  c.fillRect(0, 0, W, height);
  c.fillStyle = COLOUR.paper;
  c.beginPath();
  c.roundRect(40, 40, W - 80, height - 80, 36);
  c.fill();

  // The mark, as in the page header.
  c.fillStyle = COLOUR.herb;
  c.beginPath();
  c.roundRect(PAD, 96, 84, 84, 20);
  c.fill();
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 5.5;
  for (const x of [34, 50]) {
    c.beginPath();
    c.arc(PAD + x, 138, 20, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = COLOUR.ink;
  c.textBaseline = 'middle';
  font(40, 500);
  c.fillText('Wedding', PAD + 108, 138);
  c.textAlign = 'right';
  c.fillStyle = COLOUR.soft;
  font(34, 500);
  c.fillText(t.receipt, W - PAD, 138);

  c.textAlign = 'center';
  c.fillStyle = COLOUR.soft;
  font(38);
  c.fillText(t.thanks(f.firstName), W / 2, 300);
  c.fillStyle = COLOUR.ink;
  font(108, 600);
  c.fillText(tsh(f.payment.amount), W / 2, 400);
  c.fillStyle = COLOUR.herb;
  font(36, 600);
  c.fillText(t.receivedStamp, W / 2, 492);

  let y = 600;
  for (const r of rows) {
    c.strokeStyle = COLOUR.rule;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(PAD, y - rowHeight / 2);
    c.lineTo(W - PAD, y - rowHeight / 2);
    c.stroke();
    c.textAlign = 'left';
    c.fillStyle = COLOUR.soft;
    font(34);
    c.fillText(r.label, PAD, y);
    const room = W - PAD * 2 - c.measureText(r.label).width - 40;
    c.textAlign = 'right';
    c.fillStyle = COLOUR.ink;
    let size = 34;
    do {
      font(size, 600);
      size -= 1;
    } while (c.measureText(r.value).width > room && size > 18);
    c.fillText(r.value, W - PAD, y);
    y += rowHeight;
  }
  c.textAlign = 'center';
  c.fillStyle = COLOUR.soft;
  font(30);
  c.fillText(t.receiptFoot, W / 2, height - 110);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export function receiptFile(image: Blob, reference: string): File {
  return new File([image], `wedding-receipt-${reference}.png`, { type: 'image/png' });
}

/** What is sent when a picture cannot be: never the personal link, which opens the pledge. */
export function receiptText(f: ReceiptFacts, lang: Lang): string {
  const t = COPY[lang];
  return [`${t.receipt}: ${tsh(f.payment.amount)}`, ...receiptRows(f, lang).map((r) => `${r.label}: ${r.value}`), 'Wedding by Lockwood'].join('\n');
}

/** Whether this phone's own share sheet takes a picture. */
export function canShareFile(file: File): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}

export function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
