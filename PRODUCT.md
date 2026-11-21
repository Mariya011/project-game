# StudyQuest

Russian educational browser game for a school IT-class project, desktop and phone.
Pinned visual identity: sky #DFF3FF, green illustrated islands, emerald #246B45, navy #193B56, cream #FFF8E8 and restrained gold #D6A43B; local Nunito Sans.

The single world map is the only subject selector. Exactly four islands: Mathematics, Physics, Russian and Informatics. Clicking an island replaces its map area with an island interior containing all five levels. Materials, practice, results, homework, daily extra challenge and decorations render inside that interior. There are no separate lesson pages, repeated four-subject lists or secondary maps. Opening homework, goals or world controls requires an island to have been selected first.

Each level contains three theory paragraphs, a worked example, three checked practice questions and homework with self-check sample. All practice answers must be correct to finish. Mistakes can be corrected. First completion earns 20/35/50/70 XP by difficulty; repeats never duplicate XP. Level thresholds start at 100 and increase by 50.

Three daily goals award 3/4/5 stars once per goal/day: an extra challenge, three distinct correct answers in difficult/expert levels, and a date-rotated homework, first-check accuracy or world upgrade goal. The last goal is frozen for the day; fully upgraded worlds are not assigned an impossible purchase goal. Extra bank: 12 number, text, multiple-choice and ordering challenges; one per subject/day.

Cosmetic upgrades cost 3/6/10 stars for garden, flags and beacon. Purchased decorations persist and are visible on the selected island and world map. Homework uses free text, autosaving and learner self-assessment, not automatic grading. The Homework button is created only inside a selected island, with a subject-specific pending count; it is absent from map and global navigation.

Technical stack: plain HTML/CSS, courses.js, challenges.js, game.js, main.js, animations.js; locally hosted GSAP and fonts. No framework migration, backend or accounts. State retains localStorage key studyquest-game-v1 and migrates prior learning, stars, decorations and homework. Storage errors are visible.

Motion includes gently floating map islands, drifting clouds and a moving route, hover/focus feedback, island/lesson entrances, button/answer feedback, animated daily-goal bars and result rewards. Ambient motion pauses when offscreen or the tab is hidden. GSAP contexts are reverted on view changes to prevent accumulating loops. There is no animation switch or slider. OS reduced-motion preference is respected. Learning remains functional without GSAP.
