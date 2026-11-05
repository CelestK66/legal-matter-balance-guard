import { createServer, type ServerResponse } from "node:http";
import { infrai, InfraiError } from "./infrai.js";
import { decideDelivery, matterEventSchema } from "./matter_workflow.js";

const port = Number(process.env.PORT ?? 3000);
const triggerBalance = Number(process.env.RECHARGE_TRIGGER_BALANCE ?? 20);
const rechargeAmount = Number(process.env.RECHARGE_AMOUNT ?? 100);

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

async function readJson(request: AsyncIterable<Uint8Array>): Promise<unknown> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

await infrai.account.autorecharge.configure({
  trigger_balance: triggerBalance,
  recharge_amount: rechargeAmount,
});

createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/matter-events") {
    json(response, 404, { error: "Route not found" });
    return;
  }

  try {
    const event = matterEventSchema.parse(await readJson(request));
    const decision = decideDelivery(event);
    const sent = await infrai.email.send({
      to: decision.recipient,
      subject: decision.subject,
      html: decision.html,
    });
    json(response, 202, { matter_id: event.matterId, state: decision.transition, message_id: sent.message_id });
  } catch (error) {
    if (error instanceof InfraiError) {
      json(response, error.status >= 400 && error.status < 500 ? error.status : 502, {
        error: error.code,
        detail: error.detail,
      });
      return;
    }
    const issue = error instanceof Error ? error.message : "Invalid request";
    json(response, 400, { error: "INVALID_REQUEST", detail: issue });
  }
}).listen(port, () => console.log(`Matter service listening on http://localhost:${port}`));
