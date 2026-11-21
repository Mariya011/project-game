---
name: StudyQuest
description: A calm illustrated archipelago for choosing a school subject.
colors:
  sky: "#DFF3FF"
  paper: "#FFF8E8"
  navy: "#193B56"
  ink: "#243746"
  muted: "#526975"
  green: "#246B45"
  green-hover: "#195235"
  gold: "#D6A43B"
  line: "#C9DDE5"
  math: "#7862B3"
  physics: "#397DB7"
  russian: "#A34F61"
  science: "#2D8C80"
  page: "#EDF6FA"
  navigation: "#FBFCF6"
  progress: "#F9FCFD"
  routes: "#FBFDFD"
  island-label: "#FFFDF2"
  white: "#FFFFFF"
typography:
  display:
    fontFamily: "Nunito Sans, sans-serif"
    fontSize: "clamp(27px, 2.55vw, 39px)"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Nunito Sans, sans-serif"
    fontSize: "25px"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Nunito Sans, sans-serif"
    fontSize: "16px"
    fontWeight: 800
    lineHeight: 1.25
  body:
    fontFamily: "Nunito Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Nunito Sans, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.6
rounded:
  small: "8px"
  icon: "9px"
  control: "10px"
  panel: "16px"
  map: "20px"
spacing:
  space-1: "8px"
  space-2: "16px"
  space-3: "24px"
  space-4: "32px"
  space-5: "48px"
components:
  button-primary:
    backgroundColor: "{colors.green}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "12px 15px"
  button-primary-hover:
    backgroundColor: "{colors.green-hover}"
  map:
    backgroundColor: "{colors.sky}"
    rounded: "{rounded.map}"
  progress:
    backgroundColor: "{colors.progress}"
    rounded: "{rounded.panel}"
    padding: "23px"
  quest:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.panel}"
    padding: "24px"
  route-list:
    backgroundColor: "{colors.routes}"
    rounded: "{rounded.panel}"
    padding: "0 25px"
---

# Design System: StudyQuest

## Overview

**Creative North Star: “Острова знаний” — Islands of Knowledge.**

A Russian educational game interface with green floating islands, a sky canvas, quiet cream surfaces and rounded, confident type. The illustrated world invites exploration; clear labels and compact supporting information keep it usable as a dashboard.

This records the shipped homepage in plain HTML/CSS and vanilla JavaScript. Lessons, XP earning and achievement unlocking are future work. The current interface displays initial progress and planned topics only.

## Colors

Primary emerald (`green`) marks action; `green-hover` deepens it on hover. Sky is the pinned map canvas. Navy anchors headings and ink carries body text; muted supports secondary copy. Paper warms the first quest, while navigation, progress and routes use distinct pale surfaces.

Subject accents are math purple, physics blue, Russian rose and science teal. They identify subjects in icons and interaction borders; the artwork remains green across all four islands. Gold is a restrained supporting token, with darker ochre literals used for small decorative icons. Line defines quiet separators. Do not replace the user's sky or green-island identity with a new theme.

## Typography

Use self-hosted **Nunito Sans**, with `sans-serif` fallback. Local weights are (400, 500, 600, 700, 800); font synthesis is disabled. Headings use balanced wrapping and compact line height. Body copy is sentence case; numbers in XP and lesson indices use tabular figures.

The frontmatter records the desktop display, section heading, title, body and common label roles. Section headings become (23px) at widths up to (1250px), then (24px) up to (760px). The main heading becomes (30px) up to (760px) and (28px) up to (430px). Quest headings are (22px), then (20px) and (19px) in the corresponding narrower layouts. Supporting text spans (12–14px); preserve the shipped (12px) visible-text floor.

## Layout

Desktop uses fixed left navigation (218px), a topbar (89px minimum), and centered main content (1600px maximum including padding). Main gutters are (40px), with top padding (32px). The primary grid has a flexible map and a (256px) right rail separated by (24px). The map is a two-column island grid; the rail contains progress, quest and a small tip. Routes, future achievements and the guide follow with (48px) section spacing. Routes are compact expanding rows; achievements and guide use three columns.

