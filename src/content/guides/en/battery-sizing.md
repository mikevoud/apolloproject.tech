---
title: "How much battery do I need?"
description: "kWh and Ah, depth of discharge, days of autonomy and current: how to size a LiFePO4 battery correctly."
date: 2026-12-12
tags: [battery, LiFePO4, autonomy]
products: [ess-diy-battery-bank]
---

The battery stores midday energy for the evening and night. The [Battery sizing](/en/guides/battery/) tool does the calculation from your appliances.

## kWh and Ah

Energy is measured in **kWh**. Ah alone says little without the voltage: kWh = Ah × V ÷ 1000. A 48 V battery (51.2 V nominal, 16 LiFePO4 cells) of 314 Ah holds about 16 kWh.

## The calculation

1. **Energy without sun:** daily consumption × evening/night share. For a home lived in all day 50–60%, for a home empty during the day 70–80%.
2. **Days of autonomy:** each extra cloudy day adds a full day of consumption.
3. **Depth of discharge and efficiency:** LiFePO4 about 90% and 95%; lead-acid 50% and 85%.

> Nominal capacity = energy needed ÷ (depth of discharge × efficiency)

Example: 8 kWh/day, 60% at night, 1 day of autonomy: 4.8 ÷ (0.9 × 0.95) ≈ 5.6 kWh.

Don't forget the **inverter's self-consumption**: 20–30 W for 24 hours is 0.5–0.7 kWh a day.

## Current: the battery must carry the inverter

A 4,000 W inverter at 48 V draws about 90–100 A. The BMS continuous discharge current must be higher. A small battery with a big inverter means the BMS will cut out on peaks.

## LiFePO4 or lead-acid?

- **LiFePO4:** 4,000–6,000+ cycles, 90% usable capacity, lighter, maintenance-free. Needs a BMS and **must not be charged below 0 °C**.
- **Lead-acid:** cheaper up front, but only half the capacity is usable and it lasts far fewer cycles.

## Practical tips

- A battery that is deeply discharged every day ages faster; a little extra capacity lasts more years.
- Let the BMS talk to the system (e.g. Cerbo GX over CAN) for correct charging.
- Put a fuse right at the battery output and size the cables as in [Cable size and voltage drop](/en/guides/cable-sizing/).
