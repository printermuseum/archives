---
title: Belt printers
summary: The history of conveyor belt, or infinite Z, 3D printers, how the 45 degree layout works, which slicers can drive it and what goes wrong.
link: 'Belt printers: history, how they work, and every machine here'
section: community
pictures: true
printers:
  - mr-kim-robotics/1x2
  - blackbelt-3d/3d-printer
  - printrbot/printrbelt
  - robot-factory/sliding-3d
  - nak-3d-designs/white-knight
  - powerbelt3d/zero
  - ifactory3d/one
  - creality/cr-30
  - birtht/leee
  - sainsmart/infi-20
  - malyan/ma20
  - malyan/ma21
  - malyan/ma22
  - powerbelt3d/tinybelt
  - ifactory3d/one-pro
  - printcepts/babybelt
  - printcepts/babybelt-pro-v2-6
  - robot-factory/silver-belt
  - ideaformer/ir3
  - ideaformer/ir3-v2
  - layerloop/next
  - layerloop/xe
  - layerloop/extend
  - mosaic/orion
---

A belt printer has a moving belt where other printers have a bed. It can clear finished parts by itself. With the print head tilted against the belt, it can also print a part longer than the machine.

## The idea: a bed that empties itself

The first aim was to print one part after another with nobody there to take them off.

