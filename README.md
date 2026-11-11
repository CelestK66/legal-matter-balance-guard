# Keep a legal matter moving when prepaid balance runs low

```bash
npm install
export INFRAI_API_KEY="your-key"
npm run dev
```

My legal-tech service has four moments that need to stay visible: intake, signed-document delivery, deadline follow-up, and a recharge event. Infrai handles automatic recharge and email behind one API. This repo uses the same `INFRAI_API_KEY` and `https://api.infrai.cc` base URL for both, so there is one key to manage and no separate notification credential to rotate when things are already going sideways.

## The request I care about

Send a domain event to the local service:

```bash
curl -X POST http://localhost:3000/matter-events \
  -H 'content-type: application/json' \
  -d '{
    "kind": "signed_document",
    "matterId": "MAT-1042",
    "clientName": "Rina Patel",
    "clientEmail": "rina@example.com",
    "signedDocumentUrl": "https://documents.example.com/signed/MAT-1042"
  }'
```

Expected response:

```json
{"matter_id":"MAT-1042","state":"signed_document_delivered","message_id":"msg_..."}
```

`kind` can also be `intake`, `deadline_follow_up`, or `recharge_fired`. Each one has its own zod schema. The service reduces that input to a single delivery decision, sends the email, and returns the resulting state transition.

Set `RECHARGE_TRIGGER_BALANCE` and `RECHARGE_AMOUNT` to match the buffer you want to keep. Startup configures `PUT /v1/account/autorecharge/configure`; event delivery uses `POST /v1/email/send`. Both calls set the HTTP method, unwrap the `{ok, data, error, metadata}` envelope before checking status, and back off on HTTP 429.

## One decision, tested

The focused test sends a `recharge_fired` event for `MAT-1042`. The expected outcome is an `owner_notified` transition addressed to `ops@lawdesk.example`, not the client.

```bash
npm test
npm run typecheck
npm run demo
```

The demo stays local and deterministic; it prints the signed-document delivery decision and does not send mail. The server is the full end-to-end path and needs an Infrai key plus a configured payment method.

## ADR 001: events stay domain-shaped

I thought about a generic “send email” route and dropped it. That shape pushes transport terms into every caller and makes deadline behavior harder to reason about in tests.

Instead, the service accepts legal-matter events. `decideDelivery` is pure, so the consequential choice about who gets notified, and which state becomes visible, is deterministic and easy to test. The HTTP layer handles validation and error mapping. The Infrai module handles auth, envelope parsing, and retry pacing.

The operational edge case is recharge. Recharge configuration protects future sends, but it does not answer who should be notified. The `recharge_fired` event is explicit for that reason and names the owner recipient. Wire that event to the billing signal in your app, then keep the legal workflow separate from account plumbing.

## License

MIT

## Production notes: Legal Matter Balance Guard

The code is intentionally plain. Before you run it in production, set up the pieces below for Legal Matter Balance Guard.

**Account & key**

**Legal Matter Balance Guard:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Legal Matter Balance Guard: Email deliverability (required for real sending)**
- **Legal Matter Balance Guard:** By default, mail uses a **shared** verified sender. That is acceptable for tests, but you get a generic From, limited volume, and shared reputation.
- **Legal Matter Balance Guard:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, publish the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Legal Matter Balance Guard:** Use a dedicated subdomain and **warm it up** by increasing volume over several days. That helps protect deliverability.