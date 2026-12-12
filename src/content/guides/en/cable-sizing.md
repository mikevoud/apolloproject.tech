---
title: "Cable size and voltage drop"
description: "How to size DC and AC cables, which voltage-drop limits apply and why the fuse protects the cable."
date: 2026-12-12
tags: [cables, fuses, DC]
products: [dc-cables, ac-cables, cable-lugs-ferrules]
---

A thin cable wastes energy as heat and, when overloaded, can catch fire. In low-voltage DC systems the currents are high, so cable size matters a lot. Work it out in the [Cable size](/en/guides/cables/) tool.

## Two checks

**1. Voltage drop**

> Cross-section (mm²) = 2 × length (m) × current (A) × ρ ÷ allowed drop (V)

where ρ ≈ 0.0225 Ω·mm²/m for copper at operating temperature and "length" is the **one-way** distance (the 2 counts + and −). Usual limits: **1%** for battery and inverter, **1–2%** for solar, **3%** for AC lines.

**2. Heating (current rating)**

Each size carries a certain current, depending on insulation and installation method (in conduit, on a tray, bundled with other cables). Choose the **larger** of the two sizes.

## Example

A 45 A MPPT to a 48 V battery, 2 m away, 1% drop (0.48 V): 2 × 2 × 45 × 0.0225 ÷ 0.48 ≈ 8.4 mm² → **10 mm²**.

## Fuses

- The fuse **protects the cable**: it must be above the operating current (about ×1.25) but below the cable's current rating.
- DC needs fuses and breakers **rated for DC** and the system voltage; an AC fuse may not quench the arc.
- Every line leaving the battery has its own fuse, as close to the terminal as possible.

## The inverter is a special case

An inverter draws large current peaks. So the cable size and fuse between battery and inverter follow **the manufacturer's manual**, not just the calculation. For the MultiPlus-II 48/5000, Victron recommends 70 mm² and a 200 A fuse for cables up to 5 m.

## Solar cables

Use dedicated **H1Z2Z2-K** solar cable (UV and temperature resistant), usually 4 or 6 mm², with genuine MC4 connectors of the same type at both ends.

## Good workmanship

- Lugs of the right size, crimped with the proper tool; ferrules on flexible cables.
- Tighten to the torque in the manual; a loose connection heats up.
- Equal length and size on + and − when connecting batteries in parallel.
