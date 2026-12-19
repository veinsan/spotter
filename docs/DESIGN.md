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
  check-row:
    cropSize: 48px x 60px
    cropBorder: 2px "{colors.flag}"
    durationColor: "{colors.flag-ink}"
    divider: "{colors.divider}"
  person-box-normal:
    strokeColor: "{colors.below-threshold}"
    strokeWidth: 2px
  person-box-flag:
    strokeColor: "{colors.flag}"
    strokeWidth: 3px
  person-box-label:
    strokeColor: "{colors.primary}"
    strokeWidth: 2px
  person-box-selected:
    strokeWidth: 4px
  history-track:
    backgroundColor: "{colors.sunken}"
    rounded: 4px
    height: 20px
  history-seen:
    backgroundColor: "{colors.below-threshold}"
    opacity: 0.65
  history-flag:
    backgroundColor: "{colors.flag}"
  history-now:
    backgroundColor: "{colors.text}"
    width: 2px
  current-second:
    backgroundColor: "{colors.accent}"
    opacity: 0.22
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

- `{colors.primary}` for primary buttons, links, the logo tile, focus rings, and the open recording tab. `{colors.primary-hover}` for the primary button's hover.
- `{colors.accent}` for the logo's lens, the current second's band in the timeline, and the selected person's row (at 16% opacity). It never marks a status. `{colors.accent-ink}` where amber has to be text.
- `{colors.flag}` for flagged person boxes, the crop frames in the Perlu dicek list, and history segments and timeline bars in a flagged second. `{colors.flag-ink}` for flagged numbers set as text and for the fill of flagged box tags, so their white text keeps 4.5:1 (white on `{colors.flag}` is only 3.7:1). Never on buttons, headings, or decoration.
- `{colors.below-threshold}` for person boxes, tags (with `{colors.text}` on them), history segments where a person is seen but not flagged (at 65%), and timeline bars under the threshold. One flat tint, never graded by score: a graded grid was hard to read.
- `{colors.background}` for the page and the topbar, `{colors.surface}` for panels and the alternate sections, `{colors.sunken}` for the history track where a person is out of view, `{colors.border}` and `{colors.divider}` for hairlines.
- `{colors.text}`, `{colors.text-secondary}`, `{colors.text-muted}` are the three text roles; `{colors.axis}` for chart ticks.
- `{colors.review-text}` for the review note under results.
- The 3D hall uses its own material colors from the same world: white desk tops, navy desk panels (`#1B2556`) and chairs (`#243066`), pale floor and tiers, muted shirt tones. Its boxes and tags use the person-box tokens.

## Typography

