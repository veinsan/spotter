---
version: alpha
name: SPOTTER Classroom Demo
description: Exam proctor assistant demo in the style of Team KOICA's final deck. A daylight exam hall seen through the system's eyes, navy ink and amber on a light blue-gray page, with red reserved for flagged people and seconds.
colors:
  primary: "#293782"
  primary-hover: "#1E2A55"
  accent: "#FCA80A"
  accent-ink: "#8A5A00"
  flag: "#E4572E"
  flag-ink: "#B93A17"
  below-threshold: "#9DB4E8"
  background: "#F4F6FB"
  surface: "#FFFFFF"
  sunken: "#EAEEF7"
  border: "rgba(30, 42, 85, 0.10)"
  divider: "rgba(30, 42, 85, 0.06)"
  text: "#1E2A55"
  text-secondary: "#4A5478"
  text-muted: "#66708F"
  axis: "#5A6380"
  review-bg: "#FFF1D6"
  review-text: "#8A5A00"
  on-primary: "#FFFFFF"
typography:
  display:
    fontFamily: Poppins
    fontSize: clamp(36px, 4.4vw, 60px)
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: -0.025em
  section-title:
    fontFamily: Poppins
    fontSize: clamp(28px, 3vw, 40px)
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.02em
  page-title:
    fontFamily: Poppins
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.2
  heading:
    fontFamily: Poppins
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
  lead:
    fontFamily: Poppins
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: Poppins
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: Poppins
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
  caption:
    fontFamily: Poppins
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
  micro:
    fontFamily: Poppins
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
rounded:
  bar: 4px
  tag: 6px
  control: 10px
  panel: 12px
  card: 16px
spacing:
  "1": 4px
  "2": 8px
  "3": 12px
  "4": 16px
  "5": 24px
  "6": 32px
  "7": 48px
  "8": 64px
  "9": 96px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: 10px 18px
    height: 44px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: transparent
    textColor: "{colors.text}"
    borderColor: "{colors.border}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: 10px 18px
  topbar:
    backgroundColor: "rgba(244, 246, 251, 0.88)"
    borderColor: "{colors.divider}"
    height: 64px
  panel:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.border}"
    rounded: "{rounded.card}"
    padding: 24px
  stat:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.panel}"
    padding: 12px 16px
  review-badge:
    backgroundColor: "{colors.review-bg}"
    textColor: "{colors.review-text}"
    typography: "{typography.micro}"
    rounded: "{rounded.tag}"
    padding: 2px 8px
  person-box-normal:
    strokeColor: "{colors.below-threshold}"
    strokeWidth: 2px
  person-box-flag:
    strokeColor: "{colors.flag}"
    strokeWidth: 2px
  person-box-label:
    strokeColor: "{colors.primary}"
    strokeWidth: 2px
  person-box-selected:
    strokeWidth: 4px
  strip-cell-below:
    backgroundColor: "{colors.below-threshold}"
    opacity: 0.18 to 1.0 by P(cheat) / threshold
    rounded: 3px
  strip-cell-flag:
    backgroundColor: "{colors.flag}"
  current-second:
    outlineColor: "{colors.accent}"
  timeline-bar-flag:
    backgroundColor: "{colors.flag}"
    rounded: "{rounded.bar}"
  timeline-bar-below:
    backgroundColor: "{colors.below-threshold}"
    rounded: "{rounded.bar}"
  threshold-line:
    strokeColor: "{colors.text-secondary}"
    strokeWidth: 1.5px
    strokeDasharray: 5 5
---

## Overview

A daylight exam hall seen the way SPOTTER sees it: every person boxed and numbered, each second scored, one person turning red only after two seconds above the threshold. The site is a landing page that leads to one monitoring page, the structure the owner asked for after SafeTrip. Chrome stays quiet (navy ink, hairlines, light blue-gray ground) so the two moments carry the color: the 3D hall in the hero and the per-person score rows.

Judges watch it on a projector in a lit room and proctors would use it at a desk in daylight, so the site is light.

## Colors

- `{colors.primary}` for primary buttons, links, the logo brackets, focus rings, and the switch when on. `{colors.primary-hover}` for the primary button's hover.
- `{colors.accent}` for the logo's dot and the current second (strip outline and timeline band). It never marks a status. `{colors.accent-ink}` where amber has to be text.
- `{colors.flag}` for flagged person boxes, strip cells and timeline bars in a flagged second. `{colors.flag-ink}` for flagged numbers set as text and for the fill of flagged box tags, so their white text keeps 4.5:1 (white on `{colors.flag}` is only 3.7:1). Never on buttons, headings, or decoration.
- `{colors.below-threshold}` for person boxes, tags (with `{colors.text}` on them), strip cells, and timeline bars under the threshold. Strip cells scale its opacity with P(cheat) divided by the threshold.
- `{colors.background}` for the page and the topbar, `{colors.surface}` for panels and the alternate sections, `{colors.sunken}` for empty strip cells and the switch track, `{colors.border}` and `{colors.divider}` for hairlines.
- `{colors.text}`, `{colors.text-secondary}`, `{colors.text-muted}` are the three text roles; `{colors.axis}` for chart ticks.
- `{colors.review-bg}` and `{colors.review-text}` for the "Perlu dicek" badge; `{colors.review-text}` alone for the review note under results.
- The 3D hall uses its own material colors from the same world: white desk tops, navy desk panels (`#1B2556`) and chairs (`#243066`), pale floor and tiers, muted shirt tones. Its boxes and tags use the person-box tokens.

