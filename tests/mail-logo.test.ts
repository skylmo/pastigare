import { test } from "node:test";
import assert from "node:assert/strict";
import { mailDiagnostic } from "../src/lib/mail";
import { readLogo, maxLogoBytes } from "../src/lib/event-logo";

test("diagnostica email conserva codice e risposta, senza credenziali o link", () => {
  const old = process.env.SMTP_PASSWORD;
  process.env.SMTP_PASSWORD = 'segretissimo"con-quote';
  try {
    const value = mailDiagnostic(
      Object.assign(new Error('Accesso segretissimo"con-quote token=abc123'), {
        code: "EAUTH",
        responseCode: 535,
        response: "535 Password rejected",
        command: "AUTH PLAIN c2VncmV0bw==",
      }),
    );
    assert.match(value, /EAUTH/);
    assert.match(value, /535/);
    assert.ok(!value.includes("segretissimo"));
    assert.ok(!value.includes("abc123"));
    assert.ok(!value.includes("c2VncmV0bw=="));
  } finally {
    if (old === undefined) delete process.env.SMTP_PASSWORD;
    else process.env.SMTP_PASSWORD = old;
  }
});

test("logo PNG valido, contenuto falso e file troppo grandi rifiutati", async () => {
  const png = await (
    await import("sharp")
  )
    .default({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 20, g: 80, b: 60, alpha: 1 },
      },
    })
    .png()
    .toBuffer();
  assert.match(
    await readLogo(new File([png], "logo.png")),
    /^data:image\/png;base64,/,
  );
  await assert.rejects(
    readLogo(new File(["<svg></svg>"], "logo.png", { type: "image/png" })),
  );
  await assert.rejects(
    readLogo(new File([new Uint8Array(maxLogoBytes + 1)], "big.png")),
  );
  await assert.rejects(
    readLogo(
      new File(
        [Uint8Array.from([255, 216, 255, 192, 0, 8, 8, 0, 1, 0, 1, 3])],
        "truncated.jpg",
      ),
    ),
  );
  const huge = Buffer.from(png);
  huge.writeUInt32BE(100000, 16);
  await assert.rejects(readLogo(new File([huge], "huge.png")));
  await assert.rejects(readLogo(new File([png.subarray(0, 25)], "broken.png")));
});
