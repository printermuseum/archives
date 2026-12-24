# Software sources the Printer Museum does not have yet

Checked on 2026-12-24 against the public list at <https://github.com/printermuseum> (288 repositories that day).
This is a research list. Nothing here was cloned, forked or kept.

## Start here

1. **Old Repetier-Host source.** The maker's GitHub repository is gone. Software Heritage still has it.
2. **RepRap's SourceForge SVN.** The start of the whole project. SourceForge says it is frozen.
3. **Skeinforge zips.** The author's site is down. About 45 numbered releases survive on the Wayback Machine.
4. **LulzBot's GitLab.** 70 public projects, about half of them archived. The museum's LulzBot mirror covers `devel.lulzbot.com` and
   `download.lulzbot.com`, not GitLab.
5. **RepRapPro Fisher on GitLab.** One small repository, not touched since 2016.

## How to read the tables

- **Clone URL**: it answered a read-only check (`git ls-remote`, or an SVN property request) on 2026-12-24.
- **Licence**: what GitHub or GitLab detects in the repository. "None stated" means the site found no licence file.
  Files inside may still carry one, so read them before copying. No program source was opened for this list, only Fedora's build recipes.
- **Last activity**: on GitHub, the last push. On GitLab, the site's own activity date; where the last commit is older, both are given.
- **Maintained**: "Yes" means activity in the last 12 months. "No sign of it" means none. That is a rule of thumb,
  not something the project said. "Archived" is the project's own setting.

## A. Projects whose home is not GitHub

### LulzBot (GitLab)

Group page: <https://gitlab.com/lulzbot3d>. The old address `code.alephobjects.com` now redirects there.
LulzBot also works on GitHub now: the museum already has CuraLE, CuraEngineLE and UraniumLE from there. The GitLab repositories
hold the older Cura LulzBot Edition (4.13 and before), the printer firmware and the design files.

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| marlin | Firmware for LulzBot printers | `https://gitlab.com/lulzbot3d/marlin.git` | GPL-3.0 or later | 2024-03-01 (last commit 2023-10-04) | No sign of it | Factory firmware source for the LulzBot line |
| cura-lulzbot | Cura LulzBot Edition | `https://gitlab.com/lulzbot3d/cura-le/cura-lulzbot.git` | Has a licence file GitLab cannot name | 2026-12-08 (last commit 2025-07-15, version 4.13.17) | Yes, by site activity; no commit in 12 months | LulzBot's support page still names it as the development repository |
| cura-engine-le | Slicing engine for it | `https://gitlab.com/lulzbot3d/cura-le/cura-engine-le.git` | AGPL-3.0 | 2024-08-02 | No sign of it | Needed to build it |
| uranium | Framework for it | `https://gitlab.com/lulzbot3d/cura-le/uranium.git` | Has a licence file GitLab cannot name | 2025-03-11 (last commit 2024-06-25) | No sign of it | Needed to build it |
| cura-binary-data | Firmware and other files packed with it | `https://gitlab.com/lulzbot3d/cura-le/cura-binary-data.git` | AGPL-3.0 | 2026-07-16 | Yes | Holds printer firmware files |
| curabuild-lulzbot | Build scripts | `https://gitlab.com/lulzbot3d/cura-le/curabuild-lulzbot.git` | Has a licence file GitLab cannot name | 2025-07-15 | No sign of it | Shows how releases were made |
| cura-le-build-environment | Local build set-up | `https://gitlab.com/lulzbot3d/cura-le/cura-le-build-environment.git` | AGPL-3.0 | 2023-11-15 | No sign of it | Same |
| libarcus, libsavitar, libcharon | Libraries for it | `https://gitlab.com/lulzbot3d/cura-le/libarcus.git`, `https://gitlab.com/lulzbot3d/cura-le/libsavitar.git`, `https://gitlab.com/lulzbot3d/cura-le/libcharon.git` | Have licence files GitLab cannot name | 2024-01-22, 2022-11-28, 2023-06-02 | No sign of it | Same |
| cura (old) | Cura LulzBot Edition 21.08 and before | `https://gitlab.com/lulzbot3d/cura.git` | AGPL-3.0 | 2020-12-14 (last commit 2017-07-28) | No, archived | The version from the Mini and TAZ 5 and 6 years |
| curaengine (old) | Slicing engine for the old version | `https://gitlab.com/lulzbot3d/cura-le/curaengine.git` | Not checked | 2019-11-25 (last commit 2015-08-06) | No, archived | Goes with it |
| klipper | Klipper for LulzBot | `https://gitlab.com/lulzbot3d/klipper-le/klipper.git` | GPL-3.0 or later | 2023-12-27 | No sign of it | LulzBot's work on Klipper |
| KlipperScreen, mainsail, moonraker | Screen, web page and server for it | `https://gitlab.com/lulzbot3d/klipper-le/KlipperScreen.git`, `https://gitlab.com/lulzbot3d/klipper-le/mainsail.git`, `https://gitlab.com/lulzbot3d/klipper-le/moonraker.git` | AGPL-3.0, GPL-3.0 or later, GPL-3.0 or later | 2023-12-29, 2023-10-27, 2023-10-27 | No sign of it | Goes with it |
| quiver, redgum | Printer design files | `https://gitlab.com/lulzbot3d/printers/quiver.git`, `https://gitlab.com/lulzbot3d/printers/redgum.git` | GPL-3.0 or later | 2025-01-27 | No sign of it | Listed by part number (KT-PR0050/0056 and KT-PR0051), not by sales name |
| taz-sidekick | Sidekick design files | `https://gitlab.com/lulzbot3d/printers/taz-sidekick.git` | GPL-3.0 or later | 2025-05-20 | No sign of it | The archive has Sidekick pages |
| gladiola, foxglove | Older printer design files | `https://gitlab.com/lulzbot3d/printers/gladiola.git`, `https://gitlab.com/lulzbot3d/printers/foxglove.git` | gladiola not checked; foxglove has a licence file GitLab cannot name | 2019-11-22, 2019-11-25 | No, archived | May overlap with the museum's LulzBot mirror. Compare first |

The group also has public repositories named `lulzbot-mini-3`, `taz-8`, `hibiscus` and `olive` under `printers/`, 21 under `tool-heads/`, five under
`accessories/`, plus `mini-docs`, `taz-docs` and `kangaroopaw`. Copy the whole group rather than picking.

