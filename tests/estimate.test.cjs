const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DotAndInbox } = require('../dist/nodes/DotAndInbox/DotAndInbox.node.js');
const { NodeOperationError } = require('n8n-workflow');
const manifest = require('../package.json');
const workflow = require('../examples/manual-estimate.json');
const node = new DotAndInbox();
const origin = 'https://dot-and-inbox.wasimt.chatgpt.site';
const good = {
	operation: 'getEstimate',
	newUkDomain: true,
	noMigrationOrHosting: true,
	inboxes: 2,
};
const fixture = (count) => structuredClone(require('./fixtures/' + count + '.json'));
const url = (count) => origin + '/api/v1/quotes/' + count + '.json?test=1';

function run(parameters, { keepGoing = false, responder } = {}) {
	const requests = [];
	const context = {
		getNode: () => workflow.nodes[1],
		getInputData: () => parameters.map(() => ({ json: { unrelated: 'sensitive input' } })),
		getNodeParameter: (name, i) => parameters[i][name],
		continueOnFail: () => keepGoing,
		helpers: {
			async httpRequest(options) {
				requests.push(options);
				if (responder) return responder(options);
				const count = [1, 2, 3, 4, 5].find((n) => url(n) === options.url);
				assert.ok(count, 'Unexpected request target');
				return { statusCode: 200, body: fixture(count) };
			},
		},
	};
	return { requests, result: node.execute.call(context) };
}

test('package registers one node and requires neither credentials nor external runtime libraries', () => {
	assert.equal(manifest.n8n.nodes.length, 1);
	assert.equal(require('../' + manifest.n8n.nodes[0]).DotAndInbox, DotAndInbox);
	assert.deepEqual(manifest.n8n.credentials, []);
	assert.deepEqual(manifest.dependencies ?? {}, {});
	assert.equal(workflow.nodes[1].type, manifest.name + '.' + node.description.name);
	assert.equal(workflow.active, false);
	assert.equal(workflow.nodes[0].type, 'n8n-nodes-base.manualTrigger');
	assert.equal(workflow.nodes.length, 2);
});

test('shipped settings and example both stop before making a request', async () => {
	const defaults = Object.fromEntries(node.description.properties.map((p) => [p.name, p.default]));
	for (const config of [defaults, workflow.nodes[1].parameters]) {
		assert.equal(config.newUkDomain, false);
		assert.equal(config.noMigrationOrHosting, false);
		const { requests, result } = run([config]);
		await assert.rejects(result, /eligibility/);
		assert.deepEqual(requests, []);
	}
});

for (const [i, price] of [3840, 4839, 5838, 6837, 7836].entries()) {
	const count = i + 1;
	test('validated GBP estimate for ' + count + ' mailbox(es)', async () => {
		const { requests, result } = run([{ ...good, inboxes: count }]);
		const [[item]] = await result;
		assert.deepEqual(requests, [
			{
				method: 'GET',
				url: url(count),
				headers: { Accept: 'application/json' },
				json: true,
				returnFullResponse: true,
				disableFollowRedirect: true,
				timeout: 15000,
				maxResponseBodyBytes: 65536,
			},
		]);
		const out = item.json;
		assert.equal(out.inboxes, count);
		assert.equal(out.first_year_pence, price);
		assert.equal(out.renewal_estimate_pence, price);
		assert.equal(out.two_year_estimate_pence, price * 2);
		assert.equal(out.first_year_display, '£' + (price / 100).toFixed(2));
		assert.equal(out.renewal_estimate_display, out.first_year_display);
		assert.equal(out.two_year_estimate_display, '£' + ((price * 2) / 100).toFixed(2));
		assert.equal(out.client_brief_url, origin + '/quote/' + count + '/?test=1');
		assert.equal(out.source_url, url(count));
		assert.equal(out.can_order, false);
		assert.equal(out.can_pay, false);
		assert.equal(out.renewal_requires_fresh_approval, true);
		assert.ok(out.client_summary.includes(out.two_year_estimate_display));
		assert.ok(!JSON.stringify(out).includes('sensitive input'));
		assert.deepEqual(item.pairedItem, { item: 0 });
	});
}

