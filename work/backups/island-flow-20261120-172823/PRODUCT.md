 # StudyQuest

Russian educational browser game for a school IT-class project, desktop and phone.
Four subjects: Mathematics, Physics, Russian, Informatics. Five different lessons per subject, 20 total.
Each lesson has three material paragraphs, a worked example, three checked practice questions and independent homework with a self-check solution.
All practice questions must be correct before completion. Mistakes can be corrected and checked again.
Difficulty awards 20 / 35 / 50 / 70 XP, only on first completion. Level thresholds start at 100 XP and increase by 50 each level.
Repeating a lesson counts toward daily activity once per lesson/day, but gives no duplicate XP.
Three daily goals rotate by local calendar date and award 3 / 4 / 5 stars automatically, once per goal/day.
Stars buy three sequential cosmetic upgrades per island (3 / 6 / 10 stars): garden, flags, beacon. Upgrades are persistent and visible on the map.
Separate Homework and Upgrade World navigation. Homework is free text, autosaved, with explicit self-assessment; it is not automatically graded.
State is saved in localStorage under studyquest-game-v1. Storage failures are shown to the learner.
Technical stack: plain HTML/CSS, courses.js, game.js, main.js and animations.js; local GSAP and Nunito Sans. No backend or accounts.
Pinned palette: sky #DFF3FF, green islands, emerald #246B45, navy #193B56, cream #FFF8E8, restrained gold #D6A43B.
