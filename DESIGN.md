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
  daily-goals:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.panel}"
    padding: "24px"
  lesson-surface:
    backgroundColor: "{colors.routes}"
    rounded: "{rounded.panel}"
    padding: "22px"
---
# StudyQuest design system

The established “Острова знаний” world stays: green illustrated islands on a sky canvas, cream goals, emerald actions and navy headings. The interface is an educational workspace in Operate/Read mode. Implementation is plain HTML/CSS and vanilla JavaScript; preserve the existing visual identity and local Nunito Sans.

## Structure

One map contains four subject anchors, each exactly once. Clicking one hides the four-island scene and reveals an interior in the same map panel. The interior contains a back-to-map button, subject heading, one selected-island thumbnail, four controls (levels, homework, extra problem, decorations), a five-level list and the active content. Levels never navigate to another page or URL. Subject selection cannot be bypassed by homework, daily-goal buttons or legacy lesson links.

On desktop the interior has a 174px level column and a flexible reading column; the outer right rail keeps XP and daily goals nearby. The rail is sticky and scrollable when needed. At <=1050px it follows the map; at 761–900px the five level choices form a compact two-column list above full-width reading content; at <=760px they stack in one column above content. Three bottom navigation actions remain visible: map, world, achievements. Homework is created only inside the island tabs, with a pending count scoped to that subject; leaving the island removes the button. No repeated subject list, second map, global homework page or four-island shop.

Each level displays theory, example, three practice fieldsets, result and homework at the end. The island’s Homework button focuses the homework heading within the selected island. Unavailable homework explains how to unlock it; drafts autosave. Free text uses explicit learner self-assessment.

## Type, spacing and controls

Use local Nunito Sans with the recorded weights and tokens. Headings have compact tracking, body text is 15px with 1.8 line height, supporting labels retain a 12px floor. Interior padding is 24px; content groups use 20–24px gaps. Keep readable line wrapping, no horizontal overflow, explicit labels and at least 44px interaction targets. Primary controls are emerald; the current level has a pale surface, thin green border and pressed state. Do not introduce a framework or a new palette.

## Challenges and rewards

Extra tasks support text/number answers, checkbox groups and numbered step selects. Errors invite correction, success shows an explanation and disables duplicate submission for that day's task. Three goals track extras, distinct correct hard questions, and one rotating homework/accuracy/decoration goal. A completed goal states its reward and completion in text as well as color.

XP uses semantic progress bars with announced numeric values. Completion animates the existing and result bars, including crossing a level threshold. Reward stars fly toward the wallet. Buying an upgrade decorates only the selected island and its map counterpart. The map’s drift wrappers separate the slow island float from hover scaling, clouds drift, and the dotted route advances. Island and level entrances use short staggered timelines. Buttons, answers, toasts and goal bars respond to actions. ScrollTrigger provides one-time entrances for achievements and the guide. Scoped GSAP contexts revert on view changes; IntersectionObserver and visibilitychange pause ambient loops offscreen/in background tabs. There is no animation toggle or slider. OS reduced motion makes updates immediate, and missing GSAP does not block learning.

## Accessibility and persistence

Retain skip navigation, semantic headings/landmarks, keyboard-operable native controls and visible focus. Decorative art and SVG are hidden from assistive technology. Form errors and results use live status messages. Mobile content and toasts clear the fixed bottom bar. State is normalized from the existing studyquest-game-v1 key without discarding prior XP, homework, stars or island tiers.

## Verification

Automated model tests cover curriculum completeness, migration, XP, four extra-task formats, daily goal rotation/deduplication, purchases and homework. An isolated Edge profile checks the island-only flow, four map subjects, inline five levels, completion, homework persistence, reward particles, decorations, OS reduced motion and responsive layouts. Screenshots accompany the browser report. The actual learner's localStorage is never used for QA.

