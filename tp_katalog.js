/* =====================================================================
   Übungskatalog-Abgleich + Optionen zusammengelegt (2026-12-02, 2. Fassung)
   1) Beide Apps (Balance Movement + Sportschule) bekommen denselben vollständigen Übungskatalog: fehlende Übungen
      aus dem Gesamtkatalog KATALOG werden ergänzt (nichts wird umbenannt oder gelöscht).
   2) Positionen + Optionen = eine Liste „Optionen“ inkl. Geräten (BB, KB, DB, LM, Trapbar), je Übung mehrere wählbar
      (gespeichert in item.option, Komma-getrennt; alte item.position wird beim ersten Bearbeiten übernommen).
   Die Umstellung läuft erst nach Bestätigung (Vorschau), einmalig je Bibliothek (Merker DB.__katalogAbgleich).
   Gemeinsame Datei für BM-App und Sportschul-App. Nutzt aus trainingsplan.html: DB, POSITIONS, OPTIONS, saveDB, saveVocab,
   renderPanels, escapeHtml, escapeAttr.
===================================================================== */
(function(){
  const MARK = '__katalogAbgleich';
  // Gesamtkatalog beider Apps (Stand 02.12.2026: BM-Cloud + Sportschule-Server)
  const KATALOG = {"db": {"strength": [{"name": "Goblet Squat", "desc": "3-4x 8-10", "pattern": "Kniedominant"}, {"name": "Goblet Split Squat", "desc": "3x 8-10 per side", "pattern": "Kniedominant"}, {"name": "Front Squat", "desc": "3-4x 6-8", "pattern": "Kniedominant"}, {"name": "Deadlift", "desc": "3-4x 6-8", "pattern": "Hüftdominant"}, {"name": "Chin-Up", "desc": "3x max. reps", "pattern": "Pull"}, {"name": "Bent-Over Row", "desc": "3-4x 8-10", "pattern": "Pull"}, {"name": "TRX Row", "desc": "3x 10-12", "pattern": "Pull"}, {"name": "Cable Row", "desc": "3-4x 10-12", "pattern": "Pull"}, {"name": "Push-Up", "desc": "3x max. reps", "pattern": "Push"}, {"name": "Bench Press", "desc": "3-4x 8-10", "pattern": "Kniedominant"}, {"name": "Overhead Press", "desc": "3-4x 8-10", "pattern": "Push"}, {"name": "Landmine Press", "desc": "3x 8-10 per side", "pattern": "Push"}, {"name": "Back Squat", "desc": "3x 5", "pattern": "Kniedominant"}, {"name": "Fly", "desc": "3x 8", "pattern": "Push"}, {"name": "Landmine Push Press", "desc": "3x 5 per side", "pattern": "Push"}, {"name": "Lunge", "desc": "", "pattern": "Kniedominant"}, {"name": "Face Pull", "desc": "", "pattern": "Pull"}, {"name": "Hip Thrust", "desc": "3x 5", "pattern": "Hüftdominant"}, {"name": "Bent Knee Calf Raise", "desc": "", "pattern": "Kniedominant"}, {"name": "Floating Heel Split Squat", "desc": "", "pattern": "Kniedominant"}, {"name": "Floor Pull-Up", "desc": "3x 6-8", "pattern": "Pull"}, {"name": "Inverted Row", "desc": "3x 8", "pattern": "Pull"}, {"name": "Reverse Fly", "desc": "2x 8-10", "pattern": "Pull"}, {"name": "Landmine Shoulder Press", "desc": "3x 5-8 per side", "pattern": "Push"}, {"name": "Landmine Rotational Push Press", "desc": "2-3x 5 per side", "pattern": "Push"}, {"name": "Tricep Extension", "desc": "2x 10", "pattern": "Push"}, {"name": "Tricep Push-Down", "desc": "2x 10", "pattern": "Push"}, {"name": "Split Squat", "desc": "3-5x 3-5 per side", "pattern": "Kniedominant"}, {"name": "Squat (to Box)", "desc": "3x 5 per side", "pattern": "Kniedominant"}, {"name": "Walking Lunges", "desc": "3x 8 per side", "pattern": "Kniedominant"}, {"name": "Reverse Lunge", "desc": "3x 5 per side", "pattern": "Kniedominant"}, {"name": "Lateral Lunge", "desc": "2-3x 5-8 per side", "pattern": "Kniedominant"}, {"name": "Nordic Hamstring Curl", "desc": "3x 5-6", "pattern": "Hüftdominant"}, {"name": "Resisted Hip Extension", "desc": "2x 10 per side", "pattern": "Hüftdominant"}, {"name": "Hip Extension", "desc": "2x 6 per side", "pattern": "Hüftdominant"}, {"name": "Back Extension", "desc": "2-3x 8-10", "pattern": "Hüftdominant"}, {"name": "Seated Calf Raise", "desc": "2-3x 10-12"}, {"name": "Calf Raise", "desc": "2-3x 6-10 sec"}, {"name": "Wall Toe Raise", "desc": "2x 15-20"}, {"name": "Oscillatory Single Leg Calf Raise", "desc": "2x 12-15 per side"}, {"name": "Elevated Calf Raise", "desc": "2x 8-14 per side"}, {"name": "Resisted Ankle Dorsiflexion", "desc": "2x 15-20 per side"}, {"name": "Resisted Ankle Eversion", "desc": "2x 15 per side"}, {"name": "Partner-Resisted Ankle Inversion/Eversion", "desc": "2x 8-10 per side"}, {"name": "Resisted Hip Internal Rotation", "desc": "2x 10 per side"}, {"name": "Resisted Hip Flexion", "desc": "2x 10 per side"}, {"name": "Resisted Hip Abduction", "desc": "2x 10-12 per side"}, {"name": "Trap Bar Deadlift", "desc": "3-4x 6-8", "pattern": "Hüftdominant"}, {"name": "Romanian Deadlift (RDL)", "desc": "3-4x 8-10", "pattern": "Hüftdominant"}, {"name": "Single-Leg RDL", "desc": "3x 8-10 per side", "pattern": "Hüftdominant"}, {"name": "Bulgarian Split Squat", "desc": "3x 8-10 per side", "pattern": "Kniedominant"}, {"name": "Chin-Ups", "desc": "3x max. reps", "pattern": "Pull"}, {"name": "Pull-Ups", "desc": "3x max. reps", "pattern": "Pull"}, {"name": "Barbell Row", "desc": "3-4x 8-10", "pattern": "Pull"}, {"name": "Lat Pulldown", "desc": "3-4x 10-12", "pattern": "Pull"}, {"name": "Split Stance Cable Pull", "desc": "3x 8 per side", "pattern": "Pull"}, {"name": "Dumbbell Fly", "desc": "3x 8", "pattern": "Push"}, {"name": "Barbell Hip Thrust", "desc": "3x 5", "pattern": "Hüftdominant"}, {"name": "Weighted Pull-Up", "desc": "3-4x 5", "pattern": "Pull"}, {"name": "Neutral-Grip Pull-Up", "desc": "3-4x 5-8", "pattern": "Pull"}, {"name": "Assisted Pull-Up", "desc": "3x 5-8", "pattern": "Pull"}, {"name": "Eccentric Neutral-Grip Pull-Up", "desc": "3x 6, 4 sec eccentric", "pattern": "Pull"}, {"name": "One-Arm Inverted Row", "desc": "3x 6-8 per side", "pattern": "Pull"}, {"name": "Single Leg Inverted Row", "desc": "3x 4-6 per side", "pattern": "Pull"}, {"name": "Dumbbell Row", "desc": "3x 5-8 per side", "pattern": "Pull"}, {"name": "Single-Arm Dumbbell Press", "desc": "3x 5-8 per side", "pattern": "Push"}, {"name": "Single-Arm Off-Bench Dumbbell Press", "desc": "3x 3-5 per side", "pattern": "Push"}, {"name": "Incline Dumbbell Press", "desc": "3x 5", "pattern": "Push"}, {"name": "Weighted Push-Up", "desc": "2-3x 5", "pattern": "Push"}, {"name": "Ring Tricep Extension", "desc": "2x 10", "pattern": "Push"}, {"name": "Barbell Split Squat", "desc": "3-5x 3-5 per side", "pattern": "Kniedominant"}, {"name": "Hex Bar Squat", "desc": "3-4x 3-5", "pattern": "Kniedominant"}, {"name": "Single Leg Squat (to Box)", "desc": "3x 5 per side", "pattern": "Kniedominant"}, {"name": "Walking Lunge", "desc": "3x 8 per side", "pattern": "Kniedominant"}, {"name": "Reverse Lunge with Dumbbell", "desc": "3x 5 per side", "pattern": "Kniedominant"}, {"name": "Heel-Elevated Split Squat Hold (Loaded)", "desc": "2-3x 20 sec per side", "pattern": "Kniedominant"}, {"name": "Staggered-Stance Hex Bar Deadlift", "desc": "3x 3 per side", "pattern": "Hüftdominant"}, {"name": "Eccentric Resisted Hip Extension", "desc": "2x 6 per side", "pattern": "Hüftdominant"}, {"name": "Single Leg Hip Thrust", "desc": "3x 5-8 per side", "pattern": "Hüftdominant"}, {"name": "Split Stance Barbell Calf Raise", "desc": "2-3x 6 per side"}, {"name": "Barbell Calf Raise Hold", "desc": "2-3x 6-10 sec"}, {"name": "Single Leg Elevated Calf Raise", "desc": "2x 8-14 per side"}, {"name": "Standing Band Hip Circle (Abduction)", "desc": "2x 10 per side"}, {"name": "Pull-Over", "desc": ""}, {"name": "Overhead Squat", "desc": ""}, {"name": "Back Lunge", "desc": ""}, {"name": "Front Lunge", "desc": ""}, {"name": "Side Split Squat", "desc": ""}, {"name": "Side Lunge", "desc": ""}, {"name": "Cable Face Pull", "desc": "", "pattern": "Pull"}, {"name": "Pull-Up", "desc": "3x max. reps", "pattern": "Pull"}, {"name": "Leg Curl", "desc": "", "pattern": "Kniedominant"}, {"name": "Leg Extension", "desc": "", "pattern": "Kniedominant"}, {"name": "Cable Adduction", "desc": "", "pattern": "Hüftdominant"}, {"name": "Cable Abduction", "desc": "", "pattern": "Kniedominant"}, {"name": "Seated Row", "desc": ""}], "accessory": [{"name": "Goblet Squat", "desc": "3-4x 8-10"}, {"name": "Goblet Split Squat", "desc": "3x 8-10 per side"}, {"name": "Front Squat", "desc": "3-4x 6-8"}, {"name": "Deadlift", "desc": "3-4x 6-8"}, {"name": "Trap Bar Deadlift", "desc": "3-4x 6-8"}, {"name": "Romanian Deadlift (RDL)", "desc": "3-4x 8-10"}, {"name": "Hip Thrust", "desc": "3-4x 8-10"}, {"name": "Chin-Ups", "desc": "3x max. reps"}, {"name": "Pull-Ups", "desc": "3x max. reps"}, {"name": "Bent-Over Row", "desc": "3-4x 8-10"}, {"name": "TRX Row", "desc": "3x 10-12"}, {"name": "Cable Row", "desc": "3-4x 10-12"}, {"name": "Push-Up", "desc": "3x max. reps"}, {"name": "Bench Press", "desc": "3-4x 8-10"}, {"name": "Overhead Press", "desc": "3-4x 8-10"}, {"name": "Landmine Press", "desc": "3x 8-10 per side"}, {"name": "Single-Leg RDL", "desc": "3x 8-10 per side"}, {"name": "Bulgarian Split Squat", "desc": "3x 8-10 per side"}, {"name": "Barbell Row", "desc": "3-4x 8-10"}, {"name": "Lat Pulldown", "desc": "3-4x 10-12"}, {"name": "Split Stance Cable Pull", "desc": "3x 8 per side"}, {"name": "Back Squat", "desc": "3x 5"}, {"name": "Dumbbell Fly", "desc": "3x 8"}, {"name": "Landmine Push Press", "desc": "3x 5 per side"}, {"name": "Barbell Hip Thrust", "desc": "3x 5"}, {"name": "Weighted Pull-Up", "desc": "3-4x 5"}, {"name": "Neutral-Grip Pull-Up", "desc": "3-4x 5-8"}, {"name": "Assisted Pull-Up", "desc": "3x 5-8"}, {"name": "Eccentric Neutral-Grip Pull-Up", "desc": "3x 6, 4 sec eccentric"}, {"name": "Floor Pull-Up", "desc": "3x 6-8"}, {"name": "Inverted Row", "desc": "3x 8"}, {"name": "One-Arm Inverted Row", "desc": "3x 6-8 per side"}, {"name": "Single Leg Inverted Row", "desc": "3x 4-6 per side"}, {"name": "Dumbbell Row", "desc": "3x 5-8 per side"}, {"name": "Reverse Fly", "desc": "2x 8-10"}, {"name": "Landmine Shoulder Press", "desc": "3x 5-8 per side"}, {"name": "Single-Arm Dumbbell Press", "desc": "3x 5-8 per side"}, {"name": "Single-Arm Off-Bench Dumbbell Press", "desc": "3x 3-5 per side"}, {"name": "Incline Dumbbell Press", "desc": "3x 5"}, {"name": "Weighted Push-Up", "desc": "2-3x 5"}, {"name": "Landmine Rotational Push Press", "desc": "2-3x 5 per side"}, {"name": "Ring Tricep Extension", "desc": "2x 10"}, {"name": "Tricep Push-Down", "desc": "2x 10"}, {"name": "Barbell Split Squat", "desc": "3-5x 3-5 per side"}, {"name": "Hex Bar Squat", "desc": "3-4x 3-5"}, {"name": "Single Leg Squat (to Box)", "desc": "3x 5 per side"}, {"name": "Walking Lunge", "desc": "3x 8 per side"}, {"name": "Reverse Lunge with Dumbbell", "desc": "3x 5 per side"}, {"name": "Lateral Lunge", "desc": "2-3x 5-8 per side"}, {"name": "Heel-Elevated Split Squat Hold (Loaded)", "desc": "2-3x 20 sec per side"}, {"name": "Staggered-Stance Hex Bar Deadlift", "desc": "3x 3 per side"}, {"name": "Nordic Hamstring Curl", "desc": "3x 5-6"}, {"name": "Resisted Hip Extension", "desc": "2x 10 per side"}, {"name": "Eccentric Resisted Hip Extension", "desc": "2x 6 per side"}, {"name": "Back Extension", "desc": "2-3x 8-10"}, {"name": "Single Leg Hip Thrust", "desc": "3x 5-8 per side"}, {"name": "Seated Calf Raise", "desc": "2-3x 10-12"}, {"name": "Split Stance Barbell Calf Raise", "desc": "2-3x 6 per side"}, {"name": "Barbell Calf Raise Hold", "desc": "2-3x 6-10 sec"}, {"name": "Wall Toe Raise", "desc": "2x 15-20"}, {"name": "Oscillatory Single Leg Calf Raise", "desc": "2x 12-15 per side"}, {"name": "Single Leg Elevated Calf Raise", "desc": "2x 8-14 per side"}, {"name": "Resisted Ankle Dorsiflexion", "desc": "2x 15-20 per side"}, {"name": "Resisted Ankle Eversion", "desc": "2x 15 per side"}, {"name": "Partner-Resisted Ankle Inversion/Eversion", "desc": "2x 8-10 per side"}, {"name": "Standing Band Hip Circle (Abduction)", "desc": "2x 10 per side"}, {"name": "Resisted Hip Internal Rotation", "desc": "2x 10 per side"}, {"name": "Resisted Hip Flexion", "desc": "2x 10 per side"}, {"name": "Resisted Hip Abduction", "desc": "2x 10-12 per side"}], "power": [{"name": "Countermovement Jump", "desc": "3-4x 3-5, maximal height"}, {"name": "Squat Jump", "desc": "3-4x 5"}, {"name": "Broad Jump", "desc": "3-4x 3, maximal distance"}, {"name": "Medball Throw", "desc": "3-4x 5 per side"}, {"name": "Medball Slam", "desc": "3-4x 6-8"}, {"name": "Box Jump", "desc": "3-4x 5"}, {"name": "Lateral Bound", "desc": "3-4x 4 per side"}, {"name": "Power Hang Clean", "desc": ""}, {"name": "Power Hang Snatch", "desc": ""}, {"name": "Clean", "desc": ""}, {"name": "Snatch", "desc": ""}, {"name": "Jerk", "desc": ""}, {"name": "Push Jerk", "desc": ""}, {"name": "Sprint", "desc": ""}, {"name": "Step Up", "desc": ""}, {"name": "Step Up Jump", "desc": ""}, {"name": "Sled Push", "desc": ""}, {"name": "Skater Jumps", "desc": "2x 8 per side"}, {"name": "Hops", "desc": "2x 10"}, {"name": "Cross Line Hop", "desc": "3x 12"}, {"name": "Split Jerk", "desc": "3x 3 per side"}, {"name": "Drop Jump", "desc": ""}, {"name": "Depth Jump", "desc": ""}, {"name": "Drop Squat", "desc": ""}, {"name": "Pogo Jumps", "desc": ""}, {"name": "KB Swing", "desc": ""}, {"name": "Step Up (Approach)", "desc": ""}, {"name": "Step Up Jump (Approach)", "desc": ""}, {"name": "Split Squat Drop", "desc": ""}, {"name": "Depth Drop", "desc": ""}, {"name": "Split Jump", "desc": ""}, {"name": "Hurdle Jump", "desc": "3-4x 4, maximal height"}, {"name": "Power Snatch", "desc": "4-6x 2-3, technical focus"}, {"name": "Jump Squat", "desc": "3-4x 3-5"}, {"name": "Power Clean & Jerk", "desc": "4-6x 1-2, technical focus"}, {"name": "Hang Power Clean", "desc": "3x 3"}, {"name": "High Pull", "desc": "3-4x 5"}, {"name": "Split Snatch", "desc": "3x 3 per side"}, {"name": "Split Switch", "desc": "3x 3 per side"}, {"name": "Split Swing", "desc": "2-3x 4 per side"}, {"name": "Oscillatory Split Squat", "desc": "2-3x 8-10 per side"}, {"name": "Medball Bound", "desc": "3x 4 per side"}, {"name": "Medball Lateral Slam", "desc": "3-4x 6 per side"}, {"name": "Wall Push", "desc": "2x 8 sec per side"}, {"name": "Mid-Thigh Pull (IMTP)", "desc": "3x 5 sec, maximal effort"}, {"name": "Deadlift to Clean Pull", "desc": "3x 3 per side"}, {"name": "Countermovement Jump (CMJ)", "desc": "3-4x 3-5, maximal height"}, {"name": "Medicine Ball Rotational Throw", "desc": "3-4x 5 per side"}, {"name": "Medicine Ball Slam", "desc": "3-4x 6-8"}, {"name": "Kettlebell Swing", "desc": "3-4x 10-12"}, {"name": "Lateral Skater Jumps", "desc": "2x 8 per side"}, {"name": "Single Leg Hops", "desc": "2x 10"}, {"name": "SL Medial Hop", "desc": "2x 12"}, {"name": "Single Leg Box Jump", "desc": "3x 3"}, {"name": "Single Leg Stop", "desc": "2 sets"}, {"name": "Dumbbell Jump Squat", "desc": "3-4x 3-5"}, {"name": "Barbell High Pull", "desc": "3-4x 5"}, {"name": "Dumbbell Split Snatch", "desc": "3x 3 per side"}, {"name": "Kettlebell Split Switch", "desc": "3x 3-4 per side"}, {"name": "Dumbbell Split Switch", "desc": "3x 3 per side"}, {"name": "Dumbbell Split Jump", "desc": "2-3x 3-4 per side"}, {"name": "Kettlebell Split Swing", "desc": "2-3x 4 per side"}, {"name": "Band-Accelerated Split Jump", "desc": "2-3x 2-3 per side"}, {"name": "Step-Up Jump on Plate", "desc": "2-3x 3-4 per side"}, {"name": "Medicine Ball Diagonal Bound", "desc": "3x 4 per side"}, {"name": "Medicine Ball Lateral Slam", "desc": "3-4x 6 per side"}, {"name": "Lateral Medicine Ball Throw", "desc": "3x 5 per side"}, {"name": "Single Leg Overcoming Isometric", "desc": "2-3x 3 sec per side, maximal effort vs. fixed resistance"}, {"name": "Split Stance Overcoming Isometric", "desc": "2-3x 3 sec, maximal effort vs. fixed resistance"}, {"name": "Isometric Wall Push", "desc": "2x 8 sec per side"}, {"name": "Isometric Mid-Thigh Pull (IMTP)", "desc": "3x 5 sec, maximal effort"}, {"name": "Single-Leg Deadlift to Clean Pull", "desc": "3x 3 per side"}, {"name": "Hang Power Snatch", "desc": ""}, {"name": "Push Press", "desc": ""}], "core": [{"name": "Plank", "desc": "3x 30-45 sec"}, {"name": "Plank March", "desc": "3x 8-10 per side"}, {"name": "Shoulder Taps", "desc": "3x 10-12 per side"}, {"name": "Side Plank", "desc": "3x 20-30 sec per side"}, {"name": "Copenhagen Plank", "desc": "3x 15-20 sec per side"}, {"name": "Side Plank Crunch", "desc": "3x 8-10 per side"}, {"name": "Side Plank March", "desc": "3x 8-10 per side"}, {"name": "Side Plank Twist", "desc": "3x 8-10 per side"}, {"name": "Plank to PUPP", "desc": "3x 8-10"}, {"name": "Medball Twist", "desc": "3x 10-12 per side"}, {"name": "Cook Bridge", "desc": "3x 10-12"}, {"name": "Pallof Press Hold", "desc": "3x 20-30 sec per side"}, {"name": "Pallof Press", "desc": "3x 10-12 per side"}, {"name": "Get-Up", "desc": "3-5x per side, controlled"}, {"name": "Halo", "desc": "3x 8-10 per direction"}, {"name": "Suitcase Carry", "desc": "3x 20-30m per side"}, {"name": "Farmer's Carry", "desc": "3x 20-30m"}, {"name": "Dead Bug", "desc": "3x 8-10 per side"}, {"name": "Bird Dog", "desc": "3x 8-10 per side"}, {"name": "Ab Rollout", "desc": "3x 8-10"}, {"name": "Hollow Hold", "desc": "3x 20-30 sec"}, {"name": "Renegade Row", "desc": "3x 6-8 per side"}, {"name": "Back Extension", "desc": "3x 10-12"}, {"name": "V-Up", "desc": "3x 10"}, {"name": "Side Plank Abduction", "desc": "3x 5 per side"}, {"name": "Glute Bridge Slides", "desc": ""}, {"name": "Glute Bridge", "desc": ""}, {"name": "Cook Bridge Marching", "desc": "3x 6-8 per side"}, {"name": "SL Hamstring Bridge Hold on Toes", "desc": "3x 5 sec per side"}, {"name": "Standing Pallof Press", "desc": "3x 5 per side"}, {"name": "Side Plank Advanced", "desc": "3x 5 per side"}, {"name": "Cable Chop", "desc": ""}, {"name": "Cable Lift", "desc": ""}, {"name": "Split Stance Pallof Rotation", "desc": "3x 6-8 per side"}, {"name": "Split Stance Pallof Press & Raise", "desc": "2-3x 8 per side"}, {"name": "GHD Sit-Up", "desc": "3x 10"}, {"name": "Single Leg Hamstring Slider Curl", "desc": "3x 5-8 per side"}, {"name": "Single Leg Stability Ball Hamstring Curl", "desc": "3x 5-8 per side"}, {"name": "Stability Ball Pike-Up", "desc": "3x 5-8"}, {"name": "Stability Ball Stir-the-Pot", "desc": "3x 6 per direction"}, {"name": "Side Hollow Hold", "desc": "2-3x 15-20 sec per side"}, {"name": "Hollow Hold to Superman", "desc": "3x 3 per direction"}, {"name": "Hanging Leg Raise", "desc": "3x 6-8"}, {"name": "Hanging Medicine Ball Raise", "desc": "3x 8"}, {"name": "Single Leg GHD Medicine Ball Catch", "desc": "3x 5 per side"}, {"name": "Single Leg Hamstring Catch at GHD", "desc": "3x 5 per side"}, {"name": "Supine Hamstring Catch", "desc": "3x 5 per side"}, {"name": "Da Vinci Plank", "desc": "2-3x 15 sec per side"}, {"name": "Side Plank with Flexion", "desc": "2-3x 8 per side"}, {"name": "Hex Bar Single-Leg Rotation", "desc": "3x 4 per side"}, {"name": "Sandbag Rotation", "desc": "3x 5 per side"}, {"name": "Hanging Knee Raise", "desc": "3x 6-8"}, {"name": "Plank Pull Through", "desc": ""}, {"name": "Nordic Hamstring Curl", "desc": ""}, {"name": "Plank Spiderman Crunch", "desc": ""}, {"name": "PUPP to Plank", "desc": "3x 8-10"}, {"name": "MB Twist", "desc": "3x 10-12 per side"}, {"name": "Cook Bridge — Marching", "desc": "3x 6-8 per side"}, {"name": "Cook Bridge — Single Leg", "desc": "3x 6-8 per side"}, {"name": "Get-Up (Turkish Get-Up)", "desc": "3-5x per side, controlled"}, {"name": "Ab Wheel Rollout", "desc": "3x 8-10"}, {"name": "Fitball Rollout", "desc": "3x 8"}, {"name": "Pallof Rotation", "desc": "3x 5 per side"}, {"name": "Russian Twist", "desc": "3x 10-20"}, {"name": "Ab Wheel Rollout — Diagonal", "desc": "3x 4-6 per side"}, {"name": "Plank Pull-Through", "desc": "3x 5 per side"}, {"name": "Weighted Glute Bridge March", "desc": "2-3x 8 per side"}, {"name": "Uneven Carry", "desc": "3x 15-20m per side"}, {"name": "Pallof Press Rotation", "desc": "3x 5 per side"}], "dynamic": [{"name": "Knee Hug", "desc": "1 length, walking"}, {"name": "Quad Pull", "desc": "1 length, walking"}, {"name": "Handwalk", "desc": "1 length, walk out to push-up and back"}, {"name": "World's Greatest Stretch", "desc": "5x per side"}, {"name": "Lunge & Twist", "desc": "6x per side"}, {"name": "Lunge & Bend", "desc": "6x per side"}, {"name": "Deep Squat Progression", "desc": "6-8x, hold 2 sec at bottom"}, {"name": "Frankenstein Walk", "desc": "1 length"}, {"name": "Leg Cradle", "desc": "1 length, walking"}, {"name": "Lateral Lunge Walk", "desc": "1 length"}, {"name": "High Knees", "desc": "1 length, easy tempo"}, {"name": "Butt Kicks", "desc": "1 length, easy tempo"}, {"name": "Carioca", "desc": "1 length per direction"}, {"name": "A-Skip", "desc": "1 length"}, {"name": "Inchworm", "desc": "1 length"}], "mobility": [{"name": "Knee to Wall", "desc": "8x per side, knee tracks over toes"}, {"name": "Ankle Circles", "desc": "5x per direction, per side"}, {"name": "Ankle Tilts", "desc": "8x per side"}, {"name": "Hip Rotation", "desc": "5x per side"}, {"name": "Camel & Cow", "desc": "6-8x, thoracic extension"}, {"name": "90/90 Hip Switch", "desc": "6x per side, controlled transition"}, {"name": "Shin Box", "desc": "6x per side"}, {"name": "Wall Angels", "desc": "8-10x, ribs down"}, {"name": "Couch Stretch", "desc": "30-45 sec per side"}, {"name": "Adductor Rock-Back", "desc": "8x per side"}, {"name": "Thread the Needle", "desc": "6x per side"}, {"name": "Spiderman with Reach", "desc": "6x per side"}, {"name": "Baby Rockers", "desc": ""}, {"name": "Floor Angels", "desc": ""}, {"name": "Hip Rotation — Sitting", "desc": "5x per side, controlled"}, {"name": "Hip Rotation — Standing", "desc": "5x per side"}, {"name": "Toe Touch", "desc": "8-10x, slow tempo"}, {"name": "BWS Rotation (Thoracic Rotation, Quadruped)", "desc": "6x per side, eyes follow hand"}, {"name": "Wall Slides", "desc": "8-10x, ribs down"}, {"name": "Scorpion", "desc": "6x per side"}, {"name": "Camel", "desc": "6-8x, thoracic extension"}, {"name": "Cat", "desc": "6-8x, segmental spinal flexion"}, {"name": "Half-Kneeling Hip Flexor Stretch", "desc": "30-45 sec per side"}, {"name": "T-Spine Rotation", "desc": ""}, {"name": "Deep Squat", "desc": ""}], "conditioning": [{"name": "30-15 IFT Intervals", "desc": "paced from VIFT"}, {"name": "Shuttle Runs", "desc": "6-8x 20m, 20 sec rest"}, {"name": "Bike Intervals", "desc": "6x 30 sec hard / 90 sec easy"}, {"name": "Assault Bike Sprints", "desc": "6-8x 15-20 sec hard / 60 sec easy"}, {"name": "Tempo Runs", "desc": "8-10x 100m, 90 sec rest"}, {"name": "Repeated Sprints", "desc": "6x 20m, 15 sec rest"}, {"name": "Row Intervals", "desc": "6x 250m, 60 sec rest"}, {"name": "Battle Ropes", "desc": "6-8x 20-30 sec"}, {"name": "Lateral Crossover", "desc": "3 sets"}, {"name": "Lateral Shuffle", "desc": "3 sets"}, {"name": "Lateral Run", "desc": "3 sets"}, {"name": "Lateral Shuffle Reaction Drill", "desc": "2 sets"}, {"name": "Shooting & Running Drill", "desc": "2 sets"}, {"name": "Lateral Carioca", "desc": "2 sets"}, {"name": "Butt Kicks", "desc": "2 sets"}, {"name": "Circle Skip", "desc": "3 sets"}, {"name": "Accelerations", "desc": "10 sets"}]}, "options": ["standing", "half-kneeling", "tall-kneeling", "single leg", "double leg", "single arm", "double arm", "rear foot elevated", "front foot elevated", "staggered stance", "lunge position", "quadruped", "isometric", "sitting", "lateral", "heels elevated", "PUPP", "split stance", "supine", "prone", "chest-supported", "bilateral", "unilateral", "alternating", "rotational", "assisted", "narrow grip", "incline", "decline", "bodyweight", "neutral grip", "wide grip", "loaded", "KB", "BB", "DB", "Trapbar", "single leg landing", "weighted", "eccentric", "concentric", "LM", "seated"]};
  const CATS_ALL = Object.keys(KATALOG.db);
  const LBL = { strength:'Strength', accessory:'Accessory', power:'Power', core:'Core', dynamic:'Dynamic', mobility:'Mobility', conditioning:'Conditioning' };

  function plan(){
    const add = {};
    CATS_ALL.forEach(k => {
      const have = new Set((Array.isArray(DB[k]) ? DB[k] : []).map(e => String(e.name).trim().toLowerCase()));
      add[k] = KATALOG.db[k].filter(e => !have.has(e.name.toLowerCase()));
    });
    const vocab = [], seen = new Set();
    OPTIONS.concat(POSITIONS, KATALOG.options).forEach(v => { const t = String(v || '').trim(); if(!t || seen.has(t.toLowerCase())) return; seen.add(t.toLowerCase()); vocab.push(t); });
    const before = new Set(OPTIONS.concat(POSITIONS).map(v => String(v).trim().toLowerCase()));
    return { add, vocab, newOpts: vocab.filter(v => !before.has(v.toLowerCase())) };
  }
  function apply(p){
    CATS_ALL.forEach(k => { if(!Array.isArray(DB[k])) DB[k] = []; p.add[k].forEach(e => DB[k].push(JSON.parse(JSON.stringify(e)))); });
    DB[MARK] = new Date().toISOString();
    saveDB();
    OPTIONS.length = 0; p.vocab.forEach(v => OPTIONS.push(v));
    POSITIONS.length = 0;
    saveVocab();
    if(typeof renderPanels === 'function') renderPanels();
  }

  // ---------- Vorschau-Dialog ----------
  function showPreview(){
    const p = plan();
    let n = 0;
    const rows = CATS_ALL.filter(k => p.add[k].length).map(k => { n += p.add[k].length;
      return '<h4 style="margin:14px 0 6px;">' + LBL[k] + ' <span style="color:#777;font-weight:400;">(+' + p.add[k].length + ')</span></h4><div class="tpk-names">' +
        p.add[k].map(e => '<span>' + escapeHtml(e.name) + (e.desc ? ' <i>' + escapeHtml(e.desc) + '</i>' : '') + '</span>').join('') + '</div>'; }).join('');
    const ov = document.createElement('div');
    ov.className = 'tpk-ov';
    ov.innerHTML = '<div class="tpk-box" role="dialog" aria-modal="true">' +
      '<h3 style="margin:0 0 6px;">Übungskatalog abgleichen (Vorschau)</h3>' +
      '<p style="margin:0 0 8px;color:#555;font-size:13px;">' + (n ? '<b>' + n + ' Übungen</b> aus der anderen App werden ergänzt (mit Beschreibung und Bewegungsmuster). ' : 'Der Übungskatalog ist schon vollständig. ') +
      'Nichts wird umbenannt oder gelöscht. <b>Positionen und Optionen</b> werden zu einer Liste <b>„Optionen“</b> (' + p.vocab.length + ' Einträge inkl. BB, KB, DB, LM, Trapbar; je Übung mehrere wählbar)' +
      (p.newOpts.length ? ', neu: ' + p.newOpts.map(escapeHtml).join(', ') : '') + '. Bestehende Pläne bleiben unverändert.</p>' +
      (rows ? '<div class="tpk-scroll">' + rows + '</div>' : '') +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;"><button class="ghost" data-x="later">Später</button><button data-x="ok">Übernehmen</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', e => {
      const x = e.target.getAttribute && e.target.getAttribute('data-x');
      if(x === 'later' || e.target === ov) ov.remove();
      if(x === 'ok'){ apply(p); ov.remove(); refreshBanner(); if(typeof toast === 'function') toast('Übungskatalog abgeglichen, Optionen zusammengelegt.'); }
    });
  }

  const css = document.createElement('style');
  css.textContent = `
    .tpk-ov{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:3000;display:flex;align-items:flex-start;justify-content:center;padding:30px 12px;overflow:auto;}
    .tpk-box{background:#fff;border-radius:12px;padding:18px 20px;max-width:760px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,.25);}
    .tpk-scroll{max-height:55vh;overflow:auto;border:1px solid #e3e7ea;border-radius:8px;padding:4px 10px 10px;}
    .tpk-names{display:flex;flex-direction:column;gap:2px;font-size:12.5px;} .tpk-names i{color:#777;font-style:normal;margin-left:6px;}
    .tpk-banner{background:#fff7e6;border:1px solid #f0d49a;border-radius:8px;padding:8px 12px;margin:8px 0;font-size:13px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;}
    .tpo{position:relative;min-width:150px;}
    .tpo-btn{display:flex;flex-wrap:wrap;gap:3px;align-items:center;min-height:30px;padding:3px 24px 3px 6px;border:1px solid #cfd6dc;border-radius:6px;background:#fff;cursor:pointer;position:relative;font-size:12px;text-align:left;width:100%;box-sizing:border-box;}
    .tpo-btn::after{content:'▾';position:absolute;right:7px;top:50%;transform:translateY(-50%);color:#777;}
    .tpo-chip{display:inline-flex;align-items:center;gap:2px;background:#e8eefc;color:#1d3fa8;border-radius:10px;padding:1px 3px 1px 8px;white-space:nowrap;}
    .tpo-x{border:0 !important;background:transparent !important;color:#1d3fa8 !important;font-size:14px;line-height:1;width:18px;height:18px;padding:0 !important;margin:0 !important;border-radius:50%;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;box-shadow:none !important;min-width:0 !important;}
    .tpo-x:hover{background:#cdd9f7 !important;}
    .tpo-ph{color:#999;}
    .tpo-pop{position:fixed;z-index:4000;background:#fff;border:1px solid #cfd6dc;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:6px;box-sizing:border-box;}
    .tpo-pop input[type=search]{width:100%;box-sizing:border-box;padding:5px 7px;border:1px solid #d6dde3;border-radius:6px;margin-bottom:4px;font-size:12.5px;}
    .tpo-list{max-height:320px;overflow:auto;}
    .tpo-list label{display:flex;gap:7px;align-items:center;padding:3px 4px;border-radius:5px;cursor:pointer;font-size:12.5px;}
    .tpo-list label:hover{background:#f2f5f8;} .tpo-list input{margin:0;}
    .tpo-foot{display:flex;justify-content:space-between;margin-top:4px;font-size:12px;} .tpo-foot button{font-size:12px;padding:3px 8px;}
    .tpo-gh{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#6b7686;padding:6px 4px 2px;} .tpo-gh.fit{color:#0042fc;}`;
  document.head.appendChild(css);

  // Hinweis-Leiste über dem Plan, solange nicht umgestellt
  function refreshBanner(){
    let b = document.getElementById('tpkBanner');
    if(DB[MARK]){ if(b) b.remove(); return; }
    if(b) return;
    const anchor = document.getElementById('btnManageDb');
    if(!anchor || !anchor.parentNode) return;
    b = document.createElement('div');
    b.id = 'tpkBanner'; b.className = 'tpk-banner';
    b.innerHTML = '<span>Neu: vollständiger Übungskatalog (beide Apps) und eine gemeinsame Liste „Optionen“ mit Mehrfachauswahl (inkl. BB, KB, DB, LM).</span><button type="button" id="tpkGo">Vorschau &amp; umstellen</button>';
    anchor.parentNode.parentNode.insertBefore(b, anchor.parentNode.nextSibling);
    b.querySelector('#tpkGo').onclick = showPreview;
  }
  window.tpKatalogPreview = showPreview;
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refreshBanner); else refreshBanner();

  // ---------- Optionen: Mehrfachauswahl je Übung ----------
  // Kärtchen mit × zum Entfernen; Auswahlliste schwebt über der Seite (am <body>, position:fixed),
  // damit sie nicht von Tabellen/Abschnitten abgeschnitten wird – klappt nach oben auf, wenn unten Platz fehlt.
  function selected(item){
    const vals = [].concat(String(item.position || '').split(','), String(item.option || '').split(',')).map(s => s.trim()).filter(Boolean);
    return vals.filter((v, i) => vals.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i);
  }
  let openPop = null;
  function closePop(){ if(openPop){ openPop.remove(); openPop = null; } }
  document.addEventListener('mousedown', e => { if(openPop && !openPop.contains(e.target) && !(openPop.__anchor && openPop.__anchor.contains(e.target))) closePop(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closePop(); });
  window.addEventListener('resize', closePop);
  document.addEventListener('scroll', e => { if(openPop && !openPop.contains(e.target)) closePop(); }, true);

  function place(pop, anchor){
    const r = anchor.getBoundingClientRect(), vh = window.innerHeight, vw = window.innerWidth;
    const below = vh - r.bottom - 10, above = r.top - 10;
    const up = below < 300 && above > below;
    const avail = Math.max(160, Math.min(460, up ? above : below));
    pop.style.left = Math.max(8, Math.min(r.left, vw - pop.offsetWidth - 8)) + 'px';
    pop.style.width = Math.max(240, r.width) + 'px';
    if(up){ pop.style.top = ''; pop.style.bottom = (vh - r.top + 3) + 'px'; } else { pop.style.bottom = ''; pop.style.top = (r.bottom + 3) + 'px'; }
    pop.querySelector('.tpo-list').style.maxHeight = (avail - 90) + 'px';
  }

  // ---------- Übungsbibliothek (uebungen.js, 2026-12-23): passende Optionen je Übung + Gruppen ----------
  // ex.opts in DB = „passend“ → oben in der Auswahl; Gruppen aus tp_builder_store „tp_option_meta“ (nur BM-Cloud, sonst Schätzung).
  const OPT_GROUPS = ['Gerät', 'Position', 'Seite & Gliedmaßen', 'Ausführung & Tempo', 'Griff & Winkel', 'Sonstiges'];
  const OPT_GUESS = [
    ['Gerät', /^(kb|bb|db|lm|trap ?bar|bodyweight|band|mini ?band|cable|medicine ball|slam ball|trx|sandbag|loaded|weighted|plate|ez[- ]?bar|landmine|kettlebell|barbell|dumbbell|machine|sled|box|bench|ring)/i],
    ['Position', /(standing|kneeling|quadruped|sitting|seated|supine|prone|split stance|staggered|lunge position|elevated|chest-supported|pupp|bridge position|side lying|hang)/i],
    ['Seite & Gliedmaßen', /(single|double|bilateral|unilateral|alternating|landing|contralateral|ipsilateral|offset)/i],
    ['Ausführung & Tempo', /(isometric|eccentric|concentric|rotational|lateral|assisted|pause|tempo|explosive|plyo|banded|reactive|continuous|iso)/i],
    ['Griff & Winkel', /(grip|incline|decline|angle|pronated|supinated)/i],
  ];
  let OPT_META = null;
  try {
    if(window.appSb && window.appSb.from) window.appSb.from('tp_builder_store').select('key,data').eq('key', 'tp_option_meta')
      .then(r => { if(r && !r.error && r.data && r.data[0]) OPT_META = r.data[0].data || null; }, () => {});
  } catch(e){}
  function optGroup(o){
    const g = OPT_META && OPT_META.groups && OPT_META.groups[o];
    if(g && OPT_GROUPS.includes(g)) return g;
    const hit = OPT_GUESS.find(x => x[1].test(o)); return hit ? hit[0] : 'Sonstiges';
  }
  function fitting(name){   // passende Optionen der Übung (alle Kategorien mit diesem Namen)
    const n = String(name || '').trim().toLowerCase(), out = [];
    if(!n || typeof DB !== 'object') return out;
    Object.keys(DB).forEach(k => { if(Array.isArray(DB[k])) DB[k].forEach(e => { if(e && String(e.name).trim().toLowerCase() === n && Array.isArray(e.opts))
      e.opts.forEach(o => { if(!out.some(x => x.toLowerCase() === String(o).toLowerCase())) out.push(String(o)); }); }); });
    return out;
  }

  window.tpOptMount = function(cell, item, onChange){
    const wrap = document.createElement('div'); wrap.className = 'tpo';
    const btn = document.createElement('div'); btn.className = 'tpo-btn'; btn.tabIndex = 0; btn.setAttribute('role', 'button');
    const setVals = vals => { item.option = vals.join(', '); item.position = ''; draw(); onChange && onChange(); };
    function draw(){
      const s = selected(item);
      btn.innerHTML = s.length ? s.map(v => '<span class="tpo-chip">' + escapeHtml(v) + '<button type="button" class="tpo-x" data-v="' + escapeAttr(v) + '" title="entfernen" aria-label="' + escapeAttr(v) + ' entfernen">&times;</button></span>').join('') : '<span class="tpo-ph">—</span>';
      btn.title = s.join(', ');
    }
    draw();
    wrap.appendChild(btn); cell.appendChild(wrap);
    btn.addEventListener('click', e => {
      const x = e.target.closest && e.target.closest('.tpo-x');
      if(x){   // einzelne Option entfernen
        e.stopPropagation();
        const v = x.getAttribute('data-v').toLowerCase();
        setVals(selected(item).filter(o => o.toLowerCase() !== v));
        if(openPop && openPop.__anchor === btn){ const cb = [...openPop.querySelectorAll('.tpo-list input')].find(i => i.value.toLowerCase() === v); if(cb) cb.checked = false; openPop.__order = selected(item); }
        return;
      }
      if(openPop && openPop.__anchor === btn){ closePop(); return; }
      closePop();
      const pop = document.createElement('div'); pop.className = 'tpo-pop'; pop.__anchor = btn;
      const cur = selected(item);
      const vocab = OPTIONS.concat(POSITIONS);
      const list = vocab.concat(cur.filter(v => !vocab.some(x => x.toLowerCase() === v.toLowerCase())))
        .filter((v, i, a) => a.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i)
        .sort((a, b) => a.localeCompare(b, 'de'));
      const lbl = v => `<label><input type="checkbox" value="${escapeAttr(v)}"${cur.some(x => x.toLowerCase() === v.toLowerCase()) ? ' checked' : ''}>${escapeHtml(v)}</label>`;
      const fit = fitting(item.name).filter(v => list.some(x => x.toLowerCase() === v.toLowerCase()) || cur.some(x => x.toLowerCase() === v.toLowerCase()));
      const isFit = v => fit.some(x => x.toLowerCase() === v.toLowerCase());
      const rest = list.filter(v => !isFit(v));
      let html = fit.length ? '<div class="tpo-gh fit">Passend zu dieser Übung</div>' + fit.map(lbl).join('') : '';
      OPT_GROUPS.forEach(g => { const l = rest.filter(v => optGroup(v) === g); if(l.length) html += '<div class="tpo-gh">' + escapeHtml(g) + '</div>' + l.map(lbl).join(''); });
      pop.innerHTML = '<input type="search" placeholder="Suchen …"><div class="tpo-list">' + html +
        '</div><div class="tpo-foot"><button type="button" class="ghost" data-c="none">Keine</button><button type="button" data-c="ok">Fertig</button></div>';
      document.body.appendChild(pop); openPop = pop;
      place(pop, btn);
      const q = pop.querySelector('input[type=search]'); q.focus();
      q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); pop.querySelectorAll('.tpo-list label').forEach(l => { l.style.display = l.textContent.toLowerCase().includes(t) ? '' : 'none'; }); pop.querySelectorAll('.tpo-gh').forEach(h => { h.style.display = t ? 'none' : ''; }); });
      pop.__order = cur.slice();
      pop.querySelector('.tpo-list').addEventListener('change', e => {
        const v = e.target.value;
        let order = selected(item);
        if(e.target.checked){ if(!order.some(x => x.toLowerCase() === v.toLowerCase())) order.push(v); }
        else order = order.filter(x => x.toLowerCase() !== v.toLowerCase());
        setVals(order);
        place(pop, btn);
      });
      pop.querySelector('.tpo-foot').addEventListener('click', e => {
        const c = e.target.getAttribute('data-c');
        if(c === 'none'){ pop.querySelectorAll('.tpo-list input').forEach(i => i.checked = false); setVals([]); place(pop, btn); }
        if(c === 'ok') closePop();
      });
    });
    btn.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); btn.click(); } });
  };
})();
