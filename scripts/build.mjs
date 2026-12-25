// Writes content_pack.json, the file Graylog takes, from rules/ and what is below:
//
//   node scripts/build.mjs [<the API's address> <file>]        for a test, a pack that asks another API
//
// Graylog knows an installed pack by its id and revision, and each part of it by its id, so those never change. A
// release raises `rev`, in step with the version.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const brand = {
    name: 'vpndetection',
    title: 'VPNDetection',
    org: 'vpndetection-io',
    site: 'https://vpndetection.io',
    api: 'https://api.vpndetection.io',
    console: 'https://app.vpndetection.io',
    version: '1.0.0',
    rev: 1,
    pack: 'b815db00-89e3-4217-9f45-5339cb1b1ee5',
    entities: {
        adapter: '945cf77d-ae42-49d9-9fba-6acf4f2ba101',
        cache: '945cf77d-ae42-49d9-9fba-6acf4f2ba102',
        table: '945cf77d-ae42-49d9-9fba-6acf4f2ba103',
        allowed: '945cf77d-ae42-49d9-9fba-6acf4f2ba104',
        pipeline: '945cf77d-ae42-49d9-9fba-6acf4f2ba105',
        source: '945cf77d-ae42-49d9-9fba-6acf4f2ba106',
        destination: '945cf77d-ae42-49d9-9fba-6acf4f2ba107',
    },
};
const key = `${brand.name.toUpperCase()}_API_KEY`;
const root = new URL('..', import.meta.url);
const [api = brand.api, file = fileURLToPath(new URL('content_pack.json', root))] = process.argv.slice(2);
const lookupRule = readFileSync(new URL('rules/lookup.rule', root), 'utf8');

function value(of) {
    if (typeof of === 'boolean') {
        return { '@type': 'boolean', '@value': of };
    }
    return typeof of === 'number' ? { '@type': 'long', '@value': of } : { '@type': 'string', '@value': of };
}

function values(of) {
    return Object.fromEntries(Object.entries(of).map(([name, one]) => [name, value(one)]));
}

function entity(type, id, data) {
    return {
        v: '1',
        type: { name: type, version: '1' },
        id,
        data,
        constraints: [{ type: 'server-version', version: '>=7.0.0' }],
    };
}

const { entities: ids } = brand;
const scope = { _scope: value('DEFAULT') };
const rules = ['source', 'destination'].map((side) => ({ side, text: lookupRule.replaceAll('@side@', side) }));
const pack = {
    v: '1',
    id: brand.pack,
    rev: brand.rev,
    name: `${brand.title} IP enrichment`,
    summary: 'Says in your messages whether source_ip and destination_ip are a VPN, Tor, a proxy, a relay or a server.',
    description: [
        `Asks the [${brand.title}](${brand.site}) API about \`source_ip\` and \`destination_ip\`, once a day for each`,
        'address, and adds the answer to the message: whether a VPN, Tor, a proxy, a privacy relay or a server is behind',
        "it, then its country and network, in the fields that Graylog's own Geo-Location processor writes.",
        '',
        "After you install it, set the data adapter's **Custom Error TTL**, and connect the",
        `**${brand.title}** pipeline to your streams. Nothing is looked up before that.`,
        '',
        `Version ${brand.version}. Your plan decides which fields are answered:`,
        `see https://github.com/${brand.org}/graylog-plugin.`,
    ].join('\n'),
    vendor: brand.title,
    url: `https://github.com/${brand.org}/graylog-plugin`,
    parameters: [
        {
            name: key,
            title: `${brand.title} API key`,
            description: `Create one at ${brand.console}. A free key, with no card, works.`,
            type: 'string',
            default_value: null,
        },
    ],
    entities: [
        entity('url_allowlist_entry', ids.allowed, {
            // One of its own for each revision: Graylog removes it by this ID when an installation fails, and an
            // installation of a revision beside the one in use does.
            id: `${ids.allowed.slice(0, -4)}${String(brand.rev).padStart(4, '0')}`,
            type: 'regex',
            title: `${brand.title} API`,
            value: `^${api.replaceAll('.', '\\.')}/[^/?#]+$`,
        }),
        entity('lookup_adapter', ids.adapter, {
            ...scope,
            ...values({
                name: brand.name,
                title: brand.title,
                description: `Everything the ${brand.title} API answers of an address.`,
            }),
            configuration: {
                ...values({
                    type: 'httpjsonpath',
                    url: `${api}/\${key}`,
                    single_value_jsonpath: '$.ip',
                    multi_value_jsonpath: '$',
                    user_agent: `${brand.name}-graylog/${brand.version}`,
                }),
                headers: { 'X-Api-Key': { '@type': 'parameter', '@value': key } },
            },
        }),
        entity('lookup_cache', ids.cache, {
            ...scope,
            ...values({
                name: brand.name,
                title: brand.title,
                description: 'A day for each address, on each Graylog node.',
            }),
            configuration: {
                ...values({ type: 'guava_cache' }),
                max_size: { '@type': 'integer', '@value': 100000 },
                ...values({
                    expire_after_access: 0,
                    expire_after_write: 24,
                    expire_after_write_unit: 'HOURS',
                    ignore_null: false,
                }),
            },
        }),
        entity('lookup_table', ids.table, {
            ...scope,
            ...values({
                name: brand.name,
                title: brand.title,
                description: `What ${brand.title} knows of an address.`,
                cache_name: ids.cache,
                data_adapter_name: ids.adapter,
                default_single_value: '',
                default_single_value_type: 'NULL',
                default_multi_value: '',
                default_multi_value_type: 'NULL',
            }),
        }),
        ...rules.map(({ side, text }) =>
            entity(
                'pipeline_rule',
                ids[side],
                values({
                    title: `${brand.title}: ${side}_ip`,
                    description: `Looks ${side}_ip up with ${brand.title}, and adds what it answers.`,
                    source: text,
                }),
            ),
        ),
        entity('pipeline', ids.pipeline, {
            ...values({
                title: brand.title,
                description: `Adds what ${brand.title} knows of source_ip and destination_ip.`,
                source: [
                    `pipeline "${brand.title}"`,
                    'stage 0 match either',
                    ...rules.map(({ side }) => `rule "${brand.title}: ${side}_ip";`),
                    'end',
                ].join('\n'),
            }),
            connected_streams: [],
        }),
    ],
};
writeFileSync(file, `${JSON.stringify(pack, null, 2)}\n`);
console.log(`${file}: revision ${brand.rev}, version ${brand.version}`);
