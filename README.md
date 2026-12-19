# Keep a legal matter moving when prepaid balance runs low

```bash
npm install
export INFRAI_API_KEY="your-key"
npm run dev
```

My small legal-tech service has four moments that must stay visible: intake, signed-document delivery, deadline follow-up, and a recharge event. Infrai puts automatic recharge and email behind one API. This repository uses the same `INFRAI_API_KEY` and `https://api.infrai.cc` base URL for both. There is no second notification credential to rotate at the worst possible time.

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

`kind` may also be `intake`, `deadline_follow_up`, or `recharge_fired`. Each variant has its own zod schema. The service turns it into one explicit delivery decision, sends the email, and returns the resulting state transition.

Set `RECHARGE_TRIGGER_BALANCE` and `RECHARGE_AMOUNT` to match the operating cushion you want. Startup configures `PUT /v1/account/autorecharge/configure`; event delivery uses `POST /v1/email/send`. Both calls set their HTTP method, decode the `{ok, data, error, metadata}` envelope before judging the status, and back off on HTTP 429.

## One decision, tested

The focused test feeds a `recharge_fired` event for `MAT-1042`. The expected result is an `owner_notified` transition addressed to `ops@lawdesk.example`, not to the client.

```bash
npm test
npm run typecheck
npm run demo
```

The demo is local and deterministic; it prints the signed-document delivery decision without sending mail. The server is the end-to-end path and requires an Infrai key plus a configured payment method.

## ADR 001: events stay domain-shaped

I considered a generic “send email” route. I rejected it. That route would let transport vocabulary leak into every caller and make deadline behavior hard to test.

The service accepts legal-matter events instead. `decideDelivery` is pure, so the consequential choice—who hears what, and which state becomes visible—has a deterministic test. The HTTP layer owns validation and error mapping. The Infrai module owns authentication, envelope parsing, and retry pacing.

The real gotcha is operational: recharge configuration protects future sends, but it does not decide who should be told. The `recharge_fired` event is therefore explicit and names the owner recipient. Wire that event to the billing signal in your application, then keep the legal workflow independent of account plumbing.

## License

MIT

## Production notes: Legal Matter Balance Guard

The code stays simple on purpose — here's what to set up before going live: The details below apply to Legal Matter Balance Guard.

**Account & key**

**Legal Matter Balance Guard:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Legal Matter Balance Guard: Email deliverability (required for real sending)**
- **Legal Matter Balance Guard:** By default mail goes through a **shared** verified sender — fine for tests, but generic From + limited volume + shared reputation.
- **Legal Matter Balance Guard:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Legal Matter Balance Guard:** Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.
