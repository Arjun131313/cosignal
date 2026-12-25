import { z } from "zod";

/** The same list as the check on contact_messages.topic. */
export const CONTACT_TOPICS = ["General question", "Joining as an investor", "Joining as an operator", "My application", "Signing in or my account", "A company or business check", "A loan record", "A technical problem", "Privacy or my data", "A complaint", "Something else"] as const;

export const contactSchema = z.object({
  topic: z.enum(CONTACT_TOPICS, { error: "Choose what it is about." }),
  body: z.string().trim().min(10, "Write your message, in at least 10 characters.").max(3000, "Use 3,000 characters or fewer."),
});
export const visitorContactSchema = contactSchema.extend({
  email: z.string().trim().toLowerCase().max(254, "Use 254 characters or fewer.").pipe(z.email("Enter a valid email address, like name@example.com.")),
});