### RepRap, Skeinforge and Repetier

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| RepRap project SVN | Host software, firmware, electronics, Darwin, Mendel and Huxley parts, and members' own folders | `https://svn.code.sf.net/p/reprap/code/` (SVN, revision 4144) | GPL-2.0, as listed by SourceForge | 2011-07-06 | No. SourceForge says "This repository is now frozen" and sends people to GitHub | The museum has the later `reprap` GitHub repositories. The SVN also has `old_files` and 16 people's folders. Whether those reached GitHub was not checked |
| Skeinforge | Early slicer for RepRap printers, by Enrique Perez | No repository found. Zips: [archived download page](https://web.archive.org/web/20150105043445/http://fabmetheus.crsndoo.com/) | AGPL-3.0, as recorded by [Fedora's package](https://src.fedoraproject.org/rpms/skeinforge/raw/f30/f/skeinforge.spec) | Release 50, 2012-03-15 | No. The site returns an error | The museum's copy comes from `bmander/skeinforge`, which is not the author's. The Wayback Machine lists zips from 2 to 50, with a few numbers missing |
| Skeinforge, Fedora packaging | Build recipe | `https://src.fedoraproject.org/rpms/skeinforge.git` | Package is AGPL-3.0 | 2019-07-28 | No. Marked "Dead upstream" | Names the exact source zip. Debian also keeps [two versions](http://snapshot.debian.org/package/skeinforge/) |
| SFACT, Debian packaging | Packaged version of SFACT | `https://salsa.debian.org/3dprinting-team/sfact.git` | AGPL-3.0 | 2018-05-18 (last commit 2014-03-08) | No sign of it | Low priority. The museum has SFACT itself |
| Repetier-Host, open source years | Print host for Windows and Linux | No Git server found. [Software Heritage copy](https://archive.softwareheritage.org/browse/origin/directory/?origin_url=https://github.com/repetier/Repetier-Host) of `github.com/repetier/Repetier-Host`, which now returns 404 | Apache-2.0 for 0.90D, as recorded by [Fedora's package](https://src.fedoraproject.org/rpms/RepetierHost/raw/f28/f/RepetierHost.spec) | Last commit in the copy 2015-07-13; copied 2016-09-10 | No | At real risk. No source was found for the later versions, which the maker gives away as installers |
| ReplicatorG on Google Code | MakerBot's host software before it moved | [Google Code archive](https://code.google.com/archive/p/replicatorg), one 147 MB source zip | GPL-2.0 | Moved to GitHub; zip dated 2016-03-23 | No | The museum has the GitHub version. This is the SVN history from before |

### Printer makers and add-ons

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| RepRapPro Fisher | Design files for the Fisher delta | `https://gitlab.com/reprappro/Fisher.git` | GPL-2.0 or later | 2016-02-16 (last commit 2015-10-12) | No sign of it | The museum has RepRapPro's GitHub projects, not this one |
| Pantheon Design, Klipper | Klipper for Pantheon printers | `https://gitlab.com/pantheondesign-public/klipper.git` | GPL-3.0 or later | 2026-11-09 | Yes | Maker's own source |
| Pantheon Design, screen | KlipperScreen for the same | `https://gitlab.com/pantheondesign-public/klipperscreen.git` | AGPL-3.0 | 2026-05-15 | Yes | Same |
| Pantheon Design, server | Moonraker for the same | `https://gitlab.com/pantheondesign-public/moonraker.git` | GPL-3.0 or later | 2026-03-13 | Yes | Same |
| Pantheon Design, web page | Mainsail for the same | `https://gitlab.com/pantheondesign-public/mainsail.git` | GPL-3.0 or later | 2024-07-08 | No sign of it | Same |
| Pantheon Design, slicer | PantheonSlicer | `https://gitlab.com/pantheondesign-public/pantheonslicer.git` | AGPL-3.0 | 2024-05-09 | No sign of it | Same |
| Pantheon Design, profiles | Slicer settings | `https://gitlab.com/pantheondesign-public/slicer-profiles.git` | None stated | 2024-11-11 (last commit 2024-05-31) | No sign of it | Same |
| Mosaic Palette 2 plugin | Links OctoPrint to a Palette 2 | `https://gitlab.com/mosaic-mfg/palette-2-plugin.git` | CC BY-NC-SA 4.0 | 2026-05-07 | Yes | Maker's own. No commercial use |
| Mosaic Canvas plugin | Links OctoPrint to Canvas | `https://gitlab.com/mosaic-mfg/canvas-plugin.git` | CC BY-NC-SA 4.0 | 2023-09-08 | No sign of it | Same |
| Prusa SL1 board | Files under Prusa's SL1 hardware folder | `https://gitlab.com/prusa3d/sl1/hw/prusa64-sl1.git` | CC BY-SA 4.0 | 2022-02-22 | No sign of it | Prusa's only GitLab project we found. No description |
| Dremel Digilab 3D Slicer 1.2.3 | Slicer source for the Dremel 3D20, 3D40 and 3D45 | `https://gitlab.com/number-g/dremel-digilab-3d-slicer-1.2.3.git` | AGPL-3.0 | 2020-07-23 | No sign of it | Uploaded by a user, not Dremel. Where they got it was not checked |

### Community projects

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| Hangprinter | A printer that hangs from the ceiling | `https://gitlab.com/tobben/hangprinter.git` | GPL-2.0 or later | 2026-10-08 | Yes | A well-known RepRap design. `github.com/tobbelobb/hangprinter` was on the same commit when checked |
| Rosalind | CoreXY printer drawn in OpenSCAD | `https://gitlab.com/d-e/rosalind.git` | GPL-3.0 | 2026-09-20 | Yes | Found only on GitLab |
| RapCAD | Code-based CAD for RepRap printers | `https://gitlab.com/giles.bathgate/rapcad.git` | GPL-3.0 or later | 2023-03-12 | No sign of it | Also at `https://github.com/GilesBathgate/RapCAD.git`, which is on a different commit. Compare before choosing |
| FlashForgeUI | Watches and controls FlashForge printers | `https://gitlab.com/parallel-7/FlashForgeUI-Electron.git` | None stated | 2026-12-24 | Yes | Works outside FlashForge's own software |
| Klippventurer | Klipper on FlashForge printers | `https://gitlab.com/synthread/proj/Klippventurer.git` | AGPL-3.0 | 2026-07-22 | Yes | Off GitHub |
| Orbit | Touch screen for the Centauri Carbon with COSMOS firmware | `https://gitlab.com/sidekar/orbit.git` | GPL-3.0 or later | 2026-12-21 | Yes | New in December 2026 |
| KlipperWrt | Klipper on the Creality WiFi box | `https://gitlab.com/shivajiva101/KlipperWrt.git` | None stated | 2026-07-05 | Yes | Reuses a cheap closed box |
| Kobra 3 custom firmware | Changed firmware for the Anycubic Kobra 3 | `https://gitlab.com/Miku4040/anycubic-kobra-3-cfw.git` | MPL-2.0 | 2024-09-08 | No sign of it | An early try. Rinkhals is the active one |
| GT2560 board set-up | Marlin settings for the Geeetech GT2560 board | `https://gitlab.com/Marlin-Firmware/board_gt2560.git` | Not checked | Last commit 2023-07-15 | No sign of it | Not from the Marlin team, despite the group name, as far as we could see |

### Old Slic3r downloads

`https://dl.slic3r.org/` now redirects to a Dropbox folder of about 490 MB. Slic3r itself is on GitHub and the museum has it, but this
folder could vanish. What is in it was not checked.

### Makers named in the brief

| Maker | Result |
|---|---|
| Repetier | Firmware is on GitHub, archived, and the museum has it. Old host source: see above. |
| Old Ultimaker | Source is on GitHub. Old Cura installers were on `software.ultimaker.com/old/`, now 404. The [archived list](https://web.archive.org/web/20160701154741/http://software.ultimaker.com:80/old/) has versions from 12.10 on. |
| Up / Tiertime | No source found. Nothing public under `tiertime` on GitHub. Only the outside project UP3D (section B). |
| FlashForge | GitHub only: Orca-Flashforge (museum has it) and the 5M Klipper (section B). FlashPrint is closed. |
| Zortrax | No source found. Nothing public under `Zortrax` on GitHub. The support site timed out for us. |
| Raise3D | Firmware source for three printer lines is on GitHub, with no licence stated (section B). ideaMaker is closed. |
| Anycubic, Elegoo, Qidi, Sovol | Source is on GitHub (section B). Sovol and Qidi also link to Google Drive folders for firmware images and slicer files. Those folders were not opened. |

## B. GitHub projects missing from the museum


### Do these first: old, small, or the only copy

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| UP3D | Tools for UP printers | `https://github.com/MaikStohn/UP3D.git` | GPL-2.0 | 2016-10-09 | No sign of it | Open tools for a closed Tiertime machine. Tiertime has no repositories under its own name on GitHub |
| B9Creator | Maker's own print software for the B9Creator resin printer | `https://github.com/B9Creations/B9Creator.git` | a licence file GitHub cannot name; read it first | 2018-05-01 | No sign of it | Early desktop resin printer. The maker's own source |
| ember-firmware | Firmware for the Autodesk Ember resin printer | `https://github.com/spark3dp/ember-firmware.git` | none stated | 2017-04-03 | No sign of it | Autodesk's open resin printer. Untouched since 2017 |
| OpenFL | Programming interface for the Form 1 and Form 1+ | `https://github.com/Formlabs/OpenFL.git` | Apache-2.0 | 2022-08-18 | No sign of it | Formlabs' own open route into its first printers |
| peachyprinter | Software for the Peachy Printer | `https://github.com/PeachyPrinter/peachyprinter.git` | a licence file GitHub cannot name; read it first | 2016-03-30 | No sign of it | Source for a small resin printer project. Untouched since 2016 |
| monkeyprint | Prepares models and runs DLP resin printers | `https://github.com/robotsinthesun/monkeyprint.git` | GPL-2.0 | 2019-08-09 | No sign of it | Early open resin software |
| UVDLPSlicerController | Slicer and controller for UV DLP printers | `https://github.com/Jaszuk/UVDLPSlicerController.git` | none stated | 2013-02-23 | No sign of it | A 2013 copy. The author's repository was not found under the name we tried |
| iMe | Replacement firmware for the M3D Micro | `https://github.com/donovan6000/iMe.git` | GPL-3.0 | 2021-06-17 | No sign of it | Frees a closed printer from its maker's software |
| M33-Fio | OctoPrint plugin for the M3D Micro | `https://github.com/donovan6000/M33-Fio.git` | GPL-3.0 | 2020-06-20 | No sign of it | Goes with iMe |
| 5DPrint | Host software for the MakiBox A6 | `https://github.com/Makible/5DPrint.git` | BSD-2-Clause | 2014-12-05 | No sign of it | Host software made for one printer. Untouched since 2014 |
| doodle3d-firmware | Firmware API of the Doodle3D WiFi box | `https://github.com/Doodle3D/doodle3d-firmware.git` | GPL-2.0 | 2017-07-13 | No sign of it | Source for a print-over-WiFi box |
| print3d | The part of the Doodle3D box that talks to printers | `https://github.com/Doodle3D/print3d.git` | GPL-2.0 | 2018-07-16 | No sign of it | Goes with the firmware above |
| AstroBox | Wireless print host | `https://github.com/AstroPrint/AstroBox.git` | AGPL-3.0 | 2022-01-12 | No sign of it | Another wireless host, quiet since 2022 |
| repsnapper | RepRap host and slicer | `https://github.com/timschmidt/repsnapper.git` | none stated | 2022-02-20 | No sign of it | Early RepRap control program |
| Repetier-Host | Old copy of Repetier-Host, version 0.26 | `https://github.com/InlineTwin/Repetier-Host.git` | none stated | 2011-10-02 | No sign of it | The maker's own source repository is gone. See the Repetier-Host note above |
| Sailfish-G3Firmware | Sailfish firmware for older MakerBots | `https://github.com/jetty840/Sailfish-G3Firmware.git` | none stated | 2015-10-19 | No sign of it | The museum has the MightyBoard version, not this one |
| PrusaControl | Simple slicer front end from Prusa | `https://github.com/prusa3d/PrusaControl.git` | GPL-3.0 | 2019-07-30 | No sign of it | Retired Prusa program |
| Ender-3 | Creality's first Ender-3 source release | `https://github.com/Creality3DPrinting/Ender-3.git` | GPL-3.0 | 2022-02-19 | No sign of it | From the `Creality3DPrinting` account, not `CrealityOfficial` |
| CR-10 | Source files for the CR-10 | `https://github.com/Creality3DPrinting/CR-10.git` | GPL-3.0 | 2019-01-06 | No sign of it | Same account. The archive has a CR-10 page |
| CR-10S | Source files for the CR-10S | `https://github.com/Creality3DPrinting/CR-10S.git` | none stated | 2019-01-03 | No sign of it | Same. The archive has a CR-10S page |
| CR10-Melzi-1.1.2 | CR-10 mainboard files | `https://github.com/Creality3DPrinting/CR10-Melzi-1.1.2.git` | GPL-3.0 | 2019-01-06 | No sign of it | Same |
| Ender-5-Pro | Source files for the Ender-5 Pro | `https://github.com/Creality3DPrinting/Ender-5-Pro.git` | none stated | 2020-03-06 | No sign of it | Same. The archive has an Ender-5 Pro page |
| CR-6-SE---MAX | Source files for the CR-6 SE and Max | `https://github.com/Creality3DPrinting/CR-6-SE---MAX.git` | GPL-3.0 | 2020-12-15 | No sign of it | Same |
| Marlin | Printrbot's own Marlin | `https://github.com/Printrbot/Marlin.git` | none stated | 2017-03-01 | No sign of it | Factory firmware source. The maker has closed |
| PrintrboardG2 | Printrboard G2 controller | `https://github.com/Printrbot/PrintrboardG2.git` | none stated | 2020-06-03 | No sign of it | Printrbot's last board |
| printrboardmodernmarlin | Newer Marlin for Printrboards | `https://github.com/Printrbot/printrboardmodernmarlin.git` | none stated | 2020-01-23 | No sign of it | Keeps old Printrbots usable |
| Printr-Configs | Settings for the Printrbot models | `https://github.com/Printrbot/Printr-Configs.git` | none stated | 2015-03-07 | No sign of it | Factory settings |
| firmware-updater | Printrbot firmware flashing tool | `https://github.com/Printrbot/firmware-updater.git` | MIT | 2017-02-06 | No sign of it | Needed to use the old firmware files |

### Makers' firmware

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| Marlin-Raise3D-N-Series | Changed Marlin for the N series | `https://github.com/Raise3D/Marlin-Raise3D-N-Series.git` | none stated | 2020-08-17 | No sign of it | Raise3D's published firmware source |
| Reprap-Raise3D-E2-Series | Changed RepRapFirmware for the E2 series | `https://github.com/Raise3D/Reprap-Raise3D-E2-Series.git` | none stated | 2021-03-12 | No sign of it | Same |
| Klipper-Raise3D-Pro3-Series | Changed Klipper for the Pro3 series | `https://github.com/Raise3D/Klipper-Raise3D-Pro3-Series.git` | none stated | 2023-04-10 | No sign of it | Same |
| AD5M_Series_Klipper | Klipper for the Adventurer 5M series | `https://github.com/FlashForge/AD5M_Series_Klipper.git` | GPL-3.0 | 2024-05-09 | No sign of it | FlashForge's only firmware source found on GitHub |
| klipper | Sovol's Klipper | `https://github.com/Sovol3d/klipper.git` | GPL-3.0 | 2024-10-29 | No sign of it | Maker's source |
| SOVOL-ZERO | Files for the Sovol Zero | `https://github.com/Sovol3d/SOVOL-ZERO.git` | none stated | 2026-06-02 | Yes | Maker's source |
| SV06-Fully-Open-Source | Files for the SV06 | `https://github.com/Sovol3d/SV06-Fully-Open-Source.git` | none stated | 2023-03-18 | No sign of it | Maker's source |
| SV06-PLUS | Files for the SV06 Plus | `https://github.com/Sovol3d/SV06-PLUS.git` | none stated | 2023-12-15 | No sign of it | Maker's source |
| SV04-IDEX-3D-Printer-Mainboard-Source-code | Mainboard firmware for the SV04 | `https://github.com/Sovol3d/SV04-IDEX-3D-Printer-Mainboard-Source-code.git` | GPL-3.0 | 2023-04-13 | No sign of it | Maker's source |
| SOVOL_KLIPAD50_SYSTEM | System for the Klipad 50 screen | `https://github.com/Sovol3d/SOVOL_KLIPAD50_SYSTEM.git` | GPL-3.0 | 2024-03-14 | No sign of it | Maker's source |
| QIDI_Q1_Pro | Files for the Q1 Pro | `https://github.com/QIDITECH/QIDI_Q1_Pro.git` | AGPL-3.0 | 2026-12-03 | Yes | Maker's source and releases |
| QIDI_PLUS4 | Files for the Plus4 | `https://github.com/QIDITECH/QIDI_PLUS4.git` | AGPL-3.0 | 2026-12-03 | Yes | Same |
| QIDI_MAX3 | Files for the X-Max 3 | `https://github.com/QIDITECH/QIDI_MAX3.git` | GPL-3.0 | 2024-09-29 | No sign of it | Same |
| QIDI_Q2 | Files for the Q2 | `https://github.com/QIDITECH/QIDI_Q2.git` | GPL-3.0 | 2026-01-19 | Yes | Same |
| CentauriCarbon | Files for the Centauri Carbon | `https://github.com/elegooofficial/CentauriCarbon.git` | GPL-3.0 | 2025-10-21 | No sign of it | Maker's source |
| CentauriCarbon2 | Files for the Centauri Carbon 2 | `https://github.com/elegooofficial/CentauriCarbon2.git` | GPL-3.0 | 2026-03-12 | Yes | Maker's source |
| neptune3pro | Firmware for the Neptune 3 Pro | `https://github.com/elegooofficial/neptune3pro.git` | GPL-3.0 | 2022-12-26 | No sign of it | Maker's source |
| neptune3max | Firmware for the Neptune 3 Max | `https://github.com/elegooofficial/neptune3max.git` | GPL-3.0 | 2026-07-08 | Yes | Maker's source |
| Neptune-2 | Files for the Neptune 2 | `https://github.com/elegooofficial/Neptune-2.git` | none stated | 2021-02-21 | No sign of it | Maker's source |
| Mars3 | Files for the Mars 3 resin printer | `https://github.com/elegooofficial/Mars3.git` | GPL-3.0 | 2021-11-26 | No sign of it | Rare: source for a resin printer |
| Klipper-go | Klipper's host program rewritten in Go | `https://github.com/ANYCUBIC-3D/Klipper-go.git` | GPL-3.0 | 2025-10-30 | No sign of it | Runs Anycubic's newer printers. Not a plain Klipper copy |
| Kobra3 | Files for the Kobra 3 | `https://github.com/ANYCUBIC-3D/Kobra3.git` | GPL-3.0 | 2024-10-14 | No sign of it | Maker's source |
| Kobra2 | Files for the Kobra 2 | `https://github.com/ANYCUBIC-3D/Kobra2.git` | a licence file GitHub cannot name; read it first | 2024-07-12 | No sign of it | Maker's source |
| Kobra2_Neo | Files for the Kobra 2 Neo | `https://github.com/ANYCUBIC-3D/Kobra2_Neo.git` | GPL-3.0 | 2024-10-29 | No sign of it | Maker's source |
| Kobra_Max | Files for the Kobra Max | `https://github.com/ANYCUBIC-3D/Kobra_Max.git` | GPL-3.0 | 2022-10-21 | No sign of it | Maker's source |
| Vyper | Firmware for the Vyper | `https://github.com/ANYCUBIC-3D/Vyper.git` | GPL-3.0 | 2021-09-23 | No sign of it | Maker's source |
| I3-MEGA | Files for the i3 Mega | `https://github.com/ANYCUBIC-3D/I3-MEGA.git` | none stated | 2022-04-11 | No sign of it | Maker's source for a very common printer |
| ANYCUBIC_Kossel_Source_Code | Firmware for the Anycubic Kossel | `https://github.com/ANYCUBIC-3D/ANYCUBIC_Kossel_Source_Code.git` | MIT | 2024-03-01 | No sign of it | Maker's source |
| u1-klipper | Klipper for the Snapmaker U1 | `https://github.com/Snapmaker/u1-klipper.git` | GPL-3.0 | 2026-12-16 | Yes | Maker's source |
| u1-moonraker | Moonraker for the Snapmaker U1 | `https://github.com/Snapmaker/u1-moonraker.git` | GPL-3.0 | 2026-12-16 | Yes | Goes with it |
| SnapmakerController-IDEX | Controller firmware for Snapmaker IDEX printers | `https://github.com/Snapmaker/SnapmakerController-IDEX.git` | GPL-3.0 | 2024-08-14 | No sign of it | Maker's source |
| Artisan-Controller | Controller firmware for the Artisan | `https://github.com/Snapmaker/Artisan-Controller.git` | GPL-3.0 | 2026-10-03 | Yes | Maker's source |
| Snapmaker2-Modules | Firmware for the Snapmaker 2.0 modules | `https://github.com/Snapmaker/Snapmaker2-Modules.git` | GPL-3.0 | 2024-01-30 | No sign of it | The museum has the controller only |
| Ender-3_V3_KE_Klipper | Klipper for the Ender-3 V3 KE | `https://github.com/CrealityOfficial/Ender-3_V3_KE_Klipper.git` | GPL-3.0 | 2024-01-11 | No sign of it | The museum has the "Annex" half only |
| CR-10SE_Klipper | Klipper for the CR-10 SE | `https://github.com/CrealityOfficial/CR-10SE_Klipper.git` | GPL-3.0 | 2024-05-06 | No sign of it | Maker's source |
| sidewinder-x1-firmware | Firmware for the Sidewinder X1 | `https://github.com/artillery3d/sidewinder-x1-firmware.git` | GPL-3.0 | 2019-11-29 | No sign of it | Maker's source |
| sidewinder-x2-firmware | Firmware for the Sidewinder X2 | `https://github.com/artillery3d/sidewinder-x2-firmware.git` | GPL-3.0 | 2021-11-30 | No sign of it | Maker's source |
| genius-firmware | Firmware for the Genius | `https://github.com/artillery3d/genius-firmware.git` | GPL-3.0 | 2020-03-09 | No sign of it | Maker's source |
| hornet-firmware | Firmware for the Hornet | `https://github.com/artillery3d/hornet-firmware.git` | GPL-3.0 | 2021-11-30 | No sign of it | Maker's source |
| Flsun-V400 | Files for the FLSUN V400 | `https://github.com/Flsun3d/Flsun-V400.git` | none stated | 2026-09-02 | Yes | Maker's source |
| klipper_fs | FLSUN's Klipper | `https://github.com/Flsun3d/klipper_fs.git` | GPL-3.0 | 2022-10-19 | No sign of it | Maker's source |
| Marlin2.0-lgt | Marlin for Longer LK and Alfawise printers | `https://github.com/LONGER3D/Marlin2.0-lgt.git` | GPL-3.0 | 2022-11-23 | No sign of it | Maker's source |
| LKxPro-Marlin1.1.9 | Firmware for the LK1, LK4 and LK5 Pro | `https://github.com/LONGER3D/LKxPro-Marlin1.1.9.git` | GPL-3.0 | 2022-02-04 | No sign of it | Maker's source |
| F4xx-SIM480x320 | Marlin for Tronxy STM32F4 boards | `https://github.com/tronxy3d/F4xx-SIM480x320.git` | GPL-3.0 | 2024-02-26 | No sign of it | Maker's source |
| eufyMake-Marlin | Firmware for the AnkerMake M5 | `https://github.com/eufyMake/eufyMake-Marlin.git` | GPL-3.0 | 2023-10-27 | No sign of it | Maker's source |
| eufyMake-Marlin-M5C | Firmware for the AnkerMake M5C | `https://github.com/eufyMake/eufyMake-Marlin-M5C.git` | GPL-3.0 | 2024-08-30 | No sign of it | Maker's source |
| klipper | Phrozen's Klipper | `https://github.com/Phrozen3D/klipper.git` | GPL-3.0 | 2026-12-22 | Yes | Maker's source |
| BCN3DSigmax-Firmware | Marlin for the BCN3D Sigmax | `https://github.com/BCN3D/BCN3DSigmax-Firmware.git` | GPL-3.0 | 2020-07-21 | No sign of it | The museum has the Sigma only |
| BCN3DPlus-Firmware | Firmware for the BCN3D+ | `https://github.com/BCN3D/BCN3DPlus-Firmware.git` | MIT | 2017-01-22 | No sign of it | Maker's source for an early printer |
| m3firmware | Firmware for the MakerGear M3 | `https://github.com/MakerGear/m3firmware.git` | GPL-3.0 | 2019-09-23 | No sign of it | The museum has the M2 design files only |
| Firmware | One Repetier firmware for SeeMeCNC RAMBo printers | `https://github.com/seemecnc/Firmware.git` | none stated | 2026-05-20 | Yes | Maker's source for well-known delta printers |
| Repetier-091-ROSTOCKMAX | Older firmware for the Rostock MAX | `https://github.com/seemecnc/Repetier-091-ROSTOCKMAX.git` | none stated | 2020-09-03 | No sign of it | Factory-era version |
| Marlin-By-Dagoma | Dagoma's Marlin | `https://github.com/dagoma3d/Marlin-By-Dagoma.git` | GPL-3.0 | 2022-07-20 | No sign of it | Maker's source |
| morepork-ui | Screen software for a later MakerBot | `https://github.com/makerbot/morepork-ui.git` | GPL-3.0 | 2025-05-28 | No sign of it | MakerBot's own released source |
| linux-Birdwing | Linux kernel for MakerBot's Birdwing project | `https://github.com/makerbot/linux-Birdwing.git` | a licence file GitHub cannot name; read it first | 2025-02-25 | No sign of it | Released source for later MakerBots |
| Birdwing-Qt | Qt changes for the Birdwing machines | `https://github.com/makerbot/Birdwing-Qt.git` | GFDL-1.3 | 2025-02-19 | No sign of it | Same |
| Prusa-Firmware-SL1 | Firmware for the Original Prusa SL1 | `https://github.com/prusa3d/Prusa-Firmware-SL1.git` | GPL-3.0 | 2025-03-11 | No sign of it | Prusa's resin printer |
| MM-control-01 | Control firmware for the MMU2 | `https://github.com/prusa3d/MM-control-01.git` | GPL-3.0 | 2022-12-28 | No sign of it | The museum has the newer MMU firmware only |
| Prusa-Firmware-ESP32-Cam | Camera firmware for Prusa Connect | `https://github.com/prusa3d/Prusa-Firmware-ESP32-Cam.git` | GPL-3.0 | 2026-12-16 | Yes | Prusa's own |
| RepRapFirmware-SD | Settings for E3D's Motion System and ToolChanger | `https://github.com/e3donline/RepRapFirmware-SD.git` | GPL-3.0 | 2021-10-07 | No sign of it | Factory settings |

### RepRapFirmware parts

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| PanelDueFirmware | Firmware for the PanelDue screen | `https://github.com/Duet3D/PanelDueFirmware.git` | a licence file GitHub cannot name; read it first | 2026-07-07 | Yes | Used with Duet boards |
| RRFLibraries | Shared libraries | `https://github.com/Duet3D/RRFLibraries.git` | GPL-3.0 | 2026-12-14 | Yes | RepRapFirmware's own libraries |
| CoreN2G | Hardware layer for Duet processors | `https://github.com/Duet3D/CoreN2G.git` | a licence file GitHub cannot name; read it first | 2026-12-17 | Yes | Same |
| FreeRTOS | FreeRTOS set up for RepRapFirmware | `https://github.com/Duet3D/FreeRTOS.git` | none stated | 2026-12-08 | Yes | The repository says it is for building RepRapFirmware |
| CANlib | CAN messages for Duet 3 | `https://github.com/Duet3D/CANlib.git` | a licence file GitHub cannot name; read it first | 2026-12-15 | Yes | Same family |

### Replacement firmware and printer tools

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| Rinkhals | Replacement firmware for Anycubic Kobra printers | `https://github.com/rinkhals-community/Rinkhals.git` | MIT | 2026-12-24 | Yes | Active. The museum's copy is of jbatonnet/Rinkhals; which one is upstream should be checked |
| Rinkhals.Apps | Apps for Rinkhals | `https://github.com/rinkhals-community/Rinkhals.Apps.git` | a licence file GitHub cannot name; read it first | 2026-12-24 | Yes | Goes with it |
| cosmos | Full open firmware for the Centauri Carbon | `https://github.com/OpenCentauri/cosmos.git` | GPL-3.0 | 2026-12-24 | Yes | A mainline Linux build |
| OpenCentauri | Research on the Centauri Carbon | `https://github.com/OpenCentauri/OpenCentauri.git` | MIT | 2026-12-16 | Yes | Hardware and firmware notes |
| cc-fw-tools | Firmware tools for the Centauri Carbon | `https://github.com/OpenCentauri/cc-fw-tools.git` | GPL-3.0 | 2026-11-28 | Yes | Goes with them |
| SnapmakerU1-Extended-Firmware | Changed firmware for the Snapmaker U1 | `https://github.com/paxx12-snapmaker-u1/SnapmakerU1-Extended-Firmware.git` | GPL-3.0 | 2026-12-21 | Yes | The best-known firmware mod for that printer by stars |
| creality | "Simple AF" for Creality printers | `https://github.com/pellcorp/creality.git` | none stated | 2026-12-22 | Yes | Replacement Klipper setup |
| guppyscreen | Touch screen for Klipper printers | `https://github.com/ballaswag/guppyscreen.git` | GPL-3.0 | 2024-07-15 | No sign of it | Quiet since 2024 |
| FLSUN-S1-Open-Source-Edition | Open setup for the FLSUN S1 | `https://github.com/Guilouz/FLSUN-S1-Open-Source-Edition.git` | none stated | 2025-12-20 | No sign of it | One author |
| Creality-K1-Extracted-Firmwares | Unpacked Creality K1 firmware, by version | `https://github.com/Guilouz/Creality-K1-Extracted-Firmwares.git` | none stated | 2024-12-24 | No, archived | Useful record, but it holds Creality's files: link only until the rights are clear |
| ankermake-m5-protocol | Protocol notes and tools for the AnkerMake M5 | `https://github.com/Ankermgmt/ankermake-m5-protocol.git` | GPL-3.0 | 2024-07-11 | No sign of it | Lets the printer work without the maker's app |
| OrcaSlicer-bambulab | By its name, OrcaSlicer for Bambu Lab printers. It has no description | `https://github.com/FULU-Foundation/OrcaSlicer-bambulab.git` | AGPL-3.0 | 2026-08-01 | Yes | Widely starred. Check its history before copying |
| FlashForge_Marlin | Marlin for the FlashForge Dreamer, Inventor and Dremel 3D20 | `https://github.com/moonglow/FlashForge_Marlin.git` | none stated | 2023-09-11 | No sign of it | Open firmware for closed machines |
| Marlin-2-0-x-Anycubic-i3-MEGA-S | Marlin 2 for the Anycubic i3 Mega family | `https://github.com/knutwurst/Marlin-2-0-x-Anycubic-i3-MEGA-S.git` | GPL-3.0 | 2026-12-18 | Yes | Also covers the 4MAX and Chiron, unlike the museum's Marlin-Ai3M by its description |
| Duplicator-i3-Plus-firmware-collection | Original Wanhao i3 Plus firmware files | `https://github.com/andrivet/Duplicator-i3-Plus-firmware-collection.git` | LGPL-3.0 | 2026-04-07 | Yes | Factory files that are hard to find |

### Slicers and resin tools

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| AnycubicSlicerNext | Anycubic's current slicer | `https://github.com/ANYCUBIC-3D/AnycubicSlicerNext.git` | AGPL-3.0 | 2026-02-03 | Yes | The museum has the older AnycubicSlicer |
| AnycubicSlicer_Prusa | Anycubic's PrusaSlicer version | `https://github.com/ANYCUBIC-3D/AnycubicSlicer_Prusa.git` | AGPL-3.0 | 2023-09-21 | No sign of it | An in-between version |
| Qidi-Print | Qidi's Cura version | `https://github.com/QIDITECH/Qidi-Print.git` | LGPL-3.0 | 2023-07-11 | No sign of it | The museum has the two later Qidi slicers |
| FlsunSlicer | FLSUN's slicer | `https://github.com/Flsun3d/FlsunSlicer.git` | AGPL-3.0 | 2025-11-13 | No sign of it | Maker's source |
| PhrozenOrca | Phrozen's OrcaSlicer | `https://github.com/Phrozen3D/PhrozenOrca.git` | AGPL-3.0 | 2026-11-18 | Yes | Maker's source |
| eufyMake-PrusaSlicer-Release | AnkerMake's slicer | `https://github.com/eufyMake/eufyMake-PrusaSlicer-Release.git` | AGPL-3.0 | 2025-03-24 | No sign of it | Maker's source |
| Stratos | BCN3D's Cura version | `https://github.com/BCN3D/Stratos.git` | LGPL-3.0 | 2026-11-06 | Yes | Maker's source |
| CuraByDagoma | Dagoma's Cura version | `https://github.com/dagoma3d/CuraByDagoma.git` | none stated | 2024-04-10 | No sign of it | Based on Legacy Cura |
| Cura | A well-known personal Cura version | `https://github.com/smartavionics/Cura.git` | LGPL-3.0 | 2025-06-22 | No sign of it | Long-running fork |
| gsSlicer | Slicer library in C# | `https://github.com/gradientspace/gsSlicer.git` | MIT | 2019-11-03 | No sign of it | MIT licence, which is rare for a slicer |
| HSlice | Slicer in Haskell | `https://github.com/Haskell-Things/HSlice.git` | AGPL-3.0 | 2026-03-31 | Yes | The only Haskell slicer on this list |
| UVtools | Opens, repairs and converts resin print files | `https://github.com/sn4k3/UVtools.git` | AGPL-3.0 | 2026-12-20 | Yes | Open tool that covers many resin formats |
| mslicer | Slicer for resin printers | `https://github.com/connorslade/mslicer.git` | GPL-3.0 | 2026-12-23 | Yes | Open choice in a mostly closed field |
| turbo-resin | Open firmware for resin printers | `https://github.com/nviennot/turbo-resin.git` | GPL-3.0 | 2023-02-09 | No sign of it | Rare |
| PhotonFileValidator | Checks Anycubic Photon files | `https://github.com/Photonsters/PhotonFileValidator.git` | MIT | 2021-10-12 | No, archived | Documents an old file format |
| GPX | Turns G-code into MakerBot X3G files | `https://github.com/markwal/GPX.git` | GPL-2.0 | 2026-12-02 | Yes | Needed to use older MakerBots with today's slicers |
| OctoPrint-GPX | Uses GPX inside OctoPrint | `https://github.com/markwal/OctoPrint-GPX.git` | AGPL-3.0 | 2026-12-04 | Yes | Goes with it |
| zcode2gcode | Reads Zortrax print files | `https://github.com/bonafid3/zcode2gcode.git` | none stated | 2020-01-11 | No sign of it | Zortrax has no public repositories of its own on GitHub |

### Hosts, parts and libraries

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| franklin | Printer controller with a web page | `https://github.com/mtu-most/franklin.git` | AGPL-3.0 | 2026-06-06 | Yes | Small and still active |
| PrintSpool | Print server | `https://github.com/PrintSpool/PrintSpool.git` | AGPL-3.0 | 2023-02-08 | No sign of it | Small and quiet since 2023 |
| OctoPi-UpToDate | OctoPi image with current OctoPrint | `https://github.com/OctoPrint/OctoPi-UpToDate.git` | GPL-3.0 | 2026-12-10 | Yes | Official |
| CustomPiOS | Builds Raspberry Pi images | `https://github.com/guysoft/CustomPiOS.git` | GPL-3.0 | 2026-12-18 | Yes | OctoPi comes from the same author |
| prusa-connect | Local server for Prusa printers | `https://github.com/prusa3d/prusa-connect.git` | a licence file GitHub cannot name; read it first | 2026-12-22 | Yes | Prusa's own. Licence needs reading |
| Prusa-Link-Web | Web pages for PrusaLink | `https://github.com/prusa3d/Prusa-Link-Web.git` | GPL-3.0 | 2026-12-18 | Yes | The museum has PrusaLink without them |
| libCharon | Print file library used by Cura | `https://github.com/Ultimaker/libCharon.git` | LGPL-3.0 | 2026-12-08 | Yes | Missing from the museum's set of Cura parts |
| pySavitar | Python link for 3MF files | `https://github.com/Ultimaker/pySavitar.git` | LGPL-3.0 | 2026-12-17 | Yes | Same |
| cura-binary-data | Files bundled with Cura, with printer firmware | `https://github.com/Ultimaker/cura-binary-data.git` | AGPL-3.0 | 2026-12-17 | Yes | Same |
| um-kernel | Linux kernel set-up for Ultimaker printers | `https://github.com/Ultimaker/um-kernel.git` | LGPL-3.0 | 2026-12-08 | Yes | Maker's source |
| bambuddy | Runs Bambu Lab printers without the cloud | `https://github.com/maziggy/bambuddy.git` | AGPL-3.0 | 2026-12-24 | Yes | Popular and active |
| manyfold | Library for 3D print files | `https://github.com/manyfold3d/manyfold.git` | AGPL-3.0 | 2026-12-24 | Yes | Popular and active |
| openscad | Code-based CAD | `https://github.com/openscad/openscad.git` | a licence file GitHub cannot name; read it first | 2026-12-22 | Yes | Most RepRap parts were drawn in it |
| admesh | Checks and repairs STL files | `https://github.com/admesh/admesh.git` | GPL-2.0 | 2026-12-20 | Yes | Small command-line tool and library |
| meshlab | Mesh viewer and repair | `https://github.com/cnr-isti-vclab/meshlab.git` | GPL-3.0 | 2026-11-02 | Yes | Long-used mesh tool |

### Machine designs

| Project | What it is for | Clone URL | Licence | Last activity | Maintained | Why it matters |
|---|---|---|---|---|---|---|
| Original-Prusa-i3 | Printed parts for the Original Prusa i3 | `https://github.com/prusa3d/Original-Prusa-i3.git` | GPL-2.0 | 2024-03-10 | No sign of it | Prusa's own design files |
| UltimakerOriginal | Parts and drawings for the Ultimaker Original | `https://github.com/Ultimaker/UltimakerOriginal.git` | a licence file GitHub cannot name; read it first | 2021-08-26 | No, archived | Archived by the maker, so copy soon |
| Ultimaker2 | Parts and drawings for the Ultimaker 2 | `https://github.com/Ultimaker/Ultimaker2.git` | a licence file GitHub cannot name; read it first | 2024-01-25 | No, archived | Same |
| Ultimaker3 | Parts and drawings for the Ultimaker 3 | `https://github.com/Ultimaker/Ultimaker3.git` | a licence file GitHub cannot name; read it first | 2023-03-18 | No, archived | Same |
| RostockMAXv2 | Rostock MAX v2 files | `https://github.com/seemecnc/RostockMAXv2.git` | none stated | 2020-11-25 | No sign of it | Maker's own design files |
| ToolChanger | E3D ToolChanger files | `https://github.com/e3donline/ToolChanger.git` | GPL-3.0 | 2023-03-06 | No sign of it | Maker's own design files |
| M3 | MakerGear M3 files | `https://github.com/MakerGear/M3.git` | none stated | 2023-02-08 | No sign of it | Maker's own design files |

### Left out on purpose

Creality, Bigtreetech, FYSETC, Mellow and Makerbase have many more board and library repositories. Most are pin maps or parts of
their slicers. Take them as whole accounts if you want them. A GitHub search also shows accounts offering "simplify3d", "orcaslicer"
and "superslicer" that do not belong to those projects. Do not copy those.

## C. Closed-source tools: keep the installers

**Permission is needed first.** For Formlabs, Simplify3D, Raise3D and Lychee, the published terms do not allow handing out copies.
For the others we found no permission to redistribute, which means all rights are reserved. Under this repo's rules
(CONTRIBUTING.md), list them as `status: link-only`. "Free to download" is not permission to share.

| Tool | Why keep it | Where it is published | What the terms say about copying |
|---|---|---|---|
| Repetier-Host | Every version from 0.95 is still there, with some older ones. Plain list of files | [Windows](https://download.repetier.com/files/host/win/) (to 2.3.2), [Linux](https://download.repetier.com/files/host/linux/) (to 2.3.3) | No licence text found. The [archived manual page](https://web.archive.org/web/20261204135534/https://www.repetier.com/documentation/repetier-host/) says it is a free download and speaks of distributors of adapted versions. Ask the maker. `www.repetier.com` now sends you to the Repetier-Server site |
| KISSlicer 23.05 | Early independent slicer. Small files, and the maker says it has no online licence check | [Maker's page](https://www.kisslicer.com/download-or-buy-v2305.html): Windows, Mac, Linux, FreeBSD, Raspberry Pi | Keys must not be shared. No reverse engineering. May be installed on several computers. Nothing about sharing the installer |
| ideaMaker 5.6.0 | Raise3D's slicer | [Maker's page](https://www.raise3d.com/download/) | Not allowed. The [licence](https://www.raise3d.com/legal/raise3d-software-firmware-license-agreement/) forbids giving the software to any third party without written permission |
| Simplify3D | Widely used paid slicer | Customer accounts; no public installer found | Not allowed. The [agreement](https://www.simplify3d.com/legal/subscription-services/) forbids copying and distributing. It also says old versions may be shut off |
| PreForm | Needed for Formlabs printers | [Maker's page](https://formlabs.com/software/preform/). The link always gives the newest version | Not allowed. The [terms](https://formlabs.com/terms-of-service/) forbid redistribution without consent |
| UP Studio 2 and 3 | Needed for Tiertime UP printers | [Maker's page](https://www.tiertime.com/software/), with some older versions and drivers | No terms found on that page |
| Z-SUITE | Needed for Zortrax printers | `support.zortrax.com`, which timed out. The [archived page](https://web.archive.org/web/20260713093249/https://support.zortrax.com/downloads/) offered 2.32.0 and asked for a serial number or a mailing list sign-up | Not found |
| MakerBot Print | 4.3.0 is the last version for the Replicator 2, 2X and Mini | [Maker's page](https://www.makerbot.com/makerbot-print/) has both 4.10.1 and 4.3.0. Both Windows files answered | Not found on that page |
| MakerBot Desktop | MakerBot's slicer before MakerBot Print | [Archived page](https://web.archive.org/web/20160927074715/http://www.makerbot.com:80/desktop) listing versions up to 3.10.0. Files not checked | Not found |
| FlashPrint 5 | Needed for older FlashForge printers | [Download centre](https://www.flashforge.com/blogs/download-center/software), version 5.8.7 | Saved privately, 24 December 2026 |
| CraftWare Pro 1.2.1 | Craftbot's slicer | [Maker's page](https://craftbot.com/craftware), with several older versions | The site's [terms](https://craftbot.com/terms) cover shop orders. No software licence found |
| IceSL | Research slicer, first hosted at `icesl.loria.fr` | [Maker's page](https://icesl.github.io/icesl-website/download/), which points to `https://github.com/icesl/icesl-builds` (built programs, not source) | No licence found on the page or in the repository's file list |
| NanoDLP | Runs many home-built resin printers | [Maker's page](https://www.nano3dtech.com/nanodlp-download/) | "You can use NanoDLP free of charge." The site [terms](https://www.nano3dtech.com/terms-of-use) forbid copying content for commercial use without permission |
| Lychee Slicer | Popular resin slicer | [Maker's page](https://lychee.co/download-lychee-slicer) | Not allowed. The [licence](https://lychee.co/eula) forbids distributing it or making it available to others |
| Photon Workshop 2.1.x | Resin slicer for early Anycubic Photons | [Maker's GitHub releases](https://github.com/ANYCUBIC-3D/PhotonWorkshop/releases), 2019 to 2020 | None stated |
| CHITUBOX | Popular resin slicer | [Maker's page](https://www.chitubox.com/en/download/chitubox-free). It needs a browser to show links | Not readable for us |
| Bambu Connect | Bambu Lab's link for other slicers | [Maker's wiki](https://wiki.bambulab.com/en/software/bambu-connect), 2.7.1 beta | None on that page. The terms page refused us |
| Afinia Studio | Needed for Afinia printers | [Maker's page](https://afinia.com/pages/downloads/) | Not found |
| netfabb Basic | Free version of the netfabb STL tool | [Archived page](https://web.archive.org/web/20160526055545/http://www.netfabb.com:80/basic.php). Files not checked | The page calls it free "like in free beer". No permission to share found |
| Voxelizer | Needed for ZMorph machines | [Archived page](https://web.archive.org/web/20220705154534/https://voxelizer.com/). The live site did not answer | Not found |

Still to find: XYZware (XYZprinting's sites did not answer), the 3D Systems Cube software, and Pathio (its domain no longer exists).
Archived pages turned up for each, but no installer link was found on them.

## What was blocked or not checked

- **Codeberg**: its search was switched off because of load (HTTP 429), so Codeberg is not covered. Only stray hits from Software Heritage
  were seen, and none looked important.
- **SourceForge**: its category and search pages refused us (HTTP 403). Projects were tried by name only.
- **Bitbucket**: has no public search we could use. Leads came from Software Heritage. `reprapp/reprapp` and
  `martblek/skeinforgeplugins` now ask for a password. `9t-labs/marlin_releases` answers but holds built files only.
- **Gitee**: not searched. Chinese makers may have source there.
- **Web search** was not available, so a project under an unexpected name could be missing.
- **GitLab**: found by keyword and stars, 14 searches. Small projects will be missing. It rate-limited us twice, so three licences
  are marked "Not checked".
- **Not read**: any source code, licence files inside the repositories, or installer licence screens. A licence shown only during
  installation could change section C.
