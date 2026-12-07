"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { sendContactMessage } from "@/app/acerca/actions";
import { CONTACT_LIMITS, validateContact, type ContactInput, type ContactState } from "@/lib/contact";

const EMPTY: ContactInput = { name: "", email: "", msg: "" };
const INITIAL: ContactState = { status: "idle" };
const SHAKE_MS = 400;

/** Formulario de contacto: validación + shake en cliente y envío por Server Action. */
export function ContactForm() {
  const [state, formAction, isPending] = useActionState(sendContactMessage, INITIAL);
  const [form, setForm] = useState<ContactInput>(EMPTY);
  // Respuesta ya cerrada con "REINTENTAR" / "ENVIAR OTRO MENSAJE": se vuelve a editar.
  const [dismissed, setDismissed] = useState<ContactState>(INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  const shakeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // El shake es solo una animación CSS: se aplica sobre el DOM, sin re-render.
  const triggerShake = () => {
    const el = formRef.current;
    if (!el) return;
    clearTimeout(shakeTimer.current);
    el.classList.remove("shake");
    void el.offsetWidth; // reinicia la animación si ya estaba aplicada
    el.classList.add("shake");
    shakeTimer.current = setTimeout(() => el.classList.remove("shake"), SHAKE_MS);
  };

  useEffect(() => () => clearTimeout(shakeTimer.current), []);

  // El servidor rechazó los datos: mismo shake, se conserva lo escrito.
  useEffect(() => {
    if (state.status === "invalid") triggerShake();
  }, [state]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isPending) return;
    if (validateContact(form).length > 0) {
      triggerShake();
      return;
    }
    const formData = new FormData(e.currentTarget);
    startTransition(() => formAction(formData));
  };

  const result = state === dismissed ? INITIAL : state;
  const set = (key: keyof ContactInput) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <form ref={formRef} className="contact-form" onSubmit={onSubmit} noValidate>
      {result.status === "success" ? (
        <div className="terminal-success" role="status">
          <TermBar />
          <div className="term-body">
            <div className="line"><span className="prompt">vault@arcade:~$</span> ./send_message --to=team</div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line dim">[OK] Validando contenido…</div>
            <div className="line dim">[OK] Transmitiendo paquete…</div>
            <div className="line success">
              &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {result.name.toUpperCase()}.
              <span className="caret">_</span>
            </div>
            <div className="mt-[18px]">
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  setForm(EMPTY);
                  setDismissed(state);
                }}
              >
                ENVIAR OTRO MENSAJE
              </button>
            </div>
          </div>
        </div>
      ) : result.status === "error" ? (
        <div className="terminal-error" role="alert">
          <TermBar />
          <div className="term-body">
            <div className="line"><span className="prompt">vault@arcade:~$</span> ./send_message --to=team</div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line err">[ERROR] Transmisión fallida.</div>
            <div className="error">
              &gt; NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.
              <span className="caret">_</span>
            </div>
            <div className="mt-[18px]">
              <button className="btn ghost" type="button" onClick={() => setDismissed(state)}>
                REINTENTAR
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="field">
            <label htmlFor="contact-name">NOMBRE</label>
            <input
              id="contact-name"
              name="name"
              value={form.name}
              onChange={set("name")}
              maxLength={CONTACT_LIMITS.name}
              autoComplete="name"
              placeholder="px_kai"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
            <input
              id="contact-email"
              name="email"
              type="email"
              value={form.email}
              onChange={set("email")}
              maxLength={CONTACT_LIMITS.email}
              autoComplete="email"
              placeholder="jugador@vault.gg"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-msg">MENSAJE</label>
            <textarea
              id="contact-msg"
              name="msg"
              rows={5}
              value={form.msg}
              onChange={set("msg")}
              maxLength={CONTACT_LIMITS.msg}
              placeholder="Cuéntanos qué tienes en mente…"
            />
          </div>
          {/* Honeypot: invisible para personas, los bots simples lo rellenan. */}
          <input
            type="text"
            name="website"
            aria-hidden="true"
            tabIndex={-1}
            autoComplete="off"
            className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
          />
          <button className="btn xl press w-full" type="submit" disabled={isPending}>
            {isPending ? "▶  TRANSMITIENDO…" : "▶  ENVIAR MENSAJE"}
          </button>
        </>
      )}
    </form>
  );
}

function TermBar() {
  return (
    <div className="term-bar" aria-hidden="true">
      <span className="dot r" /><span className="dot y" /><span className="dot g" />
      <span className="term-title">VAULT-OS // TERMINAL</span>
    </div>
  );
}
