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

This records the shipped homepage in plain HTML/CSS and vanilla JavaScript. The shipped interface now includes 20 complete lessons, checked practice, persistent XP, daily goals, homework and cosmetic island upgrades.

## Colors

Primary emerald (`green`) marks action; `green-hover` deepens it on hover. Sky is the pinned map canvas. Navy anchors headings and ink carries body text; muted supports secondary copy. Paper warms the first quest, while navigation, progress and routes use distinct pale surfaces.

Subject accents are math purple, physics blue, Russian rose and informatics teal. They identify subjects in icons and interaction borders; the artwork remains green across all four islands. Gold is a restrained supporting token, with darker ochre literals used for small decorative icons. Line defines quiet separators. Do not replace the user's sky or green-island identity with a new theme.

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
- **Island selector:** accessible anchor around artwork and a cream label. One generated raster sprite, `assets/images/archipelago-cs.png`, supplies four independently linked subjects; it was made with the built-in image generator. Each art crop has aspect ratio (1.5) and background size (220% 220%). Hover/focus changes the label border to its subject accent; the arrow shifts (2px). Selecting an island opens its matching planned route and closes the other routes.
- **Progress and goals:** semantic XP bars use scaleX and grow after a passed lesson. XP is earned once per lesson according to difficulty (20/35/50/70). The level threshold starts at 100 and grows by 50. Three rotating daily goals award stars automatically and only once per local day.
- **Routes:** native details/summary lists hold five playable lessons for each of four subjects. Lesson rows name difficulty, estimated study time and first-completion XP. Informatics replaces Natural Sciences.
- **Achievements and guide:** first lesson, first-try success and three-subject exploration unlock real achievements from saved progress. The guide describes material, practice and independent homework.
- **Motion:** animations.js owns GSAP progress interpolation (including level rollover), short trophy entrances, flying reward stars and upgrade feedback. Reduced motion and the saved toggle suppress motion without delaying rewards. Content stays visible if GSAP is unavailable.
- **Motion control:** the visible toggle saves an optional `studyquest-motion` preference locally. Pressed means motion is disabled. Either that choice or system reduced motion disables GSAP and CSS transitions and uses immediate scrolling. The system setting takes precedence; its effect is explained in the control title.
- **Accessibility:** retain the focus-revealed skip link, semantic landmarks/headings, native links/buttons/details and accessible control labels. Decorative SVGs and artwork are hidden from assistive technology. Keyboard focus is a blue (3px) outline offset (5px), and island focus receives the same art response as pointer hover. Do not hide content behind entrance animation.

## Do's and Don'ts

- **Do** retain the pinned sky, green islands, navy/cream/emerald balance and self-hosted rounded typography.
- **Do** keep subject labels, visible animation text, keyboard focus and honest locked states clear on phones.
- **Do** reuse the existing inline stroke icon family and small transform-based motion vocabulary.
- **Do** keep saved XP, stars, homework and achievements consistent with the actual game state. Homework completion is learner self-assessment, not automatic grading.
- **Don't** add a framework migration, looping decorative motion, stronger UI shadows or a different island palette as part of routine extension.

## Learning and world extension

The separate lesson workspace has a readable material card, a worked example, three radio-question fieldsets with explanations, a completion panel and homework at the end. Incomplete or incorrect practice never awards XP. A repeat is allowed for practice and daily goals but not duplicate XP.

Homework uses labelled textareas, drafts, a minimum of 20 characters for a written solution, explicit self-check examples and a completed-work filter. Submission stores a learner completion mark; no claim of automatic free-text grading is made.

World upgrades have three fixed prices (3/6/10 stars). Disabled purchase buttons show missing balance. Garden leaves, flags and a beacon visibly accumulate on map islands. Purchases do not affect curriculum difficulty or XP.

On mobile the five primary navigation links form a fixed bottom bar with visible short labels and full accessible names. Content and toasts leave space above it. The sticky topbar keeps the star wallet visible. XP and goals appear together in the lesson workspace and homepage.

Persistence key: studyquest-game-v1. Date rollover uses the browser local calendar; daily goal types rotate by date. Daily lesson/homework IDs and claimed reward IDs are deduplicated. Invalid save data is normalized; storage exceptions produce a visible warning. Pure model logic lives in game.js and curriculum in courses.js.
