---
title: Firmware for the Wanhao Duplicator i3 Plus, tested
summary: What the stock firmware does when a sensor fails or a file ends, and which other firmware exists.
link: Stock firmware faults, tests and other firmware
printers: [wanhao/duplicator-i3-plus, powerspec/duplicator-i3-plus, monoprice/maker-select-plus]
---

**Nothing here was tried on a real printer.** The real firmware files ran on a simulated ATmega2560 processor with an SD card, touch
screen, sensors and motor drivers.

## When a temperature sensor fails

The nozzle was set to 200 °C and the bed to 60 °C.

| Firmware | Sensor slipped out, still reads 25 °C | Sensor unplugged |
|---|---|---|
| Stock 2.1.803 and v3 | **Both heaters stay at full power** | Heaters off, no alarm |
| Balco 1.1.2 | **Both heaters stay at full power** | Heaters off, no alarm |
| Mark II 1.02 | **Both heaters stay at full power** | Stops |
| ADVi3++ 3.0.2 and 6.1.0 | Stops after 30 seconds | Stops |

The slipped-sensor test ran for about two minutes. In Wanhao's 2.18 source the heating check and the watchdog are switched off. A Mark II source
that extesy published in 2019 has the protection on.

No firmware can stop a heater whose switching transistor has failed closed. Stay in the room while it heats.

## When a print ends early

There are two separate faults.

**The last command gets lost.** This happens when the G-code file doesn't end with a line break. If that command is `M104 S0`, the nozzle stays hot.
All five stock files tested do it: 2.1.803, v3, Balco 1.1.2, Mark II 0.161 and Mark II 1.02.

**The screen says it's finished too soon.** In 2.1.803 and Balco 1.1.2 the home page comes back from 99 % on, while commands are still waiting.
Touching Print there cut the test print off. This is fixed in v3.

ADVi3++ 3.0.2 has neither fault. ADVi3++ 6.1.0 can lose the last character of a file without a line break, which also comes from current Marlin.
Slicers normally write the line break.

What helps on stock firmware:

1. End the G-code file with the lines below. In the test they cured the first fault, not the second.
2. Don't touch the screen until the motors stop.

```
M104 S0
M140 S0
M400
M400
M400
M400
M400
;End
```

A comment behind the last command on the same line does not help.

## Which mainboard is in which printer

From the [hardware article by the ADVi3++ author](https://sebastien.andrivet.com/en/posts/wanhao-duplicator-i3-plus-3d-printers/). The number printed on
the board itself is the only proof.

| Printer | Mainboard |
|---|---|
| Wanhao Duplicator i3 Plus | 5.1 |
| PowerSpec Duplicator i3 Plus | 5.1 |
| Monoprice Maker Select Plus | 5.1 |
| Cocoon Create Touch, Balco 3D Touchscreen | 5.1 |
| Balco HE180021 | 5.2C |
| Duplicator i3 Plus Mark II | 5.4 |

## The other firmware, and where it comes from

- [ADVi3++](https://github.com/andrivet/ADVi3pp) by Sebastien Andrivet is its own fork of Marlin and is still developed.
- [i3Extra](https://github.com/nepeee/i3Extra) by nepeee, July 2017, is where the i3Plus+ family starts.
- [i3Plus+](https://github.com/Silverquark/i3PlusPlus) by Silverquark builds on i3Extra. Its last code is from September 2017.
- [Tuna-i3-Plus](https://github.com/ameisen/Tuna-i3-Plus) by ameisen is a fork of i3Plus+, March 2018.
- [i3Plus+ by BozarthPrime](https://github.com/BozarthPrime/i3PlusPlus) is a fork on Marlin 1.1.9, with finished files from August 2019.

We keep a copy of each: [ADVi3++](https://github.com/printermuseum/ADVi3pp), [i3Extra](https://github.com/printermuseum/i3Extra),
[i3Plus+](https://github.com/printermuseum/i3PlusPlus), [Tuna-i3-Plus](https://github.com/printermuseum/Tuna-i3-Plus),
[BozarthPrime's](https://github.com/printermuseum/i3PlusPlus-1) and the
[stock files](https://github.com/printermuseum/Duplicator-i3-Plus-firmware-collection).

This page has no flashing steps. Use each project's own instructions, and read "Before you flash" on the
[printer's page](/wanhao/duplicator-i3-plus/#other-firmware) first.
