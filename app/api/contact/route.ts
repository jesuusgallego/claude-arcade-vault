import { Resend } from "resend";

import { isValidEmail } from "@/lib/auth/validation";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const msg = typeof body?.msg === "string" ? body.msg.trim() : "";

  if (!name || !email || !msg) {
    return Response.json(
      { error: "Todos los campos son requeridos." },
      { status: 400 },
    );
  }
  // `isValidEmail` mira la longitud antes que el patrón: sin ese tope, un correo
  // enorme bloquea el proceso durante segundos o horas.
  if (!isValidEmail(email) || name.length > 80 || msg.length > 2000) {
    return Response.json(
      { error: "Datos de contacto no válidos." },
      { status: 400 },
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    console.error("[contact] Faltan RESEND_API_KEY o CONTACT_TO_EMAIL");
    return Response.json(
      { error: "El servicio de contacto no está disponible." },
      { status: 500 },
    );
  }

  try {
    const { error } = await new Resend(apiKey).emails.send({
      from: "onboarding@resend.dev",
      to,
      replyTo: email,
      // Sin saltos de línea ni otros caracteres de control en la cabecera.
      subject: `[Arcade Vault] Mensaje de ${name.replace(/\p{Cc}+/gu, " ")}`,
      html: `
        <h2>Nuevo mensaje de contacto</h2>
        <p><strong>Nombre:</strong> ${escapeHtml(name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Mensaje:</strong></p>
        <p>${escapeHtml(msg).replace(/\n/g, "<br />")}</p>
      `,
    });
    if (error) throw new Error(error.message);

    return Response.json({ ok: true });
  } catch (err) {
    console.error("[contact]", err);
    return Response.json(
      { error: "No se pudo enviar el mensaje." },
      { status: 500 },
    );
  }
}
