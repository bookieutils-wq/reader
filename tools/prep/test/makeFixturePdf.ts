import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';

export async function writeFixturePdf(outPath: string): Promise<void> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 300]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Hello world.', {
    x: 50,
    y: 198,
    size: 14,
    font,
  });
  page.drawText('Next sentence.', {
    x: 150,
    y: 200,
    size: 14,
    font,
  });
  page.drawText('Second line.', {
    x: 50,
    y: 160,
    size: 14,
    font,
  });
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, await doc.save());
}
