import { PDFDocument, PDFFont, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { FullBooking } from "./domain";
import { dateLabel, timeLabel } from "./format";
import { report } from "./reports";
import { mealChoiceLabel } from "./meal-choices";
let fontBytes: Promise<Buffer> | undefined;
async function document() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  fontBytes ??= readFile(
    path.join(
      process.cwd(),
      "node_modules/@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff",
    ),
  );
  const font = await doc.embedFont(await fontBytes, { subset: true });
  doc.setTitle("PastiGare");
  doc.setLanguage("it-IT");
  return { doc, font };
}
function lines(text: string, font: PDFFont, size: number, width: number) {
  const result: string[] = [];
  for (const paragraph of [
    text.replace(/\s+/g, " ").replace(/[\x00-\x1F]/g, ""),
  ]) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      if (line && font.widthOfTextAtSize(line + " " + word, size) > width) {
        result.push(line);
        line = "";
      }
      if (line) line += " ";
      for (const char of word) {
        if (font.widthOfTextAtSize(line + char, size) > width && line) {
          result.push(line);
          line = "";
        }
        line += char;
      }
    }
    result.push(line);
  }
  return result;
}
export async function ticketPdf(
  b: FullBooking,
  dayId?: string,
  mealId?: string,
) {
  const { doc, font } = await document();
  const bold = await doc.embedFont(
    await readFile(
      path.join(
        process.cwd(),
        "node_modules/@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff",
      ),
    ),
    { subset: true },
  );
  const meals = b.meals
    .filter(
      (m) => (!dayId || m.dayId === dayId) && (!mealId || m.id === mealId),
    )
    .sort(
      (a, c) =>
        a.day.date.localeCompare(c.day.date) ||
        a.participant.number - c.participant.number,
    );
  const margin = 20,
    w = (595.28 - 2 * margin) / 2,
    h = (841.89 - 2 * margin) / 5;
  let page = doc.addPage([595.28, 841.89]);
  for (const [index, m] of meals.entries()) {
    if (index > 0 && index % 10 === 0) page = doc.addPage([595.28, 841.89]);
    const slot = index % 10,
      x = margin + (slot % 2) * w,
      top = 841.89 - margin - Math.floor(slot / 2) * h;
    page.drawRectangle({
      x,
      y: top - h,
      width: w,
      height: h,
      borderWidth: 0.5,
      borderColor: rgb(0.55, 0.55, 0.55),
    });
    page.drawText(dateLabel(m.day.date), {
      x: x + 12,
      y: top - 19,
      font: bold,
      size: 10,
    });
    const code = m.tickets[0]?.code || "";
    const codeSize = code.length === 6 ? 12 : 8;
    page.drawText(code, {
      x: x + w - 12 - bold.widthOfTextAtSize(code, codeSize),
      y: top - 19,
      font: bold,
      size: codeSize,
    });
    const categoryOrder =
      b.event.days.find((d) => d.id === m.dayId)?.categories.map((c) => c.id) ||
      [];
    const choices = [...m.choices].sort(
      (a, c) =>
        categoryOrder.indexOf(a.categoryId) -
        categoryOrder.indexOf(c.categoryId),
    );
    const fields = [
      { text: b.society.name, strong: true },
      {
        text: m.participant.name || "Atleta " + m.participant.number,
        strong: true,
      },
      ...choices.map((c) => ({ text: mealChoiceLabel(c), strong: false })),
      ...(m.notes ? [{ text: "Note: " + m.notes, strong: true }] : []),
    ];
    let size = 10;
    const wrap = () =>
      fields.flatMap((field, i) =>
        lines(field.text, field.strong ? bold : font, size, w - 24).map(
          (text, j) => ({
            text,
            font: field.strong ? bold : font,
            gap: j === 0 && i === 2 ? 4 : 0,
          }),
        ),
      );
    let wrapped = wrap();
    while (wrapped.length * size * 1.2 + 4 > h - 40 && size > 5) {
      size -= 0.5;
      wrapped = wrap();
    }
    if (wrapped.length * size * 1.2 + 4 > h - 40)
      throw new Error(
        "Testi troppo lunghi per dieci tagliandi A4. Abbrevia le descrizioni dei piatti.",
      );
    let y = top - 35;
    for (const line of wrapped) {
      y -= line.gap;
      page.drawText(line.text, { x: x + 12, y, size, font: line.font });
      y -= size * 1.2;
    }
  }
  doc.getPages().forEach((p, i) =>
    p.drawText(`${i + 1} / ${doc.getPageCount()}`, {
      x: 558,
      y: 7,
      font,
      size: 6,
    }),
  );
  return doc.save();
}
export async function operationalPdf(
  data: Awaited<ReturnType<typeof report>>,
  dayLabel: string,
) {
  const { doc, font } = await document();
  let page = doc.addPage([595.28, 841.89]),
    y = 752;
  const generated = timeLabel(new Date());
  function header() {
    page.drawText("Elenco ritiri — " + dayLabel, {
      x: 35,
      y: 804,
      size: 15,
      font,
    });
    page.drawText(
      "Generato il " + generated + " · [ ] da ritirare / [X] ritirato",
      { x: 35, y: 782, size: 9, font },
    );
  }
  header();
  for (const m of data.kitchen.sort(
    (a, b) =>
      a.booking.society.name.localeCompare(b.booking.society.name) ||
      a.participant.number - b.participant.number,
  )) {
    const paid = m.booking.status === "PAID";
    const text = [
      `${m.collectedAt ? "[X]" : "[ ]"} ${m.booking.society.name} — ${m.participant.name || "Atleta " + m.participant.number}`,
      m.choices.map((c) => c.categoryName + ": " + c.optionName).join(" · "),
      ...(m.notes ? ["Note: " + m.notes] : []),
      paid
        ? "PAGATO · Codice: " + m.tickets[0]?.code
        : m.booking.ticketsReleased
          ? "DA SALDARE IN SEDE · Codice: " + m.tickets[0]?.code
          : "NON PAGATO — NON CONSEGNARE",
      ...(m.collectedAt ? ["Ritirato il " + timeLabel(m.collectedAt)] : []),
    ];
    const wrapped = text.flatMap((t) => lines(t, font, 9, 515));
    const height = wrapped.length * 13 + 18;
    if (y - height < 44) {
      page = doc.addPage([595.28, 841.89]);
      y = 752;
      header();
    }
    wrapped.forEach((line, i) =>
      page.drawText(line, { x: 35, y: y - i * 13, size: 9, font }),
    );
    y -= height;
    page.drawLine({
      start: { x: 35, y: y + 8 },
      end: { x: 560, y: y + 8 },
      thickness: 0.4,
      color: rgb(0.6, 0.6, 0.6),
    });
  }
  doc
    .getPages()
    .forEach((p, i) =>
      p.drawText(
        `Le annotazioni cartacee vanno riportate online. Pagina ${i + 1} / ${doc.getPageCount()}`,
        { x: 35, y: 22, size: 8, font },
      ),
    );
  return doc.save();
}
