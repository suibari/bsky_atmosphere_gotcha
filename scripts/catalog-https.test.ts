import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { EventEmitter } from 'node:events';
import https from 'node:https';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { didDocumentUrl, pdsOrigin, readPublicJson } from './catalog-https.js';

const did = 'did:web:catalog.example.com';
const url = 'https://catalog.example.com/.well-known/did.json';
const pds = 'https://pds.example.com:8443';
const service = { id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: pds };

test('DID document destinations accept PLC and hostname-level web DIDs', () => {
	const plc = 'did:plc:ewvi7nxzyoun6zhxrhs64oiz';
	assert.equal(didDocumentUrl(plc)?.href, `https://plc.directory/${plc}`);
	assert.equal(didDocumentUrl(did)?.href, url);
	for (const invalid of [null, 'did:plc:short', 'did:web:catalog.example.com:accounts', 'did:web:catalog.local']) {
		assert.equal(didDocumentUrl(invalid), null);
	}
});

test('PDS origin requires a matching DID document and AT Protocol service', () => {
	assert.equal(pdsOrigin(did, { id: did, service: [service] }), pds);
	assert.equal(pdsOrigin(did, { id: did, service: [null, { ...service, id: `${did}#atproto_pds` }] }), pds);
	assert.equal(pdsOrigin(did, { id: 'did:web:other.example.com', service: [service] }), null);
	assert.equal(pdsOrigin(did, { id: did, service: { ...service } }), null);
	assert.equal(pdsOrigin(did, { id: did, service: [{ ...service, type: 'OtherService' }] }), null);
	for (const endpoint of [
		'http://pds.example.com', 'https://account@pds.example.com', `${pds}/service`,
		`${pds}?format=json`, `${pds}#pds`, 'https://192.0.2.1', 'https://pds.internal', 'https://pds.example.com:0'
	]) {
		assert.equal(pdsOrigin(did, { id: did, service: [{ ...service, serviceEndpoint: endpoint }] }), null);
	}
});

test('HTTPS transport uses only the validated answer set and enforces response limits', async (t) => {
	const publicAddresses = [{ address: '1.0.0.1', family: 4 }, { address: '2606:4700::1111', family: 6 }];
	let addresses = publicAddresses;
	let statusCode = 200;
	let headers: Record<string, string> = {};
	let body = [Buffer.from('{"ok":true}')];
	let connected = 0;
	const resolver = t.mock.method(dns, 'lookup', async () => addresses);
	const request = t.mock.method(https, 'get', (target: URL, options: https.RequestOptions, onResponse: (response: Readable) => void) => {
		assert.equal(target.href, url);
		assert.equal(options.agent, false);
		assert.equal(options.rejectUnauthorized, true);
		const req = new EventEmitter();
		options.lookup!(target.hostname, { all: true }, (error, approved) => {
			if (error) {
				req.emit('error', error);
				return;
			}
			assert.deepEqual(approved, publicAddresses);
			connected++;
			onResponse(Object.assign(Readable.from(body), { statusCode, headers }));
		});
		return req;
	});

	assert.equal(await readPublicJson('http://catalog.example.com', {}), null);
	assert.equal(request.mock.callCount(), 0);
	assert.deepEqual(await readPublicJson(url, {}), { ok: true });
	assert.deepEqual(resolver.mock.calls[0].arguments, ['catalog.example.com.', { all: true }]);

	for (const entry of [
		{ address: '10.0.0.1', family: 4 }, { address: '100.64.0.1', family: 4 },
		{ address: '169.254.0.1', family: 4 }, { address: '224.0.0.1', family: 4 },
		{ address: '::1', family: 6 }, { address: 'fd00::1', family: 6 },
		{ address: '::ffff:192.0.2.1', family: 6 }, { address: '3fff::1', family: 6 }
	]) {
		addresses = [...publicAddresses, entry];
		assert.equal(await readPublicJson(url, {}), null);
	}
	addresses = [];
	assert.equal(await readPublicJson(url, {}), null);
	assert.equal(connected, 1);

	addresses = publicAddresses;
	statusCode = 302;
	headers = { location: 'https://another.example.com/' };
	assert.equal(await readPublicJson(url, {}), null);
	assert.equal(connected, 2);

	statusCode = 200;
	headers = { 'content-length': String(8 * 1024 * 1024 + 1) };
	assert.equal(await readPublicJson(url, {}), null);
	headers = {};
	body = [Buffer.alloc(8 * 1024 * 1024), Buffer.from(' ')];
	assert.equal(await readPublicJson(url, {}), null);
});
