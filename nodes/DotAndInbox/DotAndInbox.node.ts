import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { quoteUrl, readEstimate } from './estimate';

export class DotAndInbox implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Dot & Inbox',
		name: 'dotAndInbox',
		icon: { light: 'file:dotAndInbox.svg', dark: 'file:dotAndInbox.dark.svg' },
		subtitle: 'Get estimate',
		usableAsTool: true,
		group: ['transform'],
		version: 1,
		description: 'Get a UK estimate for a new .com domain and business email',
		defaults: { name: 'Dot & Inbox' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Get Estimate',
						value: 'getEstimate',
						action: 'Get a domain and email estimate',
						description: 'Get first-year, renewal and two-year estimates in GBP',
					},
				],
				default: 'getEstimate',
			},
			{
				displayName:
					'Pre-launch estimate only. This sends the mailbox count to Dot & Inbox. No availability check, order or payment.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'New UK Project With a Standard .com',
				name: 'newUkDomain',
				type: 'boolean',
				required: true,
				default: false,
				description:
					'Whether the UK customer will hold one new standard .com domain. Excludes premium names and existing domains.',
			},
			{
				displayName: 'No Transfer, Migration or Hosting',
				name: 'noMigrationOrHosting',
				type: 'boolean',
				required: true,
				default: false,
				description:
					'Whether the request excludes domain transfer, mail migration and website hosting',
			},
			{
				displayName: 'Mailboxes',
				name: 'inboxes',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 5, numberPrecision: 0 },
				default: 1,
				required: true,
				description:
					'Number of separate 15 GB logins, including the first mailbox. Exclude aliases.',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const output: INodeExecutionData[] = [];
		const cache = new Map<number, IDataObject>();
		for (let i = 0; i < items.length; i++) {
			const error = (message: string) =>
				new NodeOperationError(this.getNode(), message, { itemIndex: i });
			try {
				if (this.getNodeParameter('operation', i) !== 'getEstimate') {
					throw error('Select Get Estimate as the operation.');
				}
				if (
					this.getNodeParameter('newUkDomain', i) !== true ||
					this.getNodeParameter('noMigrationOrHosting', i) !== true
				) {
					throw error('Confirm both eligibility checks before requesting an estimate.');
				}
				const count = this.getNodeParameter('inboxes', i);
				if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > 5) {
					throw error('Use a whole number from 1 to 5 for separate mailboxes.');
				}
				let estimate = cache.get(count);
				if (!estimate) {
					let response: unknown;
					try {
						response = await this.helpers.httpRequest({
							method: 'GET',
							url: quoteUrl(count),
							headers: { Accept: 'application/json' },
							json: true,
							returnFullResponse: true,
							disableFollowRedirect: true,
							timeout: 15000,
							maxResponseBodyBytes: 65536,
						});
					} catch {
						throw error(
							'Dot & Inbox could not return an estimate. Check the service and try again.',
						);
					}
					estimate = readEstimate(response, count);
					if (!estimate) {
						throw error(
							'The response did not match the pre-launch offer. Check the current terms before sharing.',
						);
					}
					cache.set(count, estimate);
				}
				output.push({ json: { ...estimate }, pairedItem: { item: i } });
			} catch (cause) {
				const failure =
					cause instanceof NodeOperationError
						? cause
						: error('Check the operation and eligibility inputs.');
				if (!this.continueOnFail()) throw failure;
				output.push({ json: { error: failure.message }, pairedItem: { item: i } });
			}
		}
		return [output];
	}
}