- At **1600px and above**, map art grows to (420px maximum), map side padding becomes (45px), row gap (25px), and map minimum height (680px).
- At **1250px and below**, navigation narrows to (188px), content gutters become (28px), and the right rail is (226px) with an (18px) gap. The world-count badge hides.
- At **1050px and below**, map and rail stack; progress and quest share two columns. The rail tip hides, map content caps at (750px), and guide steps stack vertically.
- At **760px and below**, navigation becomes a normal-flow header with horizontal links; the sidebar bottom content hides. Gutters become (20px), topbar minimum (64px), player name hides, and the map bleeds to the viewport edges with square corners. Achievements stack; section spacing is (36px).
- At **430px and below**, progress and quest stack, island arrows and topic counts hide, and navigation spacing tightens. Keep the visible **Анимация** label beside the toggle at compact widths.

Responsive checks supplied with this handoff covered (1440, 1024, 768, 390px): no horizontal overflow and no visible text below (12 CSS px). These are verification widths, not additional breakpoints.

## Elevation & Depth

UI surfaces use tonal separation and thin borders, without CSS box shadows. Depth belongs to the island illustration and subtle sky glow. The map's dotted travel path and quiet static clouds support the setting without competing with labels. Hover lift uses transforms rather than an added shadow.

## Shapes

Use softly curved panels, smaller rounded labels and circular rank/achievement emblems. The frontmatter captures the repeated corner scale. Subject badges are square with rounded corners. Navigation and buttons share control corners; mobile removes only the outer map rounding. Icons use one inline SVG stroke vocabulary: typically (22px), no fill, rounded caps/joins and stroke width (1.7).

## Components

- **Navigation:** full-width links, desktop minimum height (48px), compact minimum (44px). Pale green selected state, emerald hover, and a desktop active dot. Hash navigation updates `aria-current="location"`; it reflects the hash, not scroll position.
- **Primary action:** emerald with white text, bold (12px) label and arrow, minimum height (46px). Hover darkens and lifts (2px); active presses down (1px). The first quest links back to choosing an island.
- **Island selector:** accessible anchor around artwork and a cream label. One generated raster sprite, `assets/images/archipelago-v2.png`, supplies four independently linked subjects; it was made with the built-in image generator. Each art crop has aspect ratio (1.5) and background size (220% 220%). Hover/focus changes the label border to its subject accent; the arrow shifts (2px). Selecting an island opens its matching planned route and closes the other routes.
- **Progress and quest:** quiet pale and cream panels. Progress is a genuine semantic progressbar showing initial (0 / 100 XP), with an empty fill. It is not an XP engine. The quest is an invitation to select a subject, not a completed task system.
- **Routes:** native `details`/`summary` rows with a subject badge, topic count, chevron and planned topic rows. Opening rotates the chevron (90deg); target navigation outlines the selected route. Manual expansion retains native details behavior. Lessons are labeled **Скоро** and are not playable controls.
- **Achievements and guide:** future awards stay visibly locked with a zero count. The three-step guide describes the intended theory/practice/challenge flow; it does not imply those lessons already work.
- **Motion:** locally hosted GSAP (3.15.1) and ScrollTrigger provide one entrance sequence, island hover/focus lift (5px) and one routes-heading entrance. No infinite animation. Entry uses (0.65s, power3.out); island hover uses (0.25s, power2.out), leave (0.3s). CSS state changes are generally (0.18–0.2s). Content is visible without GSAP.
- **Motion control:** the visible toggle saves an optional `studyquest-motion` preference locally. Pressed means motion is disabled. Either that choice or system reduced motion disables GSAP and CSS transitions and uses immediate scrolling. The system setting takes precedence; its effect is explained in the control title.
- **Accessibility:** retain the focus-revealed skip link, semantic landmarks/headings, native links/buttons/details and accessible control labels. Decorative SVGs and artwork are hidden from assistive technology. Keyboard focus is a blue (3px) outline offset (5px), and island focus receives the same art response as pointer hover. Do not hide content behind entrance animation.

## Do's and Don'ts

- **Do** retain the pinned sky, green islands, navy/cream/emerald balance and self-hosted rounded typography.
- **Do** keep subject labels, visible animation text, keyboard focus and honest locked states clear on phones.
- **Do** reuse the existing inline stroke icon family and small transform-based motion vocabulary.
- **Don't** document or depict playable lessons, earned XP or unlocked awards until implemented.
- **Don't** add a framework migration, looping decorative motion, stronger UI shadows or a different island palette as part of routine extension.