Poppins only, weights 400, 500, and 600, loaded with `next/font/google`. `display` for the landing h1, `section-title` for landing section headings, `page-title` for the monitoring h1, `heading` for panel and stage titles, `lead` under the hero headline, `body` for running text, `label` for buttons and fields, `caption` for helper text and the summary line, `micro` for box tags. Numbers use tabular figures. P(cheat) has two decimals and a decimal point. Sentence case everywhere.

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
+--------------------------+-----------------------------------------------+
| Kapan setiap orang ditandai        | frame with boxes | history rows     |
| Dari rekaman kelas ke skor         | three equal 3:2 frames: pose, crops, |
|                                    | timeline                             |
| Yang belum bisa dijamin            | 4 numbers with handoff sources       |
| Lihat 3 ruang ujian ...                                   [Buka]        |
+--------------------------------------------------------------------------+
```

Monitoring follows a proctor's order of questions: who to check now, then the room, then the history.

```text
+--------------------------------------------------------------------------+
| Monitoring ruang ujian, a summary of what to do           [Upload video] |
| (upload panel, when open)                                                |
| [Ruang V2] [Ruang V3] [Ruang V4] [Hasil upload]                          |
+---------------------------------------------+----------------------------+
| video with boxes, #id tags only             | Perlu dicek sekarang  n/m  |
| name · detail; counts; review note          | crop  Orang #2  14 detik   |
| Riwayat per orang: legend, one row each     |       behavior             |
| Orang #2: per-second timeline, JSON         | ... rule line              |
+---------------------------------------------+----------------------------+
```

The right column is 380 px and sticky, so the list stays in view while the history scrolls; its list keeps the height of the recording's longest list, so nothing moves as people join or leave it. Under 1080 px the order is video, list, summary, history, timeline.

## Elevation & Depth

Flat surfaces separated by hairlines, with no shadows. The 3D hall has real light and soft shadows and fades into the page with a mask instead of ending at a hard edge.

## Shapes

`{rounded.bar}` for timeline bars and history tracks, 3 px for box tags, `{rounded.tag}` for history rows, `{rounded.control}` for buttons, tabs, and inputs, `{rounded.panel}` for list rows, crops, and the video, `{rounded.card}` for panels and frames. Chips on the label page are pills.

## Components

- Person boxes on video (`VideoOverlay`): a 2 px light blue stroke, 3 px red once flagged, 4 px for the selected person, with a filled `#id` tag; no score, because numbers that change every second cannot be read while the video plays. Boxes follow the drawn picture inside the frame, so portrait and 4:3 uploads line up. In the hero (`RoomScene`) the tags keep `#id score`, since the illustration is about the score rising; the pipeline figure is rendered with scores too.
- Perlu dicek list (`CheckList`): one row per person flagged at the current second, longest-flagged first so the order holds still, split by hairlines (never cards inside the panel). A row shows a 4:5 crop of the person from the frame on screen in a red frame, "Orang #id", the commonest cheat behavior of the flagged stretch (else "Skor curang tinggi"), and how long they have been flagged. A row selects the person. A rule line under the list explains when people join and leave it.
- History rows (`PersonStrips`): one row per person over the whole recording, most flagged first: red where flagged, light blue where seen, empty where out of view, and the flagged total on the right. A legend sits above, seconds below, and a navy line marks the current second on monitoring. On monitoring a row is a button that selects the person.
- The timeline (`TrackTimeline`): one bar per second, height P(cheat), red while flagged, dashed threshold line labeled "threshold 0.32" to its right, an amber band behind the current second, tick labels at least 24 px apart; clicking a second seeks the video on monitoring.
- Recording tabs: one button per sample and one for the processed upload; `aria-pressed` marks the open one.
- Summary under the video: name and detail, a legend for the box colors and the number on each box, then the counts as one plain sentence.
- Panel subtitles: one line under every panel title on what the panel shows and how to read it.
- Upload panel (`UploadPanel`): server status (no link, unreachable, or ready with its host), then file, access code, and model when more than one is installed; size and length are checked in the browser against the server's limits before the upload; while a job runs it shows the stage, a progress bar, and the time left from the pace of the finished seconds.
- The review note "Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas." sits under every result and in the footer.
- Logo (`LogoMark` in `web/components/Icons.tsx`, the same drawing in `web/public/icon.svg`): a white CCTV camera on a wall arm inside a 30 px navy tile with an 8 px radius, its lens amber, beside the SPOTTER wordmark. Drawn for SPOTTER on 2026-12-20 after the owner asked for a CCTV mark in the tile style of SafeTrip; it replaced the Figma AI viewfinder mark. The arrow is a 1.5 px line.

## Motion

Content is visible on load; nothing enters or animates on scroll. The 3D hall loops every 12 s (one person looks under the desk, the score rises, the box turns red after 2 s, back to normal after 3 s below) from a fixed camera, pauses when off screen, in a hidden tab, or with its "Jeda animasi" button, and holds a still frame with the red box under reduced motion (the button is hidden then). Hovers change color or background in 160 ms, picture zooms and box colors take 240 ms; buttons press to 0.98; the arrow in a button moves 2 px.

## Do's and Don'ts

- **Do** declare every token in `web/app/globals.css` as a CSS variable with the same name, and change `docs/DESIGN.md` first.
- **Do** explain the flag rule (threshold and seconds) next to every list of flagged people, keep P(cheat) in the person's timeline, and say "Perlu dicek" or "Ditandai". **Don't** write "Curang" or "Pelaku" about a person, and don't put numbers that change every second on the video.
- **Don't** put a kicker or eyebrow above a heading, number sections, or line up same-size icon cards as a page structure.
- **Don't** use colors outside the palette, gradients on surfaces, gradient text, glows, blur or glass, emoji, card shadows, dots that are not a live status, or effects that follow the cursor.
- **Do** give every control outside running text a 44 px tap target (history rows grow to 44 px on touch screens).
- **Do** write UI text as if teaching someone new, in the tone of dsco-beige.vercel.app that the owner pointed to: a summary sentence that says what SPOTTER read and what to do next, a one-line subtitle under every panel title, legends for colors, plain Indonesian verbs, and technical terms kept in English (threshold, tracker, crop, frame, person-second, option 1, upload) instead of forced translations such as "ambang" or "pelacak". No "X, bukan Y" contrasts or balanced slogans.
- **Don't** caption pictures; the ExamCheat, YOLO26, and V-JEPA 2 credits live in one footer line.
