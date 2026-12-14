---
version: alpha
name: SPOTTER Demo
description: Exam proctor assistant demo in the style of Team KOICA's final deck. Navy and amber on a light blue-gray page, with red reserved for flagged seconds.
colors:
  primary: "#293782"
  primary-hover: "#1E2A55"
  accent: "#FCA80A"
  flag: "#E4572E"
  below-threshold: "#9DB4E8"
  out-of-scope: "#C9CFDE"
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
  overlay: "#0000008C"
  roi-body: "#2F9E6E"
  roi-hands: "#C2389C"
  roi-head: "#F2B705"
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
  flag-tag:
    backgroundColor: "{colors.flag}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
    padding: 4px 10px
  video-badge:
    backgroundColor: "{colors.overlay}"
    textColor: "{colors.on-primary}"
    typography: "{typography.caption}"
    rounded: "{rounded.tag}"
    padding: 4px 10px
  timeline-bar-flag:
    backgroundColor: "{colors.flag}"
    rounded: "{rounded.bar}"
  timeline-bar-below:
    backgroundColor: "{colors.below-threshold}"
    rounded: "{rounded.bar}"
  timeline-bar-out-of-scope:
    backgroundColor: "{colors.out-of-scope}"
    rounded: "{rounded.bar}"
  threshold-line:
    strokeColor: "{colors.primary}"
    strokeWidth: 2px
    strokeDasharray: 6 5
  alert-row:
    borderColor: "{colors.divider}"
    padding: 8px 0
  roi-box-body:
    strokeColor: "{colors.roi-body}"
    strokeWidth: 3px
  roi-box-hands:
    strokeColor: "{colors.roi-hands}"
    strokeWidth: 3px
  roi-box-head:
    strokeColor: "{colors.roi-head}"
    strokeWidth: 3px
---

## Overview

The demo is the working version of the SPOTTER dashboard mockup on the deck's MLOps slide (`ppt/build/make_dash.py` in dataslayer), so judges recognize it from the presentation. Navy carries navigation and primary actions, amber marks the brand, red marks only seconds at or above the threshold, and every surface is light with 1 px borders.

The mockup supplies every value except these proposals, which await the owners' confirmation (Q-06): `primary-hover`, `out-of-scope`, the three ROI colors, the `page-title` style, and the 200 px sidebar width.

## Colors

- `{colors.primary}` for the "SPOT" half of the logo, the active nav item, primary buttons, links, the progress bar, and the threshold line.
- `{colors.primary-hover}` for the primary button's hover background.
- `{colors.accent}` for the "TER" half of the logo and for key numbers on Beranda. It never marks a status.
- `{colors.flag}` for timeline bars at or above the threshold, the flag tag on the video, and flagged counts.
- `{colors.below-threshold}` for timeline bars under the threshold.
- `{colors.out-of-scope}` for timeline bars of seconds the scope guard rejected.
- `{colors.background}` for the page, `{colors.surface}` for cards and the sidebar, `{colors.border}` for card and chip borders, and `{colors.divider}` between rows in a list.
- `{colors.text}` for main text, `{colors.text-secondary}` for nav items, `{colors.text-muted}` for captions and helper text, and `{colors.axis}` for timeline tick labels.
- `{colors.review-bg}` and `{colors.review-text}` for the "Perlu dicek" badge.
- `{colors.overlay}` behind text placed on the video.
- `{colors.roi-body}`, `{colors.roi-hands}`, and `{colors.roi-head}` for the ROI boxes and the matching occlusion bars. They follow the green, magenta, and yellow boxes of the KOICA notebook's preprocessing figures.

## Typography

Use Poppins everywhere, loaded with `next/font/google`. Apply `page-title` to the page heading, `heading` to card titles, `logo` to the sidebar logo, `kpi` to numbers in KPI cards, `body` to running text and nav items, `label` to buttons and tags, `caption` to helper text, chips, and tick labels, and `micro` to badges. Show P(cheat) with two decimals and a decimal point.

## Layout

From 1024 px wide, a fixed left sidebar (200 px) holds the logo, the subtitle "Asisten pengawas ujian", and two nav items: Beranda and Analisis. The main area has `{spacing.xl}` padding and `{spacing.lg}` gaps between cards. Analisis uses two columns: the video and the timeline on the left, the KPIs, the segment list, and the explanation on the right.

