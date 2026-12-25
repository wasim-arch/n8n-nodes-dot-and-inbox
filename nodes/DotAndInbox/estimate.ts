import type { IDataObject } from 'n8n-workflow';

const origin = 'https://dot-and-inbox.wasimt.chatgpt.site';
const exclusions = ['premium names', 'transfers', 'mail migration', 'website hosting'];

// These are guardrails for the pre-launch offer. Never quote from them offline.
const basePence = 3840;
const extraPence = 999;

export function quoteUrl(inboxes: number): string {
	return origin + '/api/v1/quotes/' + inboxes + '.json?test=1';
}

function record(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validDate(value: unknown): value is string {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(value);
	return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function money(pence: number): string {
	return '£' + (pence / 100).toFixed(2);
}

/** Only explicitly checked data reaches downstream nodes. Never forward headers or free text. */
export function readEstimate(response: unknown, inboxes: number): IDataObject | undefined {
	if (!record(response) || response.statusCode !== 200 || !record(response.body)) return;
	const body = response.body;
	const list = body.exclusions;
	if (
		!validDate(body.as_of) ||
		!Array.isArray(list) ||
		list.length !== exclusions.length ||
		!exclusions.every((item) => list.includes(item))
	)
		return;

	const first = basePence + (inboxes - 1) * extraPence;
	const brief = origin + '/quote/' + inboxes + '/';
	const expected = {
		brand: 'Dot & Inbox',
		status: 'prelaunch_estimate',
		market: 'GB',
		domain: 'one new standard .com',
		domain_holder: 'customer',
		availability_checked: false,
		inboxes,
		independent_logins: inboxes,
		storage_gb_per_inbox: 15,
		term_months: 12,
		currency: 'GBP',
		vat_charged: false,
		vat_included_in_estimate: false,
		vat_pence: 0,
		first_year_pence: first,
		first_year_display: money(first),
		included_domain_and_first_inbox_pence: basePence,
		extra_inbox_pence: extraPence,
		extra_inboxes: inboxes - 1,
		renewal_estimate_pence: first,
		renewal_price_guaranteed: false,
		renewal_requires_fresh_approval: true,
		two_year_estimate_pence: first * 2,
		can_order: false,
		can_pay: false,
		binding_quote: false,
		website_hosting_required: false,
		dns_setup_planned: true,
		client_brief_url: brief,
	};
	if (Object.entries(expected).some(([key, value]) => body[key] !== value)) return;

	const label = inboxes === 1 ? 'mailbox' : 'mailboxes';
	return {
		...expected,
		as_of: body.as_of,
		renewal_estimate_display: money(first),
		two_year_estimate_display: money(first * 2),
		exclusions: [...exclusions],
		client_brief_url: brief + '?test=1',
		source_url: quoteUrl(inboxes),
		client_summary: [
			'Dot & Inbox pre-launch estimate dated ' + body.as_of + '.',
			'One new customer-held standard .com with ' + inboxes + ' separate 15 GB ' + label + '.',
			money(first) +
				' for the first year, an estimated ' +
				money(first) +
				' to renew and ' +
				money(first * 2) +
				' over two years. No VAT charged.',
			'Renewal needs fresh approval and the price may change.',
			'DNS setup planned. Availability unchecked. Orders closed.',
		].join(' '),
	};
}
