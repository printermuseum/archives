---
title: Change Prusa firmware yourself
summary: Build, test, flash and undo your own firmware for the MINI, MK3.5, MK3.9, MK4, XL and CORE One, and for the older MK3 and the MMU.
link: Change its firmware yourself
printers:
  - prusa/mini
  - prusa/mini-plus
  - prusa/mk3-5
  - prusa/mk3-5s
  - prusa/mk3-9
  - prusa/mk3-9s
  - prusa/mk4
  - prusa/mk4s
  - prusa/core-one
  - prusa/core-one-plus
  - prusa/core-one-plus-gen-2
  - prusa/core-one-l
  - prusa/core-one-l-plus
  - prusa/signature-oak
  - prusa/xl
  - prusa/xl-plus
  - prusa/mk3
  - prusa/mk3s
  - prusa/mk3s-plus
  - prusa/mk2-5
  - prusa/mk2-5s
---

For someone who knows printers but not this code. Checked by reading the source at
[`cf37f497`](https://github.com/prusa3d/Prusa-Firmware-Buddy/tree/cf37f497cc034886fbd0d87f95111f624ae99c1c), which is the tag `v9.2.0` (2026-12-17).
**Nothing here was built or flashed.** Line numbers and paths are for that commit only.

## Before you start: the risks

- Your build can turn heaters on. A wrong limit, PID value, thermistor table or pin can start a fire.
- Do not switch off `THERMAL_PROTECTION_HOTENDS` or `THERMAL_PROTECTION_BED` ([Configuration_MK4.h](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/include/marlin/Configuration_MK4.h#L321-L322)).
- Do not raise temperature limits unless the hardware can take it.
- Stay with the printer for the first heat and first print. Keep a smoke alarm near.
- Prusa disclaims damage from a printer with a broken appendix, fire included ([article](https://help.prusa3d.com/article/flashing-custom-firmware-core-one-l-core-one-mk4-s-mk3-9-s-mk3-5-s_814967)).

## 1. Find your board and preset

| Printer | Board | Chip | Preset |
|---|---|---|---|
| MINI, MINI+ | Buddy | STM32F407VG | `mini`, or `mini-en-cs`, `-de`, `-es`, `-fr`, `-it`, `-pl`, `-ja`, `-uk` |
| MK3.5, MK3.5S | xBuddy | STM32F427ZI | `mk3.5` |
| MK3.9, MK3.9S, MK4, MK4S | xBuddy | STM32F427ZI | `mk4` |
| CORE One, One+, One+ Gen 2 | xBuddy | STM32F427ZI | `coreone` (`coreone_indx` with INDX) |
| CORE One L, L+ | xBuddy | STM32F427ZI | `coreonel` (`coreonel_indx` with INDX) |
| Signature Oak | xBuddy | STM32F427ZI | `coreone_oak` |
| XL, XL+ | XLBuddy, plus small boards per toolhead and bed | STM32F427ZI | `xl` |

- Chips per board: [ProjectOptions.cmake](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/ProjectOptions.cmake). Preset names: [presets.json](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/utils/presets/presets.json).
- MK3.9 and MK4S share the `mk4` file, as in [Prusa's release names](https://github.com/prusa3d/Prusa-Firmware-Buddy/releases/tag/v9.2.0).
- The MK3S, MK3S+ and MMU are 8-bit. See the last two sections.

## 2. Get the code

```bash
git clone https://github.com/prusa3d/Prusa-Firmware-Buddy.git
cd Prusa-Firmware-Buddy
git checkout v9.2.0
git switch -c mymod
```

- Do a full clone. The build number is counted from git history ([ProjectVersion.cmake](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/cmake/ProjectVersion.cmake#L27-L40)). Expect several hundred MB or more.
- `master` is the development branch. Releases are tags (`v9.2.0`, `v6.4.0`, older ones like `MK4-v4.5.4`). Branches named `RELEASE-4.x` are old. See [tags](https://github.com/prusa3d/Prusa-Firmware-Buddy/tags) and [branches](https://github.com/prusa3d/Prusa-Firmware-Buddy/branches).
- Tags with `alpha`, `beta` or `RC` are test builds.

## 3. Build stock first

You need Python 3.8 or newer and its `requests` package ([README](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/README.md)).

```bash
python3 utils/build.py --preset mk4 --bootloader yes
ls build/products/
```

- The first run downloads the compiler, CMake, Ninja and more into the project ([bootstrap.py](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/utils/bootstrap.py)). It uses its own `.venv`.
- Change `mk4` to your preset. The file you flash should be `build/products/mk4_release_boot.bbf` (name from [build.py](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/utils/build.py#L224-L231)).
- **Always pass `--bootloader yes`.** `noboot` builds are for a debug probe, not for the USB stick.
- XL and CORE One builds also build the helper-board firmware and carry it along ([README, "XL and Puppies"](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/README.md)).
- `--final` drops the version suffix ([build.py](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/utils/build.py#L636-L642)). Leave it off, so your build is easy to tell from Prusa's.

## 4. Where things live

All paths are in the repository at the named commit. Replace `MK4` with `MINI`, `MK3.5`, `XL`, `COREONE` or `COREONEL`.

| You want to change | Look here |
|---|---|
| Steps/mm | [`include/marlin/Configuration_MK4.h` lines 446-453](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/include/marlin/Configuration_MK4.h#L446-L453) |
| Motor currents (mA RMS) | [`include/marlin/Configuration_MK4_adv.h` from line 720](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/include/marlin/Configuration_MK4_adv.h#L720-L770). X and Y have one value for 400-step motors and one for 200-step (MK3.9). |
| Stored overrides of both | [`store_definition.hpp` lines 793-803](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/persistent_stores/store_instances/config_store/store_definition.hpp#L793-L803) |
| Nozzle temperature limit | [`src/common/tool/printer/`](https://github.com/prusa3d/Prusa-Firmware-Buddy/tree/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/common/tool/printer): `tools_buddy.cpp` (MINI, 295), `tools_xbuddy.cpp` (305, high-temperature hotend 415), `tools_xlbuddy.cpp` and `tools_dwarf.cpp` (XL, 305) |
| Bed temperature limit | `BED_MAXTEMP` in [`Configuration_MK4.h` line 184](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/include/marlin/Configuration_MK4.h#L183-L185) |
| Thermal runaway timing | [`Configuration_MK4_adv.h` lines 60-85](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/include/marlin/Configuration_MK4_adv.h#L60-L85) |
| PID (nozzle and bed) | [`Configuration_MK4.h` lines 208-260](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/include/marlin/Configuration_MK4.h#L208-L260) |
| Max speed and acceleration | [`Configuration_MK4.h` from line 460](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/include/marlin/Configuration_MK4.h#L460-L490) |
| Input shaper defaults | [`input_shaper_config.hpp` from line 100](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/lib/Marlin/Marlin/src/feature/input_shaper/input_shaper_config.hpp#L100-L150) |
| Settings menu | [`src/gui/screen_menu_settings.hpp`](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/gui/screen_menu_settings.hpp) lists the entries. Entries are in `src/gui/MItem_*.cpp`. |
| Screens | [`src/gui/`](https://github.com/prusa3d/Prusa-Firmware-Buddy/tree/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/gui), `screen_*.cpp` |
| Language | [`src/lang/po/`](https://github.com/prusa3d/Prusa-Firmware-Buddy/tree/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/lang/po) and the [translation steps](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/utils/translations_and_fonts/README_TRANSLATIONS.md) |
| Extra M and G codes | Switch in [`src/marlin_stubs/gcode.cpp`](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/marlin_stubs/gcode.cpp) |
| Pin map, Marlin side | [`pins_BUDDY_2209_02.h`](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/lib/Marlin/Marlin/src/pins/stm32/pins_BUDDY_2209_02.h) (Buddy and xBuddy), [`pins_XLBUDDY.h`](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/lib/Marlin/Marlin/src/pins/stm32/pins_XLBUDDY.h) |
| Pin map, firmware side | [`src/common/hwio_pindef.h`](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/common/hwio_pindef.h) |

Things that will trip you up:

1. **Stored settings can beat your new default.** X, Y steps and the currents use the compiled value only while nothing is stored ([same file](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/persistent_stores/store_instances/config_store/store_definition.hpp#L793-L803)). Calibrations are stored too.
2. **You can set less than the limit.** The nozzle target stops 15 C under the maximum ([base_hotend.cpp](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/common/tool/hotend/hotend/base_hotend.cpp#L44)). So 305 means 290 on screen. The bed stops at the maximum minus `BED_MAXTEMP_SAFETY_MARGIN`.
3. **A new M code takes three edits:** a `case` in `gcode.cpp`, a declaration in [`PrusaGcodeSuite.hpp`](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/marlin_stubs/PrusaGcodeSuite.hpp), and your new `.cpp` in [`CMakeLists.txt`](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/marlin_stubs/CMakeLists.txt).

## 5. Test without the printer

Unit tests ([guide](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/tests/unit/README.md)):

```bash
python3 utils/build_tests.py --run
```

Simulator, MINI, MK4 or XL only ([utils/simulator](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/utils/simulator/__main__.py#L115-L180), based on [MINI404](https://github.com/vintagepc/MINI404)):

```bash
source .venv/bin/activate
python utils/simulator
```

Integration tests support only the MK4 `noboot` build ([README](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/tests/integration/README.md)). A simulator proves little about heat or motion.

## 6. The appendix

- A stock printer only installs firmware signed by Prusa. Your build is unsigned ([cmake: `--no-sign`](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/cmake/Utilities.cmake#L100-L105)).
- The appendix is a thin tab of circuit board. Snap it off to allow unsigned firmware. It does not go back.
- **Warranty:** Prusa says breaking it "won't void your warranty". Prusa does not accept blame for damage it may cause ([article](https://help.prusa3d.com/article/flashing-custom-firmware-core-one-l-core-one-mk4-s-mk3-9-s-mk3-5-s_814967)).

**MK3.5, MK3.9, MK4, MK4S, CORE One, CORE One L** ([steps and photo](https://help.prusa3d.com/article/flashing-custom-firmware-core-one-l-core-one-mk4-s-mk3-9-s-mk3-5-s_814967)):

1. Switch off and unplug.
2. Open the electronics box. Find the seal marked with an exclamation mark on the xBuddy board.
3. Break off the thin middle part with a small flat screwdriver or fine pliers.

**MINI, MINI+** ([steps and photo](https://help.prusa3d.com/article/flashing-custom-firmware-mini-mini_14)):

1. Switch off and unplug. Pull out the power switch to reach the appendix.
2. Put a thin screwdriver in the long hole furthest from the case wall. Remove the middle part.
3. On three-pin boards, check the jumper sits on the two pins nearer the board centre. Read the article: a jumper on the wrong pins can block updates.

**XL:** the seal is on the XLBuddy board ([error 17606](https://help.prusa3d.com/article/imposter-fake-signature-17606-xl_399880)). No step by step article was found. Use the XL's own photos and take care.

## 7. Flash it

1. Copy only your `.bbf` to the top folder of a USB stick. Remove other `.bbf` files.
2. Put the stick in the printer and press reset.
3. The printer offers newer versions on its own. For the same or an older version you must force it:
   - MK3.5 and later, XL, CORE One: press the knob once when the logo shows, then choose FLASH ([downgrade](https://help.prusa3d.com/article/how-to-downgrade-firmware-core-one-mk4-s-mk3-9-s-mk3-5-s-xl_725930)).
   - MINI: press reset, then double-press the knob, then choose FLASH ([MINI article](https://help.prusa3d.com/article/firmware-updating-mini-mini_124784)).
4. Do not pull the stick or cut power while it writes.

The bootloader is the small program that checks and installs the `.bbf`. It is separate from this repository's main firmware. The `boot` build carries a bootloader update package ([Utilities.cmake](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/cmake/Utilities.cmake#L130-L140), [bootloader_update.cpp](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/src/bootloader/bootloader_update.cpp)), which is one more reason not to cut power.

## 8. Go back to stock

1. Keep Prusa's `.bbf` for your printer on a spare stick before you start ([downloads](https://help.prusa3d.com/downloads)).
2. Force flash it as in step 7.
3. If settings act oddly, do a factory reset with the stick in ([article](https://help.prusa3d.com/article/how-to-downgrade-firmware-core-one-mk4-s-mk3-9-s-mk3-5-s-xl_725930)). This wipes calibrations.

The appendix stays broken.

MINI below 4.4.0 moving to 5.1.0 or later must go through 4.4.0 or 4.4.1 first ([article](https://help.prusa3d.com/article/firmware-updating-mini-mini_124784)).

## MK3S, MK3S+, MK3, MK2.5 (8-bit)

Source: [Prusa-Firmware at `f3e0dfd4`](https://github.com/prusa3d/Prusa-Firmware/tree/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7) (branch `MK3`). Latest release: [v3.14.1](https://github.com/prusa3d/Prusa-Firmware/releases/tag/v3.14.1). Chip: ATmega2560. **No appendix and no signing.**

1. Get it and build with PF-build (Debian or Ubuntu) ([README](https://github.com/prusa3d/Prusa-Firmware/blob/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7/README.md)):

   ```bash
   git clone https://github.com/prusa3d/Prusa-Firmware.git
   cd Prusa-Firmware
   git checkout v3.14.1
   ./PF-build.sh
   ```

2. Or with CMake:

   ```bash
   ./utils/bootstrap.py
   mkdir build && cd build
   cmake .. -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_TOOLCHAIN_FILE=../cmake/AvrGcc.cmake -DFW_VARIANTS=MK3S
   ninja
   ```

3. Change things here:
   - Steps, currents, temperature limits, PID, runaway and thermal model: your variant file, such as [`Firmware/variants/MK3S.h`](https://github.com/prusa3d/Prusa-Firmware/blob/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7/Firmware/variants/MK3S.h). Currents there are driver register values, not mA.
   - Menus and screens: [`ultralcd.cpp`](https://github.com/prusa3d/Prusa-Firmware/blob/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7/Firmware/ultralcd.cpp).
   - M codes: [`Marlin_main.cpp`](https://github.com/prusa3d/Prusa-Firmware/blob/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7/Firmware/Marlin_main.cpp).
   - Pins: [`pins_Einsy_1_0.h`](https://github.com/prusa3d/Prusa-Firmware/blob/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7/Firmware/pins_Einsy_1_0.h) (MK3), `pins_Rambo_1_0.h` and `_1_3.h` (MK2.5).
   - Languages: [`lang/`](https://github.com/prusa3d/Prusa-Firmware/tree/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7/lang).
4. Test: `ctest` after a host CMake build (README). The [MK404](https://github.com/vintagepc/MK404) simulator has a start script, [`MK404-build.sh`](https://github.com/prusa3d/Prusa-Firmware/blob/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7/MK404-build.sh).
5. Flash over USB with PrusaSlicer: Configuration, Flash printer firmware, pick your `.hex` ([article](https://help.prusa3d.com/article/how-to-update-firmware-mk3s-mk3s-mk3_2227)). Pick the right printer: MK3 and MK3S files differ.
6. Stock: flash Prusa's `.hex` the same way. Older versions are allowed.

The heater warnings above apply here too.

## MMU3 and MMU2S

Source: [Prusa-Firmware-MMU at `48d4d920`](https://github.com/prusa3d/Prusa-Firmware-MMU/tree/48d4d920be0b5337aa6251489f5073bb5f878f1b) (tag v3.0.4). Chip: ATmega32U4 ([CMakeLists](https://github.com/prusa3d/Prusa-Firmware-MMU/blob/48d4d920be0b5337aa6251489f5073bb5f878f1b/CMakeLists.txt#L115)). No appendix on the MMU.

1. Build ([README](https://github.com/prusa3d/Prusa-Firmware-MMU/blob/48d4d920be0b5337aa6251489f5073bb5f878f1b/README.md)):

   ```bash
   git clone https://github.com/prusa3d/Prusa-Firmware-MMU.git
   cd Prusa-Firmware-MMU
   ./utils/bootstrap.py
   ./utils/build.py
   ```

2. Settings are in [`src/config/config.h`](https://github.com/prusa3d/Prusa-Firmware-MMU/blob/48d4d920be0b5337aa6251489f5073bb5f878f1b/src/config/config.h). Logic is in `src/logic/`.
3. Flash: Micro-USB to the MMU board, printer on, then PrusaSlicer's firmware flasher ([article](https://help.prusa3d.com/article/how-to-update-firmware-mmu3_701584)).
4. Keep printer and MMU firmware from a matching release. The MK3 code names the MMU version it expects ([mmu2_supported_version.h](https://github.com/prusa3d/Prusa-Firmware/blob/f3e0dfd481a78b222d2a82752f261adbc5a2c4d7/Firmware/mmu2_supported_version.h)).

## Not confirmed

- No build was run. The commands come from the READMEs and build scripts.
- What an unofficial build shows on screen at boot.
- The exact XL appendix steps.
- What the plain `mini` preset includes for languages.
- Whether a custom build changes anything on the helper boards beyond what the README says.
- The licence: firmware code is GPLv3, graphics CC BY-NC-SA 4.0, fonts differ ([LICENSE.md](https://github.com/prusa3d/Prusa-Firmware-Buddy/blob/cf37f497cc034886fbd0d87f95111f624ae99c1c/LICENSE.md)). Read it before you share a build.
