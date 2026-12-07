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

test("sendmail: stesso comando del test, MIME con PDF, stderr, uscita nonzero e timeout", async () => {
  const { spawn } = await import("node:child_process");
  const { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } =
    await import("node:fs");
  const path = await import("node:path");
  const { sendConfiguredMail, submitSendmail, mailConfigured } =
    await import("../src/lib/mail-transport");
  mkdirSync("artifacts", { recursive: true });
  const folder = mkdtempSync(path.resolve("artifacts/sendmail-"));
  const capture = path.join(folder, "captured.json");
  const script = path.join(folder, "fake-sendmail.cjs");
  const keys = ["MAIL_TRANSPORT", "SMTP_FROM", "SMTP_HOST", "SENDMAIL_PATH"];
  const old = keys.map((k) => process.env[k]);
  const launcher = ((_command: string, args: string[], options: object) =>
    spawn(process.execPath, [script, ...args], {
      ...options,
      env: { ...process.env, CAPTURE: capture },
    })) as typeof spawn;
  try {
    delete process.env.MAIL_TRANSPORT;
    process.env.SMTP_FROM = "My Food <mittente@example.test>";
    delete process.env.SMTP_HOST;
    assert.equal(mailConfigured(), true);
    writeFileSync(
      script,
      `const fs=require('node:fs');let input='';process.stdin.on('data',c=>input+=c);process.stdin.on('end',()=>{fs.writeFileSync(process.env.CAPTURE,JSON.stringify({args:process.argv.slice(2),input}));process.stderr.write('avviso non fatale');});`,
    );
    const result = await sendConfiguredMail(
      {
        from: process.env.SMTP_FROM,
        to: "destinatario@example.test",
        subject: "Prova",
        text: "Test",
        attachments: [
          {
            filename: "tagliandi.pdf",
            content: Buffer.from("%PDF-1.4 prova"),
            contentType: "application/pdf",
          },
        ],
      },
      launcher,
    );
    assert.deepEqual(result.accepted, ["destinatario@example.test"]);
    const sent = JSON.parse(readFileSync(capture, "utf8"));
    assert.deepEqual(sent.args, [
      "-i",
      "-f",
      "mittente@example.test",
      "destinatario@example.test",
    ]);
    assert.match(sent.input, /Content-Type: application\/pdf/);
    assert.match(sent.input, /filename=tagliandi.pdf/);
    assert.match(
      sent.input,
      new RegExp(Buffer.from("%PDF-1.4 prova").toString("base64")),
    );
    writeFileSync(
      script,
      `process.stdin.resume();process.stdin.on('end',()=>{process.stderr.write('Relay rifiutato token=abc123');process.exitCode=75;});`,
    );
    await assert.rejects(
      sendConfiguredMail(
        {
          from: process.env.SMTP_FROM,
          to: "destinatario@example.test",
          text: "test",
        },
        launcher,
      ),
      (error: unknown) => {
        const e = error as Error & {
          code: string;
          exitCode: number;
          stderr: string;
        };
        assert.equal(e.code, "ESENDMAIL");
        assert.equal(e.exitCode, 75);
        assert.match(e.stderr, /Relay rifiutato/);
        const diagnostic = mailDiagnostic(e);
        assert.match(diagnostic, /exitCode/);
        assert.ok(!diagnostic.includes("abc123"));
        return true;
      },
    );
    writeFileSync(script, `process.stdin.resume();setInterval(()=>{},1000);`);
    await assert.rejects(
      submitSendmail(
        Buffer.from("test"),
        "mittente@example.test",
        ["destinatario@example.test"],
        launcher,
        250,
      ),
      { code: "ETIMEDOUT" },
    );
    process.env.SENDMAIL_PATH = path.join(folder, "inesistente");
    await assert.rejects(
      submitSendmail(Buffer.from("test"), "mittente@example.test", [
        "destinatario@example.test",
      ]),
      { code: "ENOENT" },
    );
    await assert.rejects(
      submitSendmail(Buffer.from("test"), "mittente@example.test", [
        "-opzione",
      ]),
    );
    process.env.MAIL_TRANSPORT = "smtp";
    assert.equal(mailConfigured(), false);
  } finally {
    keys.forEach((k, i) => {
      if (old[i] === undefined) delete process.env[k];
      else process.env[k] = old[i];
    });
    rmSync(folder, { recursive: true, force: true });
  }
});