test('either missing check, uncertain values or an unsupported action stop before HTTP', async () => {
	for (const key of ['newUkDomain', 'noMigrationOrHosting', 'operation']) {
		for (const bad of [false, undefined, null, 1, 'true', 'YES', 'order']) {
			const { requests, result } = run([{ ...good, [key]: bad }]);
			await assert.rejects(result, NodeOperationError);
			assert.equal(requests.length, 0);
		}
	}
});

test('reject invalid counts and URL fragments before HTTP', async () => {
	for (const count of [
		undefined,
		null,
		false,
		'',
		'2',
		'2.json',
		'../other',
		[],
		{},
		0,
		6,
		1.25,
		NaN,
		Infinity,
	]) {
		const { requests, result } = run([{ ...good, inboxes: count }]);
		await assert.rejects(result, /whole number/);
		assert.equal(requests.length, 0);
	}
});

test('empty input produces an empty branch with zero requests', async () => {
	const { requests, result } = run([]);
	assert.deepEqual(await result, [[]]);
	assert.equal(requests.length, 0);
});

test('keep item positions, reuse successful responses only within one run, preserve no caller data', async () => {
	const { requests, result } = run([good, { ...good, inboxes: 4 }, { ...good, inboxes: 6 }, good], {
		keepGoing: true,
	});
	const [items] = await result;
	assert.deepEqual(
		items.map((i) => i.pairedItem.item),
		[0, 1, 2, 3],
	);
	assert.deepEqual(
		items.map((i) => i.json.inboxes),
		[2, 4, undefined, 2],
	);
	assert.deepEqual(Object.keys(items[2].json), ['error']);
	assert.deepEqual(
		requests.map((r) => r.url),
		[url(2), url(4)],
	);
	const second = run([good]);
	await second.result;
	assert.equal(second.requests.length, 1);
});

test('HTTP error details stay private, failed lookups are never cached', async () => {
	let attempt = 0;
	const { requests, result } = run([good, good], {
		keepGoing: true,
		responder: () => {
			if (++attempt === 1) throw new Error('sensitive transport details');
			return { statusCode: 200, body: fixture(2) };
		},
	});
	const [items] = await result;
	assert.equal(requests.length, 2);
	assert.equal(items[1].json.inboxes, 2);
	assert.match(items[0].json.error, /try again/);
	assert.doesNotMatch(JSON.stringify(items), /sensitive/);
	assert.deepEqual(Object.keys(items[0].json), ['error']);
});

test('redirects, non-200 responses, malformed data and wrong mailbox count fail closed', async () => {
	for (const response of [
		null,
		{},
		[],
		{ statusCode: 200, body: null },
		{ statusCode: 200, body: 'html' },
		{ statusCode: 200, body: fixture(1) },
		...[201, 301, 401, 429, 500].map((statusCode) => ({ statusCode, body: fixture(2) })),
	]) {
		await assert.rejects(run([good], { responder: () => response }).result, /pre-launch offer/);
	}
});

test('reject a missing term, a modified offer or an invalid calendar date', async () => {
	const changed = {
		first_year_pence: 4838,
		first_year_display: '£48.38',
		renewal_estimate_pence: 9999,
		two_year_estimate_pence: 9679,
		market: 'US',
		storage_gb_per_inbox: 20,
		independent_logins: 3,
		vat_charged: true,
		vat_pence: 2,
		currency: 'USD',
		can_pay: true,
		can_order: true,
		binding_quote: true,
		availability_checked: true,
		renewal_price_guaranteed: true,
		renewal_requires_fresh_approval: false,
		status: 'live',
		domain_holder: 'supplier',
		term_months: 24,
		client_brief_url: 'https://example.invalid/',
		as_of: '2026-02-31',
		exclusions: ['transfers'],
		dns_setup_planned: undefined,
	};
	for (const [key, value] of Object.entries(changed)) {
		const responder = () => ({ statusCode: 200, body: { ...fixture(2), [key]: value } });
		await assert.rejects(run([good], { responder }).result, /pre-launch offer/, key);
	}
});

test('unknown fields, headers, remote prose and unrelated links are dropped', async () => {
	const responder = () => ({
		statusCode: 200,
		headers: { cookie: 'sensitive' },
		body: {
			...fixture(2),
			source_url: 'sensitive',
			review_url: 'sensitive',
			client_summary: 'sensitive',
			extra: 'sensitive',
		},
	});
	assert.doesNotMatch(JSON.stringify(await run([good], { responder }).result), /sensitive/);
});
