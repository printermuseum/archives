---
title: Put the current system on a Recore, step by step
summary: How to back up an older Recore, install Rebuild with a USB stick, get it on Wi-Fi, and stop it freezing after a restart. Done on a Recore A7.
link: Install Rebuild on a Recore
printers: []
---

A [Recore](/parts/boards/thing-printer/recore/) keeps its software in soldered storage, so a new system goes on with a USB stick.
The maker's instructions are on the [Reflash](https://wiki.iagent.no/wiki/Reflash) and [Rebuild](https://wiki.iagent.no/wiki/Rebuild) pages.
We followed them on one Recore A7 on 30 December 2026, from Refactor 3.1.1 to Rebuild 1.1.0 with Mainsail. The times below are from that one board.

## What you need

- A USB stick of 4 GB or more. Everything on it is erased.
- The [Reflash 1.1.0](https://github.com/intelligent-agent/Reflash/releases/tag/v1.1.0) image, written to the stick.
- A [Rebuild 1.1.0](https://github.com/intelligent-agent/Rebuild/releases) image: Mainsail, Fluidd or OctoPrint.
- A network cable, a USB-C cable, and a computer for the first start.

There is [no upgrade in place](https://wiki.iagent.no/wiki/Rebuild) to 1.1.0. Save `printer.cfg` first.

## Start the board from the stick

The first time, a restart is not enough. We tried four restarts with the stick in, and the old system came back each time.
The maker's way is [FEL mode](https://wiki.iagent.no/wiki/Reflash), which worked for us:

1. Put the stick in the Recore and connect its USB-C port to the computer.
2. Hold the **FEL** button, press **RST**, then let go of both.
3. On the computer, run the `sunxi-fel` command from the maker's page. It loads the start-up files into the board's memory.
4. Open `http://recore.local`. The board may have a new network address.

## Back up, then install

1. In Reflash, make an image of the old system first. Ours took 14 minutes and 1.4 GB on the stick. Copy it to a computer as well.
2. Choose the Rebuild image, or upload it, and install it. Ours took a little over 4 minutes.
3. If you want to log in over SSH, turn it on for the new image in Reflash.
4. **Take the stick out**, then restart. With the stick in, the board starts Reflash again.

Keep the stick. It can start the board again and holds your backup.

## Log in

The user is `debian` and the first password is `temppwd`. The board makes you change it at the first login. If nobody logs in within an hour, it
[turns SSH off again](https://wiki.iagent.no/wiki/Rebuild), and you can turn it on from the web page.

## Wi-Fi

The Recore has no Wi-Fi of its own. It needs a USB adapter.

- **On USB-C power, only the two USB ports beside the HDMI port work** ([maker's page](https://wiki.iagent.no/wiki/Recore_A7)). In another port
  our adapter did not show up at all.
- Without a known network, the board opens its own, called `Recore`, with the password `12345678`. Change it.
- To join your network, log in and run `nmtui`.
- An adapter with a Realtek chip, USB id `0bda:c811`, worked without installing anything.

## Before you connect a heater

The settings that come with Rebuild 1.1.0 are made to start with nothing connected. For the heaters and the bed they allow readings
from -272 °C up to 300 °C. A missing sensor reads far below zero, and that does not stop the printer.
Set `min_temp` and `max_temp` to fit your printer first.

## The accelerometer

The [Remove A1](/parts/boards/thing-printer/remove/) has a USB-C socket and no plug of its own. It needs a USB-C cable that carries data.
The [maker's page](https://wiki.iagent.no/wiki/Remove_A1) has the settings for Klipper. We have not tested ours yet.

## If it freezes after a restart

Our A7 crashed within minutes of every warm restart, on Rebuild 1.1.0 and on 1.2.0-RC1. With the power taken away for a moment first, it ran.
The [maker's issue](https://github.com/intelligent-agent/Rebuild/issues/170) describes the same crash on another A7.

On our board the cause is one Linux driver, `sun8i_a33_mbus`, which changes the speed of the memory. On 1.2.0-RC1, with only that driver off, the board
survived 9 of 9 warm restarts, four minutes each. With either of two other drivers off instead, it survived none of 12.

To switch it off, log in and add this to the end of the `extraargs=` line in `/boot/armbianEnv.txt`, then restart:

```
modprobe.blacklist=sun8i_a33_mbus
```

`/boot` may be read-only. If so, run `sudo mount -o remount,rw /boot` first. We have tested this on one board only.
