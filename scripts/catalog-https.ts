import dns from 'node:dns/promises';
import type { IncomingMessage } from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';

const hostnamePattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const reservedTld = /\.(?:alt|arpa|example|internal|invalid|local|localhost|onion|test)$/i;

function isPublicHostname(hostname: string): boolean {
	return hostname.length <= 253 && hostnamePattern.test(hostname) && !reservedTld.test(hostname);
}

function parsePublicHttpsUrl(value: string): URL | null {
	if (!/^https:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?(?=\/|\?|$)/i.test(value) || /[\s\\#]/.test(value)) return null;
	const url = URL.parse(value);
	return url && url.port !== '0' && isPublicHostname(url.hostname) ? url : null;
}

export function didDocumentUrl(did: unknown): URL | null {
	if (typeof did !== 'string' || /\s/.test(did)) return null;
	if (/^did:plc:[a-z2-7]{24}$/.test(did)) return new URL(`https://plc.directory/${did}`);
	if (!did.startsWith('did:web:')) return null;
	const hostname = did.slice('did:web:'.length);
	return isPublicHostname(hostname) ? new URL(`https://${hostname}/.well-known/did.json`) : null;
}

export function pdsOrigin(did: string, document: unknown): string | null {
	const doc = document as { id?: unknown; service?: unknown } | null;
	if (doc?.id !== did || !Array.isArray(doc.service)) return null;
	const service = doc.service.find((entry) =>
		(entry?.id === '#atproto_pds' || entry?.id === `${did}#atproto_pds`) &&
		entry.type === 'AtprotoPersonalDataServer'
	);
	const endpoint: unknown = service?.serviceEndpoint;
	if (typeof endpoint !== 'string' || !/^https:\/\/[^/?#]+\/?$/i.test(endpoint)) return null;
	return parsePublicHttpsUrl(endpoint)?.origin ?? null;
}

// https://www.iana.org/assignments/iana-ipv4-special-registry
const nonPublicV4 = new BlockList();
for (const [address, prefix] of [
	['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
	['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
	['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]
] as const) nonPublicV4.addSubnet(address, prefix);

// https://www.iana.org/assignments/iana-ipv6-special-registry
const globalUnicastV6 = new BlockList();
globalUnicastV6.addSubnet('2000::', 3, 'ipv6');
const nonPublicV6 = new BlockList();
for (const [address, prefix] of [
	['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]
] as const) nonPublicV6.addSubnet(address, prefix, 'ipv6');

function isPublicAddress({ address, family }: { address: string; family: number }): boolean {
	if (address.includes('%') || isIP(address) !== family) return false;
	if (family === 4) return !nonPublicV4.check(address);
	return family === 6 && globalUnicastV6.check(address, 'ipv6') && !nonPublicV6.check(address, 'ipv6');
}

const MAX_JSON_BYTES = 8 * 1024 * 1024;
class NonPublicDestination extends Error {}

export async function readPublicJson<T>(
	value: string,
	headers: Record<string, string>,
	timeoutMs = 20000
): Promise<T | null> {
	const url = parsePublicHttpsUrl(value);
	if (!url) return null;
	const signal = AbortSignal.timeout(timeoutMs);
	const options: https.RequestOptions & { autoSelectFamily: boolean } = {
		headers: { ...headers, 'accept-encoding': 'identity' },
		signal,
		agent: false,
		rejectUnauthorized: true,
		autoSelectFamily: true,
		// The socket can use only this validated DNS result. TLS and Host still use the URL hostname.
		lookup(hostname, options, callback) {
			void dns.lookup(`${hostname}.`, { all: true }).then((addresses) => {
				if (!addresses.length || addresses.some((entry) => !isPublicAddress(entry))) {
					callback(new NonPublicDestination(), []);
					return;
				}
				if (options.all) callback(null, addresses);
				else callback(null, addresses[0].address, addresses[0].family);
			}, (error: NodeJS.ErrnoException) => callback(error, []));
		}
	};
	try {
		const response = await new Promise<IncomingMessage>((resolve, reject) => {
			https.get(url, options, resolve).on('error', reject);
		});
		const status = response.statusCode ?? 0;
		if (status < 200 || status >= 300) {
			response.destroy();
			if ((status >= 300 && status < 400) || status === 400 || status === 404) return null;
			throw new Error(`HTTP ${status}`);
		}
		if (Number(response.headers['content-length']) > MAX_JSON_BYTES) {
			response.destroy();
			return null;
		}
		const chunks: Buffer[] = [];
		let length = 0;
		for await (const chunk of response as AsyncIterable<Buffer>) {
			length += chunk.length;
			if (length > MAX_JSON_BYTES) return null;
			chunks.push(chunk);
		}
		return JSON.parse(Buffer.concat(chunks, length).toString('utf8')) as T;
	} catch (error) {
		if (error instanceof NonPublicDestination) return null;
		throw error;
	}
}
