import { decideDelivery, matterEventSchema } from "./matter_workflow.js";

const event = matterEventSchema.parse({
  kind: "signed_document",
  matterId: "MAT-1042",
  clientName: "Rina Patel",
  clientEmail: "rina@example.com",
  signedDocumentUrl: "https://documents.example.com/signed/MAT-1042",
});

console.log(decideDelivery(event));
