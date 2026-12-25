import { z } from "zod";

/** The same rules as request_invitation() in the database. */
export const invitationRequestSchema = z.object({
  email: z.string().trim().toLowerCase().max(254, "Use 254 characters or fewer.").pipe(z.email("Enter a valid email address, like name@example.com.")),
  side: z.enum(["operator", "investor"], { error: "Choose one." }),
  name: z.string().trim().max(80, "Use 80 characters or fewer.").optional().default(""),
  about: z.string().trim().max(500, "Use 500 characters or fewer."),
});

/** An email for staff to send themselves, with the code already in it. */
export function invitationEmail(to: string, code: string, brand: string, site: string): string {
  const subject = `Your invitation to ${brand}`;
  const body = [
    "Hello,",
    "",
    `You applied to join ${brand}, and we have a place for you. Your code is ${code}. It works once, for this email address only, and lasts 14 days.`,
    "",
    `Accept it at ${site}/join#${code}`,
    "",
    "If you did not ask for this, you can ignore this email, or reply and we will delete your application.",
  ].join("\r\n");
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
