import { BRAND } from "../brand";
import { codeFromHash } from "../invite-code";
import { describeNotification } from "../listings";
import { ROLE_LABELS, isMemberRole } from "../roles";

/** One email, before it is laid out. No amounts, names of other people or message text: an email can be read over a shoulder. */
type Letter = { subject: string; heading: string; body: string[]; button?: { label: string; path: string }; /** A quieter link under the button. */ leave?: { label: string; path: string }; choices?: boolean };
export type EmailJob = { kind: string; first_name: string; details: Record<string, string | number> };
/** Who is answerable for the news list, from the server settings. */
export type ListOwner = { name: string; contact: string };
export type SentEmail = { subject: string; html: string; text: string };

const HOW_LONG = "It works once and lasts 14 days.";

/** Null for a kind we do not know, so it is given up on rather than sent half-written. */
export function letterFor({ kind, details }: Pick<EmailJob, "kind" | "details">): Letter | null {
  const code = codeFromHash(String(details.code ?? ""));
  const reference = String(details.reference ?? "");
  switch (kind) {
    case "confirm_application":
      return {
        subject: `Confirm your email address for ${BRAND}`,
        heading: "Confirm your email address",
        body: [`Someone applied for early access to ${BRAND} with this address. If it was you, open the link and press Confirm. Your reference is ${reference}.`, "If it was not you, ignore this. We delete addresses that nobody confirms after 7 days."],
        button: { label: "Confirm my address", path: `/early-access/application#${code}` },
      };
    case "application_received":
      return {
        subject: `We have your application (${reference})`,
        heading: "We have your application",
        body: [`Your reference is ${reference}. A person reads each application, and we will email you when we have decided.`, "Keep this email. Its link shows where your application has got to, and lets you withdraw it."],
        button: { label: "See my application", path: `/early-access/application#${code}` },
      };
    case "application_link":
      return {
        subject: `Your application (${reference})`,
        heading: "You have already applied",
        body: [`We already have an application from this address. Your reference is ${reference}. This link and the one you confirmed with both work.`],
        button: { label: "See my application", path: `/early-access/application#${code}` },
      };
    case "application_declined":
      return { subject: `Your application (${reference})`, heading: "We cannot offer you a place", body: ["We read your application and cannot offer you a place at the moment. We have deleted your application.", "You can apply again later."] };
    case "already_member":
      return { subject: `You already have a ${BRAND} account`, heading: "You already have an account", body: ["Someone applied for early access with this address, but it already has an account. If it was you, sign in instead.", "If it was not you, there is nothing to do. Your account has not changed."], button: { label: "Sign in", path: "/sign-in" } };
    case "invitation": {
      const side = String(details.side);
      const role = isMemberRole(side) ? ROLE_LABELS[side].label.toLowerCase() : "member";
      return {
        subject: `Your invitation to ${BRAND}`,
        heading: "Your invitation",
        body: [`You are invited to join ${BRAND} as ${/^[aeiou]/.test(role) ? "an" : "a"} ${role}. This invitation is for your email address only. ${HOW_LONG}`, "An account lets you record loans you have already agreed. Finding other members is a demonstration with made-up people for now.", `If the button does not work, go to the site, choose Create an account and type this code: ${code}`],
        button: { label: "Accept my invitation", path: `/join#${code}` },
      };
    }
    case "list_welcome":
      return {
        subject: `You are on the ${BRAND} email list`,
        heading: "You are on the list",
        body: ["We will email you when we open, with other news in between. Never more than once a month, and never loans to invest in.", "If somebody else typed in your address, or you change your mind, use the link below and press the button. That takes your address off the list."],
        button: { label: "See what we are building", path: "/launch" },
        leave: { label: "Take me off the list", path: `/early-access/leave#${code}` },
      };
    case "enquiry_received":
      return { subject: `We have your message (${reference})`, heading: "We have your message", body: [`Your reference is ${reference}. A person will read it and reply by email. Quote the reference if you write to us again about the same thing.`] };
    case "alert": {
      const { text, href } = describeNotification(String(details.alert), null);
      return { subject: "Something new on your account", heading: "Something new on your account", body: [text, "Sign in to see the details. We leave them out of emails on purpose."], button: { label: "See your notifications", path: href?.startsWith("/app/") ? href : "/app/notifications" }, choices: true };
    }
    case "summary": {
      const n = Number(details.alerts);
      return { subject: details.how_often === "daily" ? "Your daily summary" : "Your weekly summary", heading: `${n} new ${n === 1 ? "alert" : "alerts"} to read`, body: ["Sign in to see what changed. We leave the details out of emails on purpose."], button: { label: "See your notifications", path: "/app/notifications" }, choices: true };
    }
    default:
      return null;
  }
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Plain tables and inline styles, because email programs ignore most of the rest. */
export function renderEmail(job: EmailJob, site: string, list?: ListOwner): SentEmail | null {
  const letter = letterFor(job);
  if (!letter) return null;
  const hello = job.first_name ? `Hello ${job.first_name},` : "Hello,";
  const link = letter.button && `${site}${letter.button.path}`;
  const leave = letter.leave && `${site}${letter.leave.path}`;
  const footer = [...(job.kind === "list_welcome" && list ? [`${list.name} is answerable for this list. Write to ${list.contact}.`] : []), `${BRAND} never holds or moves money, and will never ask for your password or bank details by email.`, `Need help? ${site}/contact`, ...(letter.choices ? [`Choose which emails you get: ${site}/app/account/emails`] : [])];
  const p = (s: string, style = "margin:0 0 16px;font-size:16px;line-height:1.55;color:#33415c") => `<p style="${style}">${escape(s)}</p>`;
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(letter.subject)}</title></head>
<body style="margin:0;background:#f4f6f9;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px"><tr><td style="padding:28px 28px 12px">
<p style="margin:0 0 24px;font-size:18px;font-weight:bold;color:#10213d">${escape(BRAND)}</p>
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#10213d">${escape(letter.heading)}</h1>
${p(hello)}${letter.body.map((b) => p(b)).join("")}
${letter.button ? `<p style="margin:24px 0"><a href="${escape(link!)}" style="display:inline-block;background:#087f73;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 22px;border-radius:8px">${escape(letter.button.label)}</a></p>` : ""}${letter.leave ? `<p style="margin:0 0 16px;font-size:16px"><a href="${escape(leave!)}" style="color:#10213d">${escape(letter.leave.label)}</a></p>` : ""}
</td></tr><tr><td style="padding:16px 28px 28px;border-top:1px solid #e3e8ef">${footer.map((f) => p(f, "margin:0 0 8px;font-size:13px;line-height:1.5;color:#5b6880")).join("")}</td></tr></table></td></tr></table></body></html>`;
  const text = [hello, "", ...letter.body.flatMap((b) => [b, ""]), ...(letter.button ? [`${letter.button.label}: ${link}`, ""] : []), ...(letter.leave ? [`${letter.leave.label}: ${leave}`, ""] : []), ...footer].join("\n");
  return { subject: letter.subject, html, text };
}