```text
+----------+--------------------------------------------------------------+
| SPOTTER  | Analisis                                                      |
| Asisten  | Prediksi setiap 1 detik. Keputusan akhir di tangan pengawas.  |
| pengawas | [Contoh 1] [Contoh 2] [Unggah video]  Model: SPOTTER          |
|          +---------------------------------+----------------------------+
| Beranda  | +-----------------------------+ | Detik   Ditandai  Di luar  |
| Analisis | | video, ROI boxes when       | |  15        9         1     |
|          | | paused, flag tag on top     | +----------------------------+
|          | +-----------------------------+ | Peringatan                 |
|          | P(cheat) per detik              | Detik 6 sampai 14          |
|          | bars per second, dashed line    | Using Smartwatch           |
|          | at threshold 0.39               | [Perlu dicek]              |
|          | 0  1  2  3  ...  14             +----------------------------+
|          |                                 | Kenapa ditandai? Detik 7   |
|          |                                 | Tangan  -0.42              |
|          |                                 | Badan   -0.09              |
|          |                                 | Kepala  -0.05              |
+----------+---------------------------------+----------------------------+
```

Below 1024 px, the sidebar becomes a top bar with the logo and the two links, the columns stack in the order video, timeline, KPIs, segments, explanation, and the page padding drops to `{spacing.lg}`. Inside cards, use `{spacing.md}` between elements.

## Elevation & Depth

Keep every surface flat and separate surfaces with 1 px `{colors.border}` lines. The mockup uses no shadows. The access-code dialog is the only layer above the page and may use one soft shadow.

## Shapes

Use `{rounded.bar}` for timeline bars, `{rounded.tag}` for tags and badges, `{rounded.control}` for buttons and chips, `{rounded.nav}` for nav items, `{rounded.panel}` for KPI cards and the video frame, and `{rounded.card}` for cards.

## Components

- `button-primary` appears once per view: "Coba Analisis" on Beranda, and "Analisis" to start a job on Analisis. `button-primary-hover` darkens it and keeps the text color.
- `button-secondary` covers the sample clip buttons and "Unggah video".
- `nav-item` and `nav-item-active` build the sidebar; the current page uses `nav-item-active`.
- `card` holds the timeline, the segment list, the explanation, and the model card sections.
- `kpi-card` shows the seconds analyzed, flagged seconds in `{colors.flag}`, out-of-scope seconds, and processing time.
- `chip` shows the model name, the threshold, and the input duration.
- The timeline is an SVG card: one bar per second with height equal to P(cheat), colored by `timeline-bar-flag`, `timeline-bar-below`, or `timeline-bar-out-of-scope`, the `threshold-line` labeled "threshold 0.39", and one tick per second (one per 5 seconds above 30 seconds). Clicking a bar moves the player to that second and selects it.
- `alert-row` lists each flagged segment with its behavior and a `review-badge` reading "Perlu dicek".
- `flag-tag` sits on the paused video for a flagged second, for example "Using Smartwatch, P(cheat) 0.93". `video-badge` shows the second being displayed.
- The explanation card draws the ROIs with `roi-box-body`, `roi-box-hands`, and `roi-box-head` over the paused frame and lists the occlusion drop per crop as bars in the same colors.
- The progress bar reads "Memproses detik 7 dari 15".
- The empty state reads "Belum ada hasil analisis. Pilih contoh atau unggah video 1 sampai 60 detik."

## Do's and Don'ts

- **Do** use token references such as `{colors.flag}` so each value has one source.
- **Do** show P(cheat) and the threshold wherever a label appears.
- **Do** write "Ditandai" and "Perlu dicek". **Don't** write "Curang" or "Pelaku" about a person.
- **Do** show out-of-scope seconds in gray with the reason in words.
- **Do** caption the occlusion bars: "Turunnya P(cheat) saat area ditutup. Ini menunjukkan area yang dipakai model, bukan bukti kecurangan."
- **Don't** use `{colors.flag}` for buttons, headings, or decoration.
- **Don't** use colors outside the palette. Add a token here first when the app needs another color.
- **Don't** use emoji, gradients, or card shadows.
