# [<img src="https://s3.vpndetection.io/vpndetection-public/brand/mark.svg" alt="VPNDetection" height="28"/>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=graylog-plugin) VPNDetection for Graylog

[![release](https://img.shields.io/github/v/release/vpndetection-io/graylog-plugin)](CHANGELOG.md)
[![license](https://img.shields.io/github/license/vpndetection-io/graylog-plugin)](LICENSE)

See in [Graylog](https://graylog.org) which visitors came through a VPN, Tor or a proxy, and get told when one of them signs in. This content pack asks [VPNDetection](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=graylog-plugin) about the `source_ip` and `destination_ip` of each message and writes the answer into it.

## Getting Started

Your mail server logged four thousand failed sign-ins last night, all with a `source_ip`. Once the pack is in, this search leaves the ones that came through a VPN or Tor:

```text
source_ip_vpn:true OR source_ip_tor:true
```

Many more come from rented servers, which a key on a paid plan finds as well:

```text
source_ip_hosting:true AND NOT source_ip_relay:true
```

You need Graylog 7.0 or newer.

1. [Sign up](https://app.vpndetection.io/auth/signup?utm_source=readme&utm_medium=referral&utm_campaign=graylog-plugin) and copy your key from the console. It's free, without a card, and enough to recognize VPNs, Tor and privacy relays.
2. Get `content_pack.json` from the [latest release](https://github.com/vpndetection-io/graylog-plugin/releases/latest). Under **System** > **Content Packs**, press **Upload** and choose it.
3. Press **Install** next to **VPNDetection IP enrichment** and paste your key.
4. Under **System** > **Lookup Tables** > **Data Adapters**, edit **VPNDetection**, turn on **Custom Error TTL** and make it 1 hour. A pack can't bring that setting along. Without it, an address that got no answer is asked about again every 5 seconds.
5. Under **System** > **Pipelines**, open **VPNDetection**, press **Edit connections** and pick the streams it should work on. Until then it looks nothing up.

Still no new fields? Look at **System** > **Configurations** > **Message Processors**. **Pipeline Processor** has to come after **Message Filter Chain**, because that one puts messages into streams. If the **Geo-Location Processor** is on, turn it off, since it writes some of the same fields.

## Get told when somebody signs in through Tor

A failed sign-in through Tor is somebody trying. One that worked is worth a look the same hour. Under **Alerts** > **Event Definitions**, create one of the type **Filter & Aggregation** with the search your sign-ins need, for example:

```text
action:login AND outcome:success AND source_ip_tor:true
```

Give it a notification, and ask that person for a second factor before they go on. Do the same with `source_ip_vpn:true` only where your staff have no reason to be on a VPN, or it goes off all day.

Never alert on `source_ip_hosting` or a proxy field by itself. iPhones with iCloud Private Relay come from addresses that are often both, so add `AND NOT source_ip_relay:true`, as in the search for rented servers.

## Fields

Each exists for `destination_ip` as well, with `destination_` in front. A field is missing when your key doesn't answer it, and that means nobody looked. It never means `false`.

| Field | What it says | Answered for |
| --- | --- | --- |
| `source_ip_vpn` | whether it's a VPN | a free key |
| `source_ip_tor` | whether it's a Tor node | a free key |
| `source_ip_relay`, `source_ip_relay_provider` | whether it's a privacy relay such as iCloud's, and whose | a free key |
| `source_ip_vpn_provider` | which VPN service | a paid plan |
| `source_ip_hosting` | whether it's a server at a hosting or cloud provider | a paid plan |
| `source_ip_hosting_provider` | which provider | a paid plan that includes it |
| `source_ip_public_proxy`, `source_ip_datacenter_proxy`, `source_ip_isp_proxy`, `source_ip_residential_proxy`, `source_ip_mobile_proxy` | whether it was seen as one of these proxies | a paid plan that includes them |
| `source_geo_country_iso`, `source_geo_country`, `source_geo_timezone` | the country, in two letters and in words, and its time zone | a free key |
| `source_geo_region`, `source_geo_city`, `source_geo_name`, `source_geo_coordinates` | the region and the city, the two together with the country's code, and the point for a world map | a paid plan |
| `source_as_number`, `source_as_organization` | the network it's on, and who runs it | a free key |
| `source_ip_as_type` | `isp`, `hosting`, `business`, `education` or `government` | a paid plan |
| `source_ip_hostname` | its reverse DNS name | a free key |
| `source_ip_company`, `source_ip_company_domain`, `source_ip_company_type` | the company that uses it | a paid plan that includes it |
| `source_ip_abuse_email` | where to complain about it | a paid plan that includes it |

The `geo` and `as` fields have the names Graylog's own Geo-Location processor uses, so dashboards made for it keep working. What each plan answers is on the [pricing page](https://vpndetection.io/pricing?utm_source=readme&utm_medium=referral&utm_campaign=graylog-plugin).

If your address is in another field, `client_ip` say, copy the rule **VPNDetection: source_ip**, change every `source_` in it to `client_`, and add the copy to the pipeline's first stage. The answers are then in `client_ip_vpn`, `client_geo_country` and so on.

## When no answer comes

The message goes through without the fields. `server.log` has the reason, whether your key was refused or your [quota](https://docs.vpndetection.io/api/rate-limits?utm_source=readme&utm_medium=referral&utm_campaign=graylog-plugin#past-your-quota) is used up. If our API doesn't answer at all, the message waits for Graylog's `http_read_timeout` first, 10 seconds unless you changed it.

Each Graylog node asks about an address once a day and remembers up to 100,000 of them, so a night of failed sign-ins from one address costs one lookup. Only the first message from a new address waits.

## What leaves Graylog

The address and your key go to `https://api.vpndetection.io`, and nothing else from the message does. Private and reserved addresses stay where they are. Graylog keeps the key in the data adapter and in its record of the installation, and anyone who may open either can read it.

## A new version, or a new key

Graylog can't upgrade a pack where it is, and it refuses to install a second one next to it. Uninstall yours on its page under **System** > **Content Packs**, upload and install the new one, and repeat steps 4 and 5. The pipeline goes with the old pack, so a rule you copied for `client_ip` or another field stops until you add it to the new pipeline's first stage.

For a new key alone, edit the **VPNDetection** data adapter and replace the value of its `X-Api-Key` header. Delete the old key in the console, since the record of the installation goes on showing it.

## Working on the pack

`rules/lookup.rule` is the rule, and `node scripts/build.mjs` makes `content_pack.json` from it. `bash scripts/e2e.sh` installs the pack in two versions of Graylog in Docker and sends messages through it.

## Other Libraries

There are official VPNDetection client libraries available for many languages including PHP, Python, Go, Java, Ruby, and many popular frameworks such as Django, Rails, and Laravel. See our GitHub at https://github.com/vpndetection-io for more.

## About VPNDetection

VPN Detection API: Accurate anonymity detection identifying VPNs, residential proxies, hosting servers, Tor nodes, CDNs, relays and more.

[<picture><source media="(prefers-color-scheme: dark)" srcset="https://s3.vpndetection.io/vpndetection-public/brand/logo-dark.svg"><img src="https://s3.vpndetection.io/vpndetection-public/brand/logo.svg" alt="VPNDetection" height="40"/></picture>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=graylog-plugin)

## License

This project is licensed under the [MIT License](LICENSE).
