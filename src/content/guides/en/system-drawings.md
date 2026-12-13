---
title: "The system drawings: the wiring diagram in motion"
description: "The electrical design of the Apollo off-grid system step by step: grid supply, changeover switches, MultiPlus-II, battery, Lynx, PV, Cerbo GX and earthing."
date: 2026-12-13
tags: [drawings, wiring diagram, Victron, electrical]
products: [victron-multiplus-ii-48-6k5, victron-lynx-distributor-m10, victron-smartsolar-mppt-150-45, energy-meter-em540, ess-diy-battery-bank]
---

The multi-line diagram shows every line, protection device and cable of the installation. Here the same drawing became an animation: each step highlights one part of the system, and the lines show how energy flows.

<div class="embed16x9"><iframe src="/apollo_system.html" title="The Apollo system in motion" loading="lazy" allow="fullscreen" allowfullscreen></iframe></div>
<p class="embed-cap"><span>Plays by itself · ‹ › arrows or ← → keys to step (in Greek). Numbers [1], [2]… are the diagram's item codes.</span><a href="/apollo_system.html" target="_blank" rel="noopener">Full screen ⤢</a></p>

## The eight parts

1. **At a glance.** Two PV fields charge the battery through two MPPTs. The MultiPlus-II supplies the house, and the grid stays as a backup.
2. **Grid supply and sub-panel.**
   - Three-phase 3×40A supply and a 4P 63A main switch.
   - 3 × C40 breakers and a Type 1+2 surge arrester.
   - EM540 meter and a KWS-306WF over/under-voltage relay.
3. **Changeover.** Two manual changeover switches (MTS1 grid, MTS2 Victron) with a mechanical interlock, so grid and inverter never run in parallel.
4. **MultiPlus-II 48/6k5/100-50.**
   - AC-IN with C32 and a 30mA RCCB, limited to ≤ 30 A.
   - AC-OUT-1 with C32 and RCCB, bridged to the three phases of MTS2.
   - AC-OUT-2 off.
5. **DC side.**
   - EEL V6-PRO battery: 16 × EVE MB31 314Ah, 16.08 kWh, with a JK-PB2A16S20P BMS.
   - Positive: T-Class 200A fuse → 200A DC breaker → Lynx → MEGA 200A → MultiPlus.
   - 2 × 50 mm² cables.
6. **PV.**
   - East field: 9 panels, 3 strings × 3 = 2,205 W.
   - West field: 12 panels, 4 strings × 3 = 2,940 W.
   - Two SmartSolar MPPT 150/45, with 60A fuses on the Lynx.
7. **Monitoring.** The Cerbo GX talks to the MultiPlus (VE.Bus), the BMS (CAN), the MPPTs and the EM540 (RS485). It sends data to VRM and runs the Load Manager.
8. **TT earthing.** A continuous 10 mm² PE conductor and two earth electrodes, with a 30mA RCD in the main panel.

> The design follows ELOT/HD 60364. Compliance must be checked and signed by a licensed electrician.

## The drawings as PDF

- [Single-line diagram](/files/apollo-monogrammiko.pdf) (A1, with bill of materials)
- [Multi-line diagram](/files/apollo-polygrammiko.pdf) (A1, with bill of materials, legend and notes)

![Multi-line diagram, page 1](/files/previews/apollo-polygrammiko-1-sm.jpg)

All drawings and diagrams are also in the [System drawings](/en/drawings/) category.
