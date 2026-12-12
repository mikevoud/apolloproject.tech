---
title: "How to choose an MPPT charge controller"
description: "Cold voltage, hot voltage, short-circuit current and power: the four checks that make panels and controller match."
date: 2026-12-12
tags: [MPPT, Victron, panels]
products: [victron-smartsolar-mppt-150-45]
---

An MPPT controller takes the panels' energy at their high voltage and converts it to the battery voltage. With Victron the name gives the two key limits: a **150/45** accepts up to **150 V** from the panels and charges with up to **45 A**.

The [MPPT selector](/en/guides/mppt/) tool runs all the checks automatically. Here is what it checks.

## 1. Open-circuit voltage in the cold (the most important)

Panel voltage **rises as temperature drops**. On a cold, sunny winter morning the voltage exceeds the datasheet value. If it exceeds the controller's limit, it can destroy it.

> Cold Voc = Voc × panels in series × (1 + Voc coefficient × (Tmin − 25))

Example: a panel with Voc 40.29 V and a coefficient of −0.20 %/°C, at −5 °C: 40.29 × (1 + 0.002 × 30) ≈ 42.7 V each. Three in series give 128 V (fits a 150 V controller). Four give 171 V (needs a 250 V controller).

## 2. Operating voltage in the heat

In summer the cells reach 65–70 °C and the voltage drops. To start charging, the panel voltage must be at least **5 V above the battery voltage**; for 48 V systems that means at least 2–3 panels in series in practice.

## 3. Short-circuit current

The sum of the Isc of parallel strings must stay below the datasheet's "Max PV short circuit current". High-current panels (14–15 A) quickly reach the limits of small controllers.

## 4. Power

Controller nominal power ≈ charge current × charge voltage. For the 150/45 at 48 V it is about 2,600 W. You can add **up to roughly 30% more panel power**: at summer noon the controller simply limits the power, but you gain energy in the mornings, afternoons and in winter.

## Series or parallel?

- **More in series:** higher voltage, lower current, thinner cables and lower losses. Limited by the cold voltage.
- **More in parallel:** needs connectors or a DC board and, above two strings, a fuse on each string.
- Panels with different orientations (e.g. East and West) are best on **separate** controllers.

Before buying, confirm the choice with the [Victron MPPT calculator](https://www.victronenergy.com/mppt-calculator).
