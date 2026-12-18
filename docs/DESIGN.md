---
version: alpha
name: SPOTTER Classroom Demo
description: Exam proctor assistant demo in the style of Team KOICA's final deck. Navy and amber on a light blue-gray page, with red reserved for flagged people and seconds.
colors:
  primary: "#293782"
  primary-hover: "#1E2A55"
  accent: "#FCA80A"
  flag: "#E4572E"
  below-threshold: "#9DB4E8"
  background: "#F4F6FB"
  surface: "#FFFFFF"
  border: "#E3E7F2"
  divider: "#EEF1F7"
  text: "#1E2A55"
  text-secondary: "#4A5478"
  text-muted: "#7A84A6"
  axis: "#5A6380"
  review-bg: "#FFF1D6"
  review-text: "#9A6300"
  on-primary: "#FFFFFF"
typography:
  page-title:
    fontFamily: Poppins
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.25
  heading:
    fontFamily: Poppins
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
  logo:
    fontFamily: Poppins
    fontSize: 22px
    fontWeight: 800
    lineHeight: 1.2
  kpi:
    fontFamily: Poppins
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: Poppins
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Poppins
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
  caption:
    fontFamily: Poppins
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
  micro:
    fontFamily: Poppins
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.4
rounded:
  bar: 4px
  tag: 6px
  control: 8px
  nav: 10px
  panel: 12px
  card: 14px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 22px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: 8px 14px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    borderColor: "{colors.border}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: 8px 14px
  nav-item:
    textColor: "{colors.text-secondary}"
    typography: "{typography.body}"
    rounded: "{rounded.nav}"
    padding: 10px 12px
  nav-item-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  card:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.border}"
    rounded: "{rounded.card}"
    padding: 14px
  kpi-card:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.border}"
    rounded: "{rounded.panel}"
    padding: 10px 12px
    valueTypography: "{typography.kpi}"
  chip:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.border}"
    textColor: "{colors.text}"
    typography: "{typography.caption}"
    rounded: "{rounded.control}"
    padding: 7px 12px
  review-badge:
    backgroundColor: "{colors.review-bg}"
    textColor: "{colors.review-text}"
    typography: "{typography.micro}"
    rounded: "{rounded.tag}"
    padding: 3px 8px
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
  timeline-bar-flag:
    backgroundColor: "{colors.flag}"
    rounded: "{rounded.bar}"
  timeline-bar-below:
    backgroundColor: "{colors.below-threshold}"
    rounded: "{rounded.bar}"
  threshold-line:
    strokeColor: "{colors.primary}"
    strokeWidth: 2px
    strokeDasharray: 6 5
---

## Overview

The demo is the working version of the SPOTTER dashboard mockup on the deck's MLOps slide (`ppt/build/make_dash.py` in dataslayer), now for a whole classroom: one box per person over the video, a list of people, and one person's timeline. Navy carries navigation and primary actions, amber marks the brand and headline numbers, red marks only people and seconds at or above the threshold, and every surface is light with 1 px borders.

The mockup supplies every value except these proposals, awaiting the owners' confirmation (Q-06): `primary-hover`, the `page-title` style, and the 200 px sidebar width.

## Colors

- `{colors.primary}` for the "SPOT" half of the logo, the active nav item, primary buttons, links, the progress bar, the threshold line, and person boxes on the Label page.
- `{colors.primary-hover}` for the primary button's hover background.
- `{colors.accent}` for the "TER" half of the logo and the headline numbers on Beranda. It never marks a status.
- `{colors.flag}` for flagged person boxes, timeline bars at or above the threshold, flagged counts, and flagged scores in the people table.
- `{colors.below-threshold}` for person boxes and timeline bars under the threshold.
- `{colors.background}` for the page, `{colors.surface}` for cards and the sidebar, `{colors.border}` for card and input borders, and `{colors.divider}` between table rows and behind the selected row.
- `{colors.text}` for main text, `{colors.text-secondary}` for nav items, `{colors.text-muted}` for captions, sources, and helper text, and `{colors.axis}` for timeline tick labels.
- `{colors.review-bg}` and `{colors.review-text}` for the "Perlu dicek" badge.

