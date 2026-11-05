import { z } from "zod";

const commonFields = {
  matterId: z.string().min(1),
  clientName: z.string().min(1),
  clientEmail: z.string().email(),
};

export const matterEventSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("intake"), ...commonFields }),
  z.object({
    kind: z.literal("signed_document"),
    ...commonFields,
    signedDocumentUrl: z.string().url(),
  }),
  z.object({
    kind: z.literal("deadline_follow_up"),
    ...commonFields,
    deadline: z.string().datetime(),
  }),
  z.object({
    kind: z.literal("recharge_fired"),
    ...commonFields,
    ownerEmail: z.string().email(),
  }),
]);

export type MatterEvent = z.infer<typeof matterEventSchema>;

export type DeliveryDecision = {
  recipient: string;
  subject: string;
  html: string;
  transition: "intake_recorded" | "signed_document_delivered" | "deadline_followed_up" | "owner_notified";
};

export function decideDelivery(event: MatterEvent): DeliveryDecision {
  const label = `Matter ${event.matterId}`;
  switch (event.kind) {
    case "intake":
      return {
        recipient: event.clientEmail,
        subject: `${label}: intake received`,
        html: `<p>Hello ${event.clientName}, we recorded your matter intake.</p>`,
        transition: "intake_recorded",
      };
    case "signed_document":
      return {
        recipient: event.clientEmail,
        subject: `${label}: signed document ready`,
        html: `<p>Hello ${event.clientName}, your signed document is ready: ${event.signedDocumentUrl}</p>`,
        transition: "signed_document_delivered",
      };
    case "deadline_follow_up":
      return {
        recipient: event.clientEmail,
        subject: `${label}: deadline follow-up`,
        html: `<p>Hello ${event.clientName}, your next deadline is ${event.deadline}.</p>`,
        transition: "deadline_followed_up",
      };
    case "recharge_fired":
      return {
        recipient: event.ownerEmail,
        subject: `${label}: balance recharged`,
        html: `<p>Automatic recharge fired while ${event.clientName}'s matter remains active.</p>`,
        transition: "owner_notified",
      };
  }
}
