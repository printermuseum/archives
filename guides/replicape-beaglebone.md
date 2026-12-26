---
title: Which BeagleBone and which system image go with a Replicape
summary: What each Replicape version fits on, which system image has Redeem or Klipper, and where the images are.
link: Set up a Replicape
printers: []
---

A Replicape has no processor of its own. It plugs onto a BeagleBone, which runs the printer.

## Which BeagleBone

| Board | Works? |
|---|---|
| [BeagleBone Black](/parts/boards/beagleboard/beaglebone-black/) | Yes. This is the board that the guides for both Replicape versions use. |
| [BeagleBone](/parts/boards/beagleboard/beaglebone/) (the white original) | Named by the maker as fitting. We found no report of a test. |
| [BeagleBone Black Wireless](/parts/boards/beagleboard/beaglebone-black-wireless/) | From Umikaze 2.1.1 on. An early Kamikaze 2.1.0 [did not boot on it](https://github.com/intelligent-agent/Refactor/issues/20). |
| [BeagleBone Green](/parts/boards/seeed/beaglebone-green/) | ["Probably"](https://github.com/intelligent-agent/replicape), says the maker. We found no test. |
| [BeagleBone Blue](/parts/boards/beagleboard/beaglebone-blue/) | No. It does not have the two long headers that a Replicape plugs into. |
| [PocketBeagle](/parts/boards/beagleboard/pocketbeagle/) and [PocketBeagle 2](/parts/boards/beagleboard/pocketbeagle-2/) | No. They do not have those headers either. |
| [BeagleBone AI](/parts/boards/beagleboard/beaglebone-ai/) and [AI-64](/parts/boards/beagleboard/beaglebone-ai-64/) | Not with these images: they are made for the processor of the Black. |

Early BeagleBone Black boards have 2 GB of built-in storage. Umikaze 2.1.1 [does not fit there](https://wiki.iagent.no/wiki/Release_notes_Umikaze_2.1.1),
so run it from a microSD card.

## Which system image

| Image | Date | Runs the printer with | Screen and web page |
|---|---|---|---|
| Thing image (Ångström Linux) | 2014 | Redeem | Toggle, OctoPrint |
| [Kamikaze 2.0.8](https://github.com/eliasbakken/Kamikaze2/releases/tag/v2.0.8) | October 2016 | Redeem | Toggle, OctoPrint |
| [Kamikaze 2.1.0](https://github.com/intelligent-agent/Refactor/releases/tag/2.1.0) | January 2017 | Redeem | Toggle, OctoPrint 1.3.1 |
| [Umikaze 2.1.1](https://github.com/intelligent-agent/Refactor/releases/tag/v2.1.1) | September 2017 | Redeem | Toggle, OctoPrint |
| [Refactor 3.0.3](https://github.com/intelligent-agent/Refactor/releases/tag/v3.0.3) | February 2022 | Klipper | Toggle, OctoPrint, Mainsail |

- **To run Klipper**, take Refactor 3.0.3. It is the last one for the Replicape: 3.1 and later are only for the Recore.
- **To run Redeem as it was**, take Umikaze 2.1.1.
- **Without a ready image**, Klipper [explains how to install it on a BeagleBone](https://www.klipper3d.org/Beaglebone.html)
  and has [settings for the Replicape B3](https://github.com/Klipper3d/klipper/blob/master/config/generic-replicape.cfg).

## Before you connect anything

- End stop sensors must give 3.3 V. The BeagleBone's inputs [do not take 5 V](https://wiki.iagent.no/wiki/Replicape_Rev_A).
- Replicape B3: when you install Umikaze 2.1.1, [cut the power to the heaters, or power only the BeagleBone](https://github.com/intelligent-agent/Refactor/releases/tag/v2.1.1).

## Copies of the projects

[Replicape boards](https://github.com/printermuseum/replicape), [Redeem](https://github.com/printermuseum/redeem),
[Toggle](https://github.com/printermuseum/toggle), [Refactor](https://github.com/printermuseum/Refactor) and
[Kamikaze 2](https://github.com/printermuseum/Kamikaze2), and [the maker's blog and shop pages](https://github.com/printermuseum/iagent-site).