## Typography

Use Poppins everywhere, loaded with `next/font/google`. Apply `page-title` to the page heading, `heading` to card titles, `logo` to the sidebar logo, `kpi` to numbers in KPI cards, `body` to running text, tables, and nav items, `label` to buttons and form labels, `caption` to helper text, chips, sources, and tick labels, and `micro` to badges. Show P(cheat) with two decimals and a decimal point.

## Layout

From 1024 px wide, a fixed left sidebar (200 px) holds the logo, the subtitle "Asisten pengawas ujian", and three nav items: Beranda, Analisis, and Label. The main area has `{spacing.xl}` padding and `{spacing.lg}` gaps between cards. Analisis and Label use two columns: the video (and the timeline) on the left, the KPIs, the people table, or the label form on the right.

```text
+----------+-----------------------------------------------------------------+
| SPOTTER  | Analisis                                                         |
| Asisten  | Kode akses [****]  Model [Hibrida v]  Video [pilih]  [Analisis]  |
| pengawas +------------------------------------+----------------------------+
|          | +--------------------------------+ | Orang  Ditandai  Detik ms  |
| Beranda  | | video with a box per person:   | |  15       2       15  140  |
| Analisis | | #3 0.81 red, #7 0.12 blue      | +----------------------------+
| Label    | +--------------------------------+ | [Hibrida] [thr 0.32]       |
|          | P(cheat) per detik, orang #3       | [x] Tampilan tenang        |
|          | bars per second, dashed 0.32 line  | Orang di video             |
|          | 0  1  2  3  ...  14                | #3 [Perlu dicek] 0.81 ...  |
|          |                                    | #7 0.12 ...                |
+----------+------------------------------------+----------------------------+
```

Below 1024 px, the sidebar becomes a top bar with the logo and the links, the columns stack, and the page padding drops to `{spacing.lg}`.

## Elevation & Depth

Keep every surface flat and separate surfaces with 1 px `{colors.border}` lines. The mockup uses no shadows.

## Shapes

Use `{rounded.bar}` for timeline bars, `{rounded.tag}` for badges, `{rounded.control}` for buttons, inputs, and chips, `{rounded.nav}` for nav items, `{rounded.panel}` for KPI cards and the video frame, and `{rounded.card}` for cards.

## Components

- `button-primary` appears once per form: "Coba Analisis" on Beranda, "Analisis" to start a job, "Tambah" and "Unduh CSV" on Label. `button-secondary` covers samples, downloads, and range shortcuts.
- `nav-item` and `nav-item-active` build the sidebar; the current page uses `nav-item-active`.
- Person boxes are drawn on a canvas over the video, one per person scored in the current second, with a filled tag `#id score`: `person-box-flag` or `person-box-normal` on Analisis (by the raw flag, or by the calm status when "Tampilan tenang" is on), `person-box-label` on Label, `person-box-selected` for the selected person.
- `kpi-card` shows people tracked, people flagged (in `{colors.flag}`), seconds, and milliseconds per video second.
- `chip` shows the backend, the threshold, and the calm display switch.
- The people table lists each person by maximum score with the current second's score and behavior; flagged people carry a `review-badge` reading "Perlu dicek".
- The timeline is an SVG: one bar per second with height equal to P(cheat), `timeline-bar-flag` or `timeline-bar-below`, the `threshold-line` labeled with its value, and one tick per second (one per 5 seconds above 30 seconds). Clicking a second moves the video there.
- The empty state reads "Belum ada hasil analisis. Unggah video kelas 1 sampai 60 detik atau buka hasil tersimpan."

## Do's and Don'ts

- **Do** declare every token in `web/app/globals.css` as a CSS variable with the same name, and change `docs/DESIGN.md` first.
- **Do** show P(cheat) and the threshold wherever a flag appears.
- **Do** write "Ditandai" and "Perlu dicek". **Don't** write "Curang" or "Pelaku" about a person on Analisis.
- **Don't** use `{colors.flag}` for buttons, headings, or decoration.
- **Don't** use colors outside the palette. Add a token here first when the app needs another color.
- **Don't** use emoji, gradients, or card shadows.
