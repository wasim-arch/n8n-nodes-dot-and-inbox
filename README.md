# Dot & Inbox for n8n

Get a dated GBP estimate for **one new standard .com and one to five business mailboxes** for a UK customer. The node returns the first year, estimated renewal, two-year total and a printable client brief. Each mailbox has its own login and 15 GB of storage.

A studio can use **Get Estimate** when preparing a website handover. For two mailboxes, the 25 December 2026 estimate is **£48.39 for the first year**, **£48.39 estimated renewal** and **£96.78 over two years**. No VAT is charged on this estimate. Renewal requires fresh approval and the price can change.

**Pre-launch only.** The node cannot check domain availability, place orders, take payments, change DNS, create mailboxes or send messages. The customer would hold the domain. DNS setup is planned. Premium domains, existing domains, transfers, mail migration and website hosting are outside this offer.

[View the two-mailbox brief](https://dot-and-inbox.wasimt.chatgpt.site/quote/2/?test=1) · [API documentation](https://dot-and-inbox.wasimt.chatgpt.site/agents/) · [OpenAPI specification](https://dot-and-inbox.wasimt.chatgpt.site/openapi.json)

## Install

For a published version, an owner or admin on self-hosted n8n can open **Instance settings → Community nodes → Install**. Check the package source and provenance, enter `n8n-nodes-dot-and-inbox@0.1.0`, review the [community node risks](https://docs.n8n.io/integrations/community-nodes/risks/) and follow [n8n’s installation guide](https://docs.n8n.io/integrations/community-nodes/installation/gui-install/). If that version is unavailable, use the local development steps below. No n8n Cloud listing or verification is assumed.

**Credentials** are unnecessary. No API key, customer account or mailbox access is required.

## Try the example

1. Import [manual-estimate.json](https://github.com/wasim-arch/n8n-nodes-dot-and-inbox/blob/main/examples/manual-estimate.json) into an inactive test workflow, or connect **Manual Trigger** to **Dot & Inbox** and choose **Get Estimate**.
2. Run it at the defaults. The expected eligibility error confirms the node stopped before the request.
3. For a fictional UK customer who needs a new standard .com and two separate logins, switch on both checks and set **Mailboxes** to **2**. Execute again.
4. Review the output and open `client_brief_url`. Check the date and terms before using the summary in a proposal. Reset the two checks before reusing the example.

| Input | Meaning |
| --- | --- |
| New UK Project With a Standard .com | Confirm the UK customer will hold a new, non-premium .com. |
| No Transfer, Migration or Hosting | Confirm there is no transfer, mail migration or website hosting in scope. |
| Mailboxes | An integer from 1 to 5, including the first mailbox. Exclude aliases that share an existing login. |

For a list of projects, map the three inputs individually. Use a numeric value for the count. Leave a check off whenever eligibility is uncertain. When configuring an AI tool, keep those checks under the operator’s control.

## Use the result

| Output | Two-mailbox example |
| --- | --- |
| `first_year_display`, `first_year_pence` | £48.39, 4839 |
| `renewal_estimate_display`, `renewal_estimate_pence` | £48.39, 4839 |
| `two_year_estimate_display`, `two_year_estimate_pence` | £96.78, 9678 |
| `as_of`, `status` | 2026-12-25, `prelaunch_estimate` |
| `client_summary`, `client_brief_url` | A short summary for review and a printable link |
| `availability_checked`, `binding_quote`, `can_order`, `can_pay` | All false |

Use integer pence for calculations. In an Edit Fields node, map `{{ $json.client_summary }}` and `{{ $json.client_brief_url }}` for a reviewer. If you allow execution to continue after errors, branch on `error` before using price fields.

## Data handling and errors

Each execution makes one anonymous HTTPS GET per distinct eligible count when successful, for example [the two-mailbox request](https://dot-and-inbox.wasimt.chatgpt.site/api/v1/quotes/2.json?test=1). The count is the only input in the request. A fixed `test=1` flag separates pre-launch tests. The service also receives normal HTTP connection metadata. Keep names, addresses, desired domains and client documents out of test workflows. n8n may store execution history.

The node rejects redirects, invalid responses and changes to the expected prices, terms or brief URL. It never substitutes a cached price from a previous execution. If a request times out, check service availability and retry. If the offer changes, confirm the new terms with Dot & Inbox and use an updated node. With **Continue** enabled, a failed item contains an error message without a price. Successful items retain their link to the matching input item.

## Local development and compatibility

The packaged node ran in self-hosted n8n 2.50.20 using Node.js 24.24.0. Earlier versions and the Cloud editor have not been tested. The only runtime peer is `n8n-workflow`, supplied by n8n.

From the source directory with Node.js 24 and npm 11, run the following checks. Tests use local response fixtures and require no live requests.

```sh
npm ci
npm run lint
npm run build
npm test
npm pack --dry-run
```

For an interactive test in a disposable development environment, run `npm run dev` and follow the [n8n node CLI guide](https://docs.n8n.io/connect/create-nodes/build-your-node/using-the-n8n-node-tool). A manual run with both checks enabled makes a real read-only request.

## Support and licence

Maintained by Pendura Ltd. Contact [wasim@penduraltd.com](mailto:wasim@penduraltd.com) or [open an issue](https://github.com/wasim-arch/n8n-nodes-dot-and-inbox/issues) with your n8n version, node version and a fictional example. Remove credentials and customer details from any report.

[MIT](LICENSE) © 2026 Pendura Ltd.
