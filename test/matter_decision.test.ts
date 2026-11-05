import assert from "node:assert/strict";
import test from "node:test";
import { decideDelivery, matterEventSchema } from "../src/matter_workflow.js";

test("a recharge event alerts the matter owner instead of the client", () => {
  const event = matterEventSchema.parse({
    kind: "recharge_fired",
    matterId: "MAT-1042",
    clientName: "Rina Patel",
    clientEmail: "rina@example.com",
    ownerEmail: "ops@lawdesk.example",
  });

  const decision = decideDelivery(event);

  assert.equal(decision.recipient, "ops@lawdesk.example");
  assert.equal(decision.transition, "owner_notified");
  assert.match(decision.subject, /balance recharged/);
});
