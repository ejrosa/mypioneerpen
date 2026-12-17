// Client-side letter and envelope PDFs for the native share sheet.
// jsPDF only embeds the standard PDF fonts, so each on-screen font maps
// to the closest built-in face. The browser print path is unchanged and
// still uses the real CSS font stacks.
import { jsPDF } from 'jspdf';

const PDF_FONTS = {
  'classic-serif': { family: 'times', style: 'normal' },
  'modern-serif': { family: 'times', style: 'normal' },
  'warm-serif': { family: 'times', style: 'normal' },
  'clean-sans': { family: 'helvetica', style: 'normal' },
  'handwritten': { family: 'times', style: 'italic' },
};

function pdfBase64(doc) {
  const uri = doc.output('datauristring');
  const comma = uri.indexOf(',');
  return comma === -1 ? uri : uri.slice(comma + 1);
}

function writeWrapped(doc, text, x, y, maxWidth, lineHeight, bottom, margin) {
  const lines = doc.splitTextToSize(text || '', maxWidth);
  let cursor = y;
  lines.forEach((line) => {
    if (cursor > bottom) {
      doc.addPage();
      cursor = margin;
    }
    doc.text(line, x, cursor);
    cursor += lineHeight;
  });
  return cursor;
}

export function buildLetterPdf({ paperSize, fontId, fontSizePt, date, greeting, body }) {
  const format = paperSize === 'a4' ? 'a4' : 'letter';
  const doc = new jsPDF({ unit: 'pt', format, orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  // ~22mm on A4, 1 inch on US Letter — same margins as the print stylesheet.
  const margin = paperSize === 'a4' ? 62 : 72;
  const font = PDF_FONTS[fontId] || PDF_FONTS['classic-serif'];
  const size = Number(fontSizePt) || 12;
  const lineHeight = size * 1.6;

  doc.setTextColor(28, 27, 23);
  doc.setFont(font.family, font.style);
  doc.setFontSize(size);

  let y = margin;
  if (date) {
    doc.text(String(date), pageWidth - margin, y, { align: 'right' });
    y += lineHeight * 2;
  }

  doc.text(greeting || 'Hello,', margin, y);
  y += lineHeight * 1.5;

  const paragraphs = String(body || '').split('\n');
  paragraphs.forEach((paragraph, index) => {
    y = writeWrapped(
      doc,
      paragraph,
      margin,
      y,
      pageWidth - margin * 2,
      lineHeight,
      pageHeight - margin,
      margin
    );
    if (index < paragraphs.length - 1) y += lineHeight * 0.35;
  });

  return pdfBase64(doc);
}

export function buildEnvelopePdf({ paperSize, returnAddress, recipientAddress }) {
  // DL envelope is 220 × 110 mm. #10 is 9.5 × 4.125 in.
  // Pass the size as [width, height] in points and keep orientation
  // portrait so jsPDF does not swap the axes.
  const format = paperSize === 'a4' ? [623.6, 311.8] : [684, 297];
  const doc = new jsPDF({ unit: 'pt', format, orientation: 'portrait' });
  doc.setTextColor(28, 27, 23);
  doc.setFont('times', 'normal');

  const returnX = paperSize === 'a4' ? 28 : 27;
  const returnY = paperSize === 'a4' ? 36 : 32;
  doc.setFontSize(10);
  String(returnAddress || '').split('\n').forEach((line, i) => {
    doc.text(line, returnX, returnY + i * 13);
  });

  const recipX = paperSize === 'a4' ? 269 : 288;
  const recipY = paperSize === 'a4' ? 140 : 136;
  doc.setFontSize(12);
  String(recipientAddress || '').split('\n').forEach((line, i) => {
    doc.text(line, recipX, recipY + i * 16);
  });

  return pdfBase64(doc);
}
