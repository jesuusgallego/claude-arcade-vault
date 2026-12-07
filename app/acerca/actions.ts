"use server";

import { Resend } from "resend";
import { validateContact, type ContactInput, type ContactState } from "@/lib/contact";

const DEFAULT_FROM = "Arcade Vault <onboarding@resend.dev>";

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** Envía el formulario de contacto al buzón del equipo mediante Resend. */
export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const input: ContactInput = {
    name: field(formData, "name"),
    email: field(formData, "email"),
    msg: field(formData, "msg"),
  };

  // 1. Honeypot: un bot rellenó el campo oculto. Éxito falso, no se envía nada.
  if (field(formData, "website")) {
    return { status: "success", name: input.name };
  }

  // 2. Revalidación en servidor.
  const fields = validateContact(input);
  if (fields.length > 0) {
    return { status: "invalid", fields };
  }

  // 3. Configuración.
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    console.error("[contacto] Falta configuración de Resend");
    return { status: "error" };
  }
  const from = process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM;

  // 4-5. Envío. El cliente se crea aquí para que el build no dependa de la key.
  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: input.email,
      subject: `[Arcade Vault] Nuevo mensaje de ${input.name}`,
      text: `Nombre: ${input.name}\nCorreo: ${input.email}\n\nMensaje:\n${input.msg}`,
      html:
        `<p><strong>Nombre:</strong> ${escapeHtml(input.name)}</p>` +
        `<p><strong>Correo:</strong> ${escapeHtml(input.email)}</p>` +
        `<p><strong>Mensaje:</strong><br>${escapeHtml(input.msg).replace(/\r?\n/g, "<br>")}</p>`,
    });

    if (error) {
      console.error(`[contacto] Resend devolvió un error: ${error.name}`);
      return { status: "error" };
    }
  } catch (err) {
    console.error(`[contacto] Excepción al enviar con Resend: ${err instanceof Error ? err.name : "desconocida"}`);
    return { status: "error" };
  }

  // 6. Éxito.
  return { status: "success", name: input.name };
}
