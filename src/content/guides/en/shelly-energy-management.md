---
title: "Energy management with Shelly: fixed IPs and settings"
description: "How the Shelly plugs and relays (fridge, iron, air fryer, microwave, washing machine, coffee maker) work with the Cerbo GX Load Manager: fixed IP addresses, settings and operation."
date: 2026-12-13
tags: [Shelly, Node-RED, Cerbo GX, load management]
products: [victron-cerbo-gx-core, victron-multiplus-ii-48-6k5]
---

In an off-grid system the inverter and battery have limits. The **Shelly** devices measure the big household loads and can switch them on or off. The **Load Manager**, a Node-RED flow running on the **Cerbo GX**, decides when each appliance is allowed, based on the battery, the sun and the MultiPlus-II load.

<div class="embed16x9"><iframe src="/shelly_em.html" title="Energy management with Shelly" loading="lazy" allow="fullscreen" allowfullscreen></iframe></div>
<p class="embed-cap"><span>The animation plays by itself · ‹ › arrows or ← → keys to step (in Greek). Limits and priorities are indicative.</span><a href="/shelly_em.html" target="_blank" rel="noopener">Full screen ⤢</a></p>

## The devices

| Appliance | Shelly | IP | After a power cut |
|---|---|---|---|
| Iron | Plug S Gen3 | 192.168.1.101 | **OFF**, does not come back on |
| Washing machine | 1PM Gen3 | 192.168.1.102 | Restore last |
| Air fryer | Plug S Gen3 | 192.168.1.103 | Restore last |
| Microwave | Plug S Gen3 | 192.168.1.104 | Restore last |
| Coffee maker | Plug S Gen3 | 192.168.1.105 | Restore last |
| Fridge | Plug S Gen3 | 192.168.1.110 | Metering only, **always ON** |

## Why fixed IPs

The Load Manager talks to each Shelly by its IP address. If the router gives one a different IP, Node-RED "loses" it. So every Shelly must always keep the same IP.

The range **101–110** is usually outside the router's DHCP range (e.g. .100–.200 or .2–.254). If your DHCP pool covers these addresses, prefer method A.

### Method A (recommended): DHCP reservation on the router

1. Open the router in a browser (usually 192.168.1.1 or 192.168.1.254; details are on its label).
2. Find LAN → DHCP → "Static leases" or "Address reservation". The name differs per model.
3. In the connected-devices list, find each Shelly (named like `shellyplug-s-XXXXXX`) and note its MAC.
4. Add a MAC → IP reservation following the table and save.
5. Unplug each Shelly for 5 seconds so it picks up the new IP.
6. Check by opening `http://192.168.1.101` etc.: the Shelly page should appear.

### Method B: static IP inside the Shelly

Use it if the router has no reservation option or its pool overlaps these addresses.

1. Open the Shelly page at its current IP.
2. Settings → Wi-Fi (or Network).
3. Under "Wi-Fi 1" choose **Static IP**: IP from the table, netmask 255.255.255.0, gateway and DNS set to the router IP (e.g. 192.168.1.1).
4. Save. The Shelly reconnects within seconds. Make sure no other device uses that IP.

## Settings on every Shelly

- **Power on default / Restore last state:** iron → **Off**; washing machine, air fryer, microwave and coffee maker → **Restore last**. The fridge is never switched, only metered.
- **No "Auto-off" or timers** that could clash with the Load Manager.
- If **authentication / password** is enabled on its web page, it has to be added to the Node-RED flow.
- Note each MAC in the table and keep the sheet in the installation's electrical panel.

## How it works

- **Normally:** the Shellys keep reporting power and state. The Load Manager does not intervene.
- **Overload risk:** when the total approaches the MultiPlus-II limit (6,500 VA), the lowest-priority appliance is switched off first, for example the iron.
- **Low battery, no sun:** non-essential loads are switched off. The fridge is never cut.
- **Solar surplus:** with a full battery everything is allowed, a good time for the washing machine and ironing.
- **After a power cut:** each Shelly returns to the state you set. The iron stays off for safety.

The devices and instruction PDFs are in the [Shelly integration](/en/shelly/) category, and their live values on [My system live](/en/live/).