## Typography

Poppins only, weights 400, 500, and 600, loaded with `next/font/google`. `display` for the landing h1, `section-title` for landing section headings, `page-title` for the monitoring h1, `heading` for panel and stage titles, `lead` under the hero headline, `body` for running text, `label` for buttons and fields, `caption` for helper text and stat labels, `micro` for badges and box tags. Numbers use tabular figures. P(cheat) has two decimals and a decimal point. Sentence case everywhere.

## Layout

Content sits in a 1280 px wrap with 32 px gutters (24 px under 1080 px, 20 px under 640 px). The topbar is 64 px, sticky, solid page color with a hairline below (no blur), with the logo on the left and the links plus one primary button on the right.

Landing, one section per screen at 1440 x 900:

```text
+--------------------------------------------------------------------------+
| [] SPOTTER                     Skor per orang  Cara kerja  Batas  [Buka] |
+--------------------------+-----------------------------------------------+
| Asisten pengawas untuk   |   3D exam hall, 3 tiers x 4 seats, a box and  |
| video ruang ujian        |   tag on every person, #6 turns red after 2 s |
| lead, [Buka monitoring]  |                                               |
| [Lihat cara kerja]       |                                               |
| fact line: AUC 0.954     |                                               |
+--------------------------+-----------------------------------------------+
| Satu baris untuk setiap orang      | frame with boxes | rows #1..#n      |
| Dari rekaman kelas ke skor         | frame | 3 crops | person timeline   |
| Yang belum bisa dijamin            | 4 numbers with handoff sources       |
| Lihat 3 ruang ujian ...                                   [Buka]        |
+--------------------------------------------------------------------------+
```

Monitoring, app proportions: the video, the person rows, and the selected person's timeline on the left; the recordings, the current second's stats, and the people table in a 360 px column on the right. Under 1080 px everything stacks in reading order.

## Elevation & Depth

Flat surfaces separated by hairlines. The only shadow is the switch knob's 1 px. The 3D hall has real light and soft shadows and fades into the page with a mask instead of ending at a hard edge.

## Shapes

`{rounded.bar}` for timeline bars, 3 px for strip cells and box tags, `{rounded.tag}` for badges, `{rounded.control}` for buttons and inputs, `{rounded.panel}` for thumbnails and the video, `{rounded.card}` for panels and frames. Chips and the switch are pills.

## Components

- Person boxes are drawn the same way in all three places: a 2 px stroke with a filled tag `#id score` above it. On video they are drawn on a canvas (`VideoOverlay`), in the hero they are DOM boxes placed by projecting each 3D person's bounds (`RoomScene`), and in the pipeline figure they are rendered into the image.
- Person rows (`PersonStrips`): track number, one cell per second, max P(cheat). The current second has an amber outline; on monitoring a row is a button that selects the person.
- The timeline (`TrackTimeline`): one bar per second, height P(cheat), dashed threshold line labeled "ambang 0.32" to its right, an amber band behind the current second; clicking a second seeks the video on monitoring.
- Recording cards: 16:9 thumbnail, name, detail, and "n orang, m perlu dicek"; `aria-pressed` marks the open recording.
- The clip stats (tracked people, flagged people in `{colors.flag-ink}`, duration) are plain figures over a hairline inside the recordings panel, never tiles: no box inside a panel. No sparklines or icons.
- The review note "Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas." sits under every result and in the footer.
- Icons: the logo mark was generated with Figma AI (file "SPOTTER web elements") and redrawn in `web/components/Icons.tsx`; the arrow is a 1.5 px line. The three pipeline step icons from the same file were dropped on 2026-12-19: they repeated the stage headings and the real figures under them.

## Motion

Content is visible on load; nothing enters or animates on scroll. The 3D hall loops every 12 s (one person looks under the desk, the score rises, the box turns red after 2 s, back to normal after 3 s below) from a fixed camera, pauses when off screen, in a hidden tab, or with its "Jeda animasi" button, and holds a still frame with the red box under reduced motion (the button is hidden then). Hovers change color or background in 160 ms, picture zooms and box colors take 240 ms; buttons press to 0.98; the arrow in a button moves 2 px.

## Do's and Don'ts

- **Do** declare every token in `web/app/globals.css` as a CSS variable with the same name, and change `docs/DESIGN.md` first.
- **Do** show P(cheat) and the threshold wherever a flag appears, and say "Perlu dicek" or "Ditandai". **Don't** write "Curang" or "Pelaku" about a person.
- **Don't** put a kicker or eyebrow above a heading, number sections, or line up same-size icon cards as a page structure.
- **Don't** use colors outside the palette, gradients on surfaces, gradient text, glows, blur or glass, emoji, card shadows, dots that are not a live status, or effects that follow the cursor.
- **Do** give every control outside running text a 44 px tap target (person rows grow to 44 px on touch screens).
- **Don't** caption pictures; the ExamCheat, YOLO26, and V-JEPA 2 credits live in one footer line.