- In February 2010 the RepRap wiki described [BowenBot](https://github.com/printermuseum/reprap-wiki/blob/main/pages/BowenBot.md), which printed onto plastic discs on a nylon webbing conveyor.
- In 2010 Charles Pax wrote about [heated conveyor belt experiments](http://web.archive.org/web/20131024161057/http://charlespax.com/2010/04/20/heated-conveyor-belt-build-platform/) at MakerBot.
- In July 2010 acolwell published a [simple conveyor build platform](https://archive.org/details/thingiverse-3586) for the MakerBot.
- [MakerBot's Automated Build Platform](https://printermuseum.xyz/parts/accessories/makerbot/automated-build-platform/) went on sale in September 2010, and Pax [wrote](http://web.archive.org/web/20120129015042/http://charlespax.com/2010/09/13/makerbot-automated-build-platform-launched/) that it had been a year of work. A [second version](https://printermuseum.xyz/parts/accessories/makerbot/automated-build-platform-2/) followed.
- Owners made their own belts and copies, such as [a paper and Kapton belt](https://archive.org/details/thingiverse-5648) and [a large one for the Prusa Mendel](https://archive.org/details/thingiverse-6938), both 2011.
- [Mr. Kim's 1X2](https://printermuseum.xyz/mr-kim-robotics/1x2/) used a conveyor belt as its Y axis in 2011.

In all of these the head still works flat over the belt, so a part is no longer than the printable area.

## MakerBot's patents

MakerBot's inventors Charles Pax, Zach Smith, Adam Mayer and Nathaniel Pettis have patents with a priority date of August 2010. What their first claims cover, in short:

- [US 8,226,395](https://patents.google.com/patent/US8226395B2/en): a closed loop conveyor made of rigid material joined by flexible links, giving a flat rigid build platform under an x, y and z positioning system.
- [US 8,282,380](https://patents.google.com/patent/US8282380B2/en): a conveyor coupled to the build platform and moving with it.
- [US 8,287,794](https://patents.google.com/patent/US8287794B2/en): a method using a conveyor that moves with the build platform.

The first claims of these three say nothing about a tilted print plane. Google Patents lists all three as lapsed for unpaid fees in 2024. That listing is Google's assumption and not a legal finding. Hackaday reported in 2017 that for years makers [had held back](https://hackaday.com/2017/03/25/mrrf-17-the-infinite-build-volume-printer/) from building similar devices.

## Tilting the head: unlimited length

- In February 2011 natko published a [Tilt printer](https://archive.org/details/thingiverse-6700) design: print onto the conveyor platform, with the Y axis canted at 45 degrees, "which may allow very long prints". The page does not show that it worked.
- [The Lum printer](https://printermuseum.xyz/community/lum-printer/) by Andreas Bastian, on the RepRap wiki from June 2014, had one build axis without an end.
- [Bill Steele's Flash FDM](https://printermuseum.xyz/community/steele-flash-fdm/) was shown at Rapid 2016 and at the Midwest RepRap Festival in March 2017, where [Hackaday reported it](https://hackaday.com/2017/03/25/mrrf-17-the-infinite-build-volume-printer/). Steele published the G-code script it used.

## 2017: the first products

- [The Blackbelt 3D printer](https://printermuseum.xyz/blackbelt-3d/3d-printer/) from the Netherlands [came to Kickstarter](https://hackaday.com/2017/05/12/another-printer-with-an-infinite-build-volume/) in 2017. Its Dutch patent, [NL2018728](https://patents.google.com/patent/NL2018728B1/en), claims a print head moving in a plane at an angle over a horizontal endless belt. Hackaday [wrote about the objections](https://hackaday.com/2017/06/06/the-ip-of-the-infinite-build-volume-3d-printer).
- [The Printrbot Printrbelt](https://printermuseum.xyz/printrbot/printrbelt/): [teased](https://hackaday.com/2017/06/30/printrbot-teases-infinite-build-volume-printer/) in June 2017, with help from Steele.

## 2018 and 2019: open builds

- [Hypercube Infinite belt printer](https://printermuseum.xyz/community/hypercube-infinite-belt/) by Zechy Coyte-King, 2018, tilted 35 degrees.
- [RollRap](https://printermuseum.xyz/community/rollrap/), a SCARA arm over a belt, 2018.
- [Automatic Infinite 3D Printer](https://printermuseum.xyz/community/automatic-infinite-3d-printer/) by Swaleh Owais, who later published the [OpenBelt conversion](https://hackaday.io/project/183821).
- [Beltalowda](https://printermuseum.xyz/community/beltalowda/) by paenian, a large cartesian machine with a belt as its Z axis.
- [White Knight](https://printermuseum.xyz/nak-3d-designs/white-knight/) by Karl Brown, 2019, an open design that [others could build](https://3ddistributed.com/mrrf-2019/white-knight-3d-printer/) for far less than the Blackbelt.
- [Piper Infinity](https://printermuseum.xyz/community/piper-infinity/) by Alex Balako, 2019, on a frame of conduit pipe.

## 2020: the CR-30

- [The Creality CR-30](https://printermuseum.xyz/creality/cr-30/), [sold first on Kickstarter](https://www.fabbaloo.com/news/crealitys-cr-30-launch-succeeds-but-fails-to-reach-open-source-milestone) in 2020, brought the layout to a low price. [Tom's Hardware](https://www.tomshardware.com/reviews/creality-cr-30-3d-printer) describes it as made by Creality with Naomi Wu, Karl Brown and Bill Steele. Creality had [said it would publish the design](https://www.fabbaloo.com/news/crealitys-cr-30-launch-succeeds-but-fails-to-reach-open-source-milestone) if the campaign reached US$5 million; it did not reach that.

The same period brought conversions of ordinary printers, such as [EnderLoop](https://archive.org/details/thingiverse-4658201) for the Ender 3.

## Small printers, conversions and home builds

- [BabyBelt](https://printermuseum.xyz/printcepts/babybelt/) by Rob Mink, and the [BabyBelt Pro](https://printermuseum.xyz/printcepts/babybelt-pro-v1/) with its later versions [V2](https://printermuseum.xyz/printcepts/babybelt-pro-v2/), [V2.5](https://printermuseum.xyz/printcepts/babybelt-pro-v2-5/) and [V2.6](https://printermuseum.xyz/printcepts/babybelt-pro-v2-6/). [Hackaday covered it](https://hackaday.com/2022/10/23/errf-22-baby-belt-promises-infinite-z-for-under-200) in 2022.
- [Belty](https://printermuseum.xyz/community/belty/) by Zhang Victo.
- [Belty V2.0](https://printermuseum.xyz/community/belty-v2/) from EnergyLab in Lomé.
- [TigTag UE3](https://printermuseum.xyz/community/tigtag-ue3/), published as model files in 2021.
- More conversions: [an Ender 3 Pro](https://hackaday.com/2022/09/27/infinite-axis-printing-on-the-ender-3/) and [an Artillery Hornet](https://hackaday.com/2022/02/03/conveyor-belt-printer-mod-is-nearly-all-printed/).

## More products

- [Robot Factory Sliding-3D](https://printermuseum.xyz/robot-factory/sliding-3d/), [shown in 2018](https://3dprint.com/227064/robot-factory-introduces-sliding-3d-conveyor-belt-3d-printer-for-uninterrupted-3d-printing/), and the small all-metal [Silver Belt](https://printermuseum.xyz/robot-factory/silver-belt/) kit.
- [PowerBelt3D Zero](https://printermuseum.xyz/powerbelt3d/zero/), with a [pre-order campaign in 2019](https://powerbelt3d.com/pre-order/). Its wider successor, the [Tinybelt](https://printermuseum.xyz/powerbelt3d/tinybelt/), went out only as a few test units.
- [iFactory3D One](https://printermuseum.xyz/ifactory3d/one/) and [One Pro](https://printermuseum.xyz/ifactory3d/one-pro/), [reported by 3Dnatives](https://www.3dnatives.com/en/3dstartup-ifactory3d-develops-conveyer-belt-3d-printer-141220204/) in 2020.
- [Leee](https://printermuseum.xyz/birtht/leee/), a Japanese belt printer [crowdfunded in June 2021](https://camp-fire.jp/projects/400343/view).
- [IdeaFormer IR3](https://printermuseum.xyz/ideaformer/ir3/), and the [IR3 V2](https://printermuseum.xyz/ideaformer/ir3-v2/), [launched in November 2024](https://simplyprint.io/compatibility/ideaformer-ir3-v2).
- [Malyan MA20](https://printermuseum.xyz/malyan/ma20/), [MA21](https://printermuseum.xyz/malyan/ma21/) and [MA22](https://printermuseum.xyz/malyan/ma22/), with a [wiki](https://github.com/MalyanSystem/beltwiki) ([our copy](https://github.com/printermuseum/Malyan-beltwiki)) from the maker.
- [SainSmart INFI-20](https://printermuseum.xyz/sainsmart/infi-20/), 2021. SainSmart points its owners to Malyan's firmware.
- [Layerloop Next](https://printermuseum.xyz/layerloop/next/), [xE](https://printermuseum.xyz/layerloop/xe/) and [Extend](https://printermuseum.xyz/layerloop/extend/), for printing parts in series.
- [Mosaic Orion](https://printermuseum.xyz/mosaic/orion/), 2026, made for foot orthotics.

## How the 45 degree layout works

- The gantry that carries the nozzle is tilted over the belt, [usually by 45 degrees](https://www.orcaslicer.com/wiki/guides/belt_printing). Each layer is a slanted slice that starts on the belt.
- The belt takes the place of one axis. In the usual G-code it is Z, and the height up the tilted gantry is Y. The belt never has to stop at an end, so length has no limit.
- Width and height are still limited by the gantry.
- Overhangs that point along the belt can print without support, because each layer rests on the one before. An overhang at the leading end of a part [still needs support](https://www.orcaslicer.com/wiki/guides/belt_printing).

An ordinary slicer cannot do this by itself. It must slice tilted layers and then move the coordinates to suit the machine.

## Slicers

- Scripts that change the G-code of an ordinary slicer: Steele's [G-Code Shifter](https://archive.org/details/thingiverse-2358314) and [Zechy Coyte-King's version](https://github.com/zechyc/Tilted-Bed-Conveyor) ([our copy](https://github.com/printermuseum/Tilted-Bed-Conveyor)).
- [Blackbelt Cura](https://github.com/PodoPrinter/Cura) ([our copy](https://github.com/printermuseum/BlackBelt-Cura)), a changed Cura 3.6. In 2019 it was the only slicer the White Knight's designer [knew of](https://3ddistributed.com/mrrf-2019/white-knight-3d-printer/).
- CrealityBelt for the CR-30, [built from Cura 3.6.0](https://www.tomshardware.com/reviews/creality-cr-30-3d-printer).
- [BeltEngine](https://github.com/Autodrop3d/BeltEngine) ([our copy](https://github.com/printermuseum/BeltEngine)), a command line slicer, and [BeltPrinterSlicing](https://github.com/tokoshie3d/BeltPrinterSlicing) ([our copy](https://github.com/printermuseum/BeltPrinterSlicing)), a plugin for Cura.
- [OrcaSlicer](https://www.orcaslicer.com/wiki/guides/belt_printing), with belt support since [version 2.5.0](https://github.com/OrcaSlicer/OrcaSlicer/releases/tag/v2.5.0) in 2026, and forks such as [ShidaoSlicer](https://github.com/tommasobbianchi/ShidaoSlicer) ([our copy](https://github.com/printermuseum/ShidaoSlicer)).

More on each is on the [slicers page](https://printermuseum.xyz/software/slicers/).

## Known problems

- **First layer.** Every slanted layer touches the belt along a thin line, so the "first layer" runs through [the whole print](https://www.orcaslicer.com/wiki/guides/belt_printing). It needs slow printing and a good first bead, a CR-30 [review found](https://www.tomshardware.com/reviews/creality-cr-30-3d-printer).
- **Belt material.** Builders have tried Kapton-coated paper ([Steele](https://hackaday.com/2017/03/25/mrrf-17-the-infinite-build-volume-printer/)), stainless steel covered in Kapton tape ([Coyte-King](https://archive.org/details/thingiverse-2975635)) and polyester, Kapton and PEI films, some of which [split after hours of use](https://github.com/paenian/PrintShift) ([our copy](https://github.com/printermuseum/PrintShift)).
- **Adhesion and warping.** A belt may [not hold parts well](https://github.com/zhangvicto/Hot-Belty) ([our copy](https://github.com/printermuseum/Hot-Belty)), and early platform work ran into [warping, lifting and weight](https://github.com/printermuseum/reprap-wiki/blob/main/pages/Exquisite_Automated_Build_Platform.md).
- **Tracking and tension.** A belt can [wander sideways](https://archive.org/details/thingiverse-6938) and needs a way to be [tensioned](https://hackaday.com/2017/03/25/mrrf-17-the-infinite-build-volume-printer/).
- **Long parts.** A part that leaves the belt needs holding up. Creality [sells rollers](https://www.tomshardware.com/reviews/creality-cr-30-3d-printer) for this.
