---
title: "Designing an off-grid solar system step by step"
description: "From your home's consumption to a complete system: panels, MPPT, battery, inverter, cables and protection."
date: 2026-12-12
tags: [design, off-grid, solar]
products: [victron-multiplus-ii-48-6k5, victron-smartsolar-mppt-150-45, victron-cerbo-gx-core, victron-lynx-distributor-m10]
---

A solar system is designed **from consumption to panels**, not the other way round. The steps below are the same ones the [System design](/en/guides/design/) tool follows.

## 1. How much energy you need

- **Daily energy (kWh/day):** from your electricity bills (kWh per period ÷ days) or by adding up your appliances (power × hours).
- **Peak simultaneous power (W):** what can run at the same time, e.g. washing machine + microwave + fridge. This sizes the inverter.
- **Evening and night (%):** the part of consumption used without sun. This sizes the battery.

## 2. How much energy the sun gives where you live

Output per kWp changes a lot from month to month. In Athens, with panels facing south at 30°, one kWp gives about 1,550 kWh a year, but only about 2.4 kWh a day in December. Check your own location in the [PVGIS calculator](/en/guides/pvgis/).

- **Off-grid:** size for the **worst month**, or you will run short in winter. A steeper tilt (40–50°) helps in winter.
- **Hybrid (grid-tied):** the **yearly average** is enough; the grid covers winter.

## 3. System voltage

Above 1.5–2 kW, **48 V** is almost always the right choice: currents are four times lower than at 12 V, so thinner cables, lower losses and cheaper protection.

## 4. Panels and MPPT

The number of panels comes from the power you need (kWp ÷ panel power). They are then arranged in strings so that their voltage fits the MPPT, even in the cold. See [How to choose an MPPT charge controller](/en/guides/choosing-mppt/).

## 5. Battery

Capacity = energy used without sun × days of autonomy ÷ (depth of discharge × efficiency). Details in [Battery sizing](/en/guides/battery-sizing/).

## 6. Inverter

- Continuous power at least **25% above** your peak simultaneous load.
- Start-up surges (motors, air conditioners, pumps) must fit within the datasheet's peak power.
- Count its **self-consumption**: an inverter running 24 hours at 20–30 W uses 0.5–0.7 kWh a day.

## 7. Cables and protection

- DC cables with up to 1–2% voltage drop and a fuse on **every** line leaving the battery.
- For the inverter cable and fuse, follow the manufacturer's manual.
- A DC board with string fuses when there are more than two strings.
- An AC board with a changeover (bypass) switch, a 30 mA RCD and surge protection.
- See [Cable size and voltage drop](/en/guides/cable-sizing/).

## After the design

With the numbers in hand, work out the payback time in [Solar payback](/en/guides/solar-payback/). Before buying and installing, have the design checked by a licensed electrician.
