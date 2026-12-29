// EasyFit's exercise list, safety rules and workout builder.
// It has no page code, so the app, the coach (api/coach.js) and the tests all use the same list and rules.
//
// These rules are a careful starting point. They are not medical advice: a physiotherapist should check them
// before anyone who had surgery uses the app. The person's own report always wins over the app.
globalThis.EasyPlan = (function () {
  // ---- Body areas -------------------------------------------------------------------------
  var AREAS = {
    neck: 'Neck', shoulder: 'Shoulder', elbow: 'Elbow', wrist: 'Wrist or hand', back: 'Back', hip: 'Hip',
    knee: 'Knee', ankle: 'Ankle or foot', belly: 'Belly', chest: 'Chest or heart', other: 'Somewhere else'
  };
  // Movements that a doctor or physio can ask someone to avoid.
  var MOVES = {
    overhead: 'Arms above the head', push: 'Pushing with the arms', pull: 'Pulling with the arms',
    open: 'Opening the arms wide', grip: 'Gripping hard', kneebend: 'Bending the knee with weight',
    kneestraight: 'Straightening the knee with weight', hipload: 'Loading the hip', ankleload: 'Loading the ankle',
    backload: 'Loading or twisting the back', kneel: 'Weight on hands and knees', floor: 'Getting down to the floor',
    stand: 'Standing for long'
  };
  var STOPS = {
    chest: 'Chest pain or trouble breathing', faint: 'Fainting or bad dizziness', numb: 'New weakness, numbness or loss of bladder control',
    wound: 'Fever, or an open, red or swollen wound', worse: 'A new injury, or pain that gets worse every week',
    heart: 'A heart problem or high blood pressure that no doctor follows', baby: 'Pregnant, or gave birth recently'
  };

  // ---- Exercises --------------------------------------------------------------------------
  // load: how much the exercise asks of each area. 1 = gentle, 2 = medium, 3 = hard. Not listed = nothing.
  // kg: first weight. No kg means body weight, a band or minutes. Dumbbells: the weight of ONE dumbbell; two: one in each hand.
  // place: 'gym' or 'both' (also at home). secs: hold for this long. sides: 2 = left, then right. one: it has only one picture.
  var EX = [
    { id: 'chest-press', name: 'Chest press', muscle: 'Chest, triceps', group: 'Chest', picks: ['Chest'], kind: 'machine', kg: 10,
      load: { shoulder: 2, elbow: 2, wrist: 2, chest: 3, neck: 1, back: 1, belly: 1 }, moves: ['push', 'grip'],
      about: 'A steady push for your chest, with your back supported.',
      setup: ['Set the seat so the handles are level with the middle of your chest', 'Put your back flat on the pad', 'Pick a light weight first'],
      steps: ['Push the handles forward until your arms are almost straight', 'Stop for one second', 'Come back slowly, about three seconds'],
      mistake: 'Lifting the shoulders to the ears. Keep them low and back on the pad.' },
    { id: 'chest-fly', name: 'Chest fly', muscle: 'Chest', group: 'Chest', picks: ['Chest'], kind: 'machine', kg: 10,
      load: { shoulder: 3, elbow: 1, wrist: 1, chest: 3, neck: 1, back: 1 }, moves: ['open', 'push', 'grip'],
      about: 'Works the chest with very little help from the arms.',
      setup: ['Set the seat so the handles are level with your chest', 'Keep your back on the pad', 'Keep your elbows a little bent'],
      steps: ['Bring the handles together in front of you', 'Squeeze your chest for one second', 'Open slowly, only as far as it feels comfortable'],
      mistake: 'Letting the handles pull your arms far behind you. Stop before you feel a stretch in the shoulder.' },
    { id: 'wall-push-up', name: 'Wall push-up', muscle: 'Chest, triceps', group: 'Chest', picks: ['Chest'], kind: 'body',
      load: { shoulder: 1, elbow: 1, wrist: 2, chest: 2, back: 1, belly: 1, ankle: 1 }, moves: ['push', 'stand'],
      about: 'The gentle version of a push-up. No machine needed.',
      setup: ['Stand facing a wall', 'Put your hands on it at chest height', 'Step back until your arms are straight'],
      steps: ['Bend your elbows and bring your chest to the wall', 'Keep your body in one straight line', 'Push back slowly'],
      mistake: 'Letting the hips drop. Step closer to the wall if it is too hard.' },
    { id: 'lat-pulldown', name: 'Lat pulldown', muscle: 'Lats, biceps', group: 'Back', picks: ['Lats'], kind: 'machine', kg: 10,
      load: { shoulder: 3, elbow: 2, wrist: 2, neck: 2, chest: 2, back: 1, belly: 1 }, moves: ['overhead', 'pull', 'grip'],
      about: 'Beginner friendly. Builds a wider back.',
      setup: ['Set the thigh pad so it holds your legs snugly', 'Pick a light weight and do one easy set', 'Hold the bar with palms forward, hands wide'],
      steps: ['Pull the bar to your upper chest, elbows down and back', 'Squeeze for one second, chest up', 'Return slowly, about three seconds'],
      mistake: 'Leaning far back and swinging. If you need to swing, lower the weight.' },
    { id: 'seated-row', name: 'Seated row', muscle: 'Upper back', group: 'Back', picks: ['Lats'], kind: 'machine', kg: 10,
      load: { shoulder: 2, elbow: 2, wrist: 2, back: 2, neck: 1, chest: 2, belly: 2, knee: 1, hip: 1 }, moves: ['pull', 'grip', 'backload'],
      about: 'Builds the middle of your back and helps you stand tall.',
      setup: ['Put your feet on the rests, knees a little bent', 'Sit tall', 'Hold the handle with straight arms'],
      steps: ['Pull the handle to your belly', 'Squeeze your shoulder blades together', 'Let your arms go forward slowly'],
      mistake: 'Rocking back and forth. Only your arms and shoulder blades should move.' },
    { id: 'supported-row', name: 'Supported row', muscle: 'Upper back', group: 'Back', picks: ['Lats'], kind: 'machine', kg: 10,
      load: { shoulder: 2, elbow: 2, wrist: 2, back: 1, neck: 1, chest: 2, belly: 1 }, moves: ['pull', 'grip'],
      about: 'A row with your chest on a pad, so your lower back can rest.',
      setup: ['Set the seat so the handles are level with your lower chest', 'Put your chest on the pad', 'Put both feet flat on the floor'],
      steps: ['Pull your elbows back', 'Squeeze your shoulder blades for one second', 'Let your arms go forward slowly'],
      mistake: 'Lifting your chest off the pad. If that happens, lower the weight.' },
    { id: 'band-row', name: 'Band row', muscle: 'Upper back', group: 'Back', picks: ['Lats'], kind: 'band',
      load: { shoulder: 1, elbow: 1, wrist: 1, back: 1, neck: 1, chest: 1, belly: 1 }, moves: ['pull', 'stand'],
      about: 'A gentle pull with an elastic band.',
      setup: ['Fix the band at chest height', 'Step back until the band is a little tight', 'Stand tall, knees soft'],
      steps: ['Pull your elbows back along your sides', 'Squeeze your shoulder blades', 'Go back slowly'],
      mistake: 'Leaning back to finish the pull. Use a lighter band.' },
    { id: 'shoulder-press', name: 'Shoulder press', muscle: 'Front shoulders', group: 'Shoulders', picks: [], kind: 'machine', kg: 10,
      load: { shoulder: 3, neck: 3, elbow: 2, wrist: 2, back: 2, chest: 2, belly: 2 }, moves: ['overhead', 'push', 'grip'],
      about: 'Pushes above your head for strong shoulders.',
      setup: ['Set the seat so the handles are level with your shoulders', 'Put your back on the pad', 'Keep your wrists above your elbows'],
      steps: ['Push up until your arms are almost straight', 'Do not lock your elbows', 'Lower slowly'],
      mistake: 'Arching the lower back. Keep it on the pad and use less weight.' },
    { id: 'rear-fly', name: 'Rear shoulder fly', muscle: 'Rear shoulders', group: 'Shoulders', picks: [], kind: 'machine', kg: 5,
      load: { shoulder: 2, neck: 2, elbow: 1, wrist: 1, chest: 2, back: 1 }, moves: ['open', 'pull', 'grip'],
      about: 'Works the back of your shoulders. Good if you sit a lot.',
      setup: ['Set the seat so the handles are level with your shoulders', 'Put your chest on the pad', 'Keep your elbows a little bent'],
      steps: ['Open your arms out and back', 'Stop when they are in line with your shoulders', 'Come back slowly'],
      mistake: 'Lifting the shoulders to the ears. Keep your neck relaxed.' },
    { id: 'band-rotation', name: 'Band shoulder rotation', muscle: 'Deep shoulder', group: 'Shoulders', picks: [], kind: 'band',
      load: { shoulder: 1, elbow: 1, wrist: 1 }, moves: ['stand'],
      about: 'A small, gentle movement for the muscles that hold the shoulder.',
      setup: ['Fix a light band at elbow height', 'Stand sideways to it', 'Keep your elbow against your side, bent'],
      steps: ['Turn your forearm outward', 'Stop for one second', 'Come back slowly'],
      mistake: 'Moving the elbow away from your side. Go smaller and slower.' },
    { id: 'biceps-curl', name: 'Biceps curl', muscle: 'Biceps', group: 'Arms', picks: ['Biceps'], kind: 'machine', kg: 5,
      load: { elbow: 3, wrist: 2, shoulder: 1, neck: 1, chest: 1 }, moves: ['pull', 'grip'],
      about: 'Works the front of your arms while the pad holds them still.',
      setup: ['Set the seat so your arms lie flat on the pad', 'Hold the handles with palms up', 'Pick a light weight'],
      steps: ['Bend your elbows and bring the handles up', 'Stop for one second', 'Lower slowly'],
      mistake: 'Dropping the weight at the end. Keep control all the way down.' },
    { id: 'triceps-pushdown', name: 'Triceps pushdown', muscle: 'Triceps', group: 'Arms', picks: [], kind: 'machine', kg: 5,
      load: { elbow: 3, wrist: 2, shoulder: 1, chest: 1, back: 1, belly: 1, neck: 1 }, moves: ['push', 'grip', 'stand'],
      about: 'Works the back of your arms at the cable.',
      setup: ['Put the pulley high', 'Hold the bar, elbows against your sides', 'Stand tall'],
      steps: ['Push the bar down until your arms are straight', 'Stop for one second', 'Come back up slowly'],
      mistake: 'Moving the elbows forward. Only your forearms should move.' },
    { id: 'leg-press', name: 'Leg press', muscle: 'Quads, glutes', group: 'Legs', picks: [], kind: 'machine', kg: 10,
      load: { knee: 3, hip: 3, back: 2, ankle: 2, belly: 2, chest: 1 }, moves: ['kneebend', 'hipload', 'ankleload'],
      about: 'Strong legs with your back supported.',
      setup: ['Put your feet flat, as wide as your shoulders', 'Keep your lower back on the seat', 'Pick a light weight first'],
      steps: ['Bend your knees slowly', 'Stop before your hips lift off the seat', 'Push back, and do not lock your knees'],
      mistake: 'Going so low that your hips lift. Make the movement smaller.' },
    { id: 'leg-extension', name: 'Leg extension', muscle: 'Quads', group: 'Legs', picks: [], kind: 'machine', kg: 10,
      load: { knee: 3, hip: 1, ankle: 1, back: 1 }, moves: ['kneestraight', 'kneebend'],
      about: 'Works the front of your thighs, sitting down.',
      setup: ['Line your knees up with the turning point of the machine', 'Put the pad just above your feet', 'Hold the side handles'],
      steps: ['Straighten your legs slowly', 'Stop for one second', 'Lower slowly, about three seconds'],
      mistake: 'Kicking the weight up. If you need speed, it is too heavy.' },
    { id: 'leg-curl', name: 'Leg curl', muscle: 'Back of thighs', group: 'Legs', picks: [], kind: 'machine', kg: 10,
      load: { knee: 2, hip: 1, ankle: 1, back: 1 }, moves: ['kneebend'],
      about: 'Works the back of your thighs, sitting down.',
      setup: ['Line your knees up with the turning point of the machine', 'Put your ankles on the pad', 'Keep your back on the seat'],
      steps: ['Pull your heels down and back', 'Stop for one second', 'Come back slowly'],
      mistake: 'Letting the weight pull your legs back fast. Keep control.' },
    { id: 'hip-abduction', name: 'Hip opener machine', muscle: 'Side glutes', group: 'Legs', picks: [], kind: 'machine', kg: 10,
      load: { hip: 2, knee: 1, back: 1 }, moves: ['hipload'],
      about: 'Works the sides of your hips, which keep your knees steady.',
      setup: ['Sit tall with your back on the pad', 'Put the pads on the outside of your thighs', 'Pick a light weight'],
      steps: ['Push your legs apart', 'Stop for one second', 'Close slowly'],
      mistake: 'Letting the weights slam. Go slower on the way back.' },
    { id: 'glute-bridge', name: 'Glute bridge', muscle: 'Glutes', group: 'Legs', picks: [], kind: 'body',
      load: { hip: 2, back: 1, knee: 1, neck: 1, belly: 2, ankle: 1, chest: 1 }, moves: ['floor', 'hipload'],
      about: 'Lifts your hips from the floor. No weight needed.',
      setup: ['Lie on your back on a mat', 'Bend your knees, feet flat', 'Put your arms by your sides'],
      steps: ['Squeeze your glutes and lift your hips', 'Stop for one second', 'Lower slowly'],
      mistake: 'Arching the lower back at the top. Lift a little less.' },
    { id: 'clamshell', name: 'Clamshell', muscle: 'Side glutes', group: 'Legs', picks: [], kind: 'body',
      load: { hip: 1, knee: 1, back: 1, shoulder: 1, neck: 1 }, moves: ['floor'],
      about: 'A small, gentle movement for the hips, lying on your side.',
      setup: ['Lie on your side with your knees bent', 'Rest your head on your arm', 'Keep your feet together'],
      steps: ['Open your top knee like a shell', 'Stop for one second', 'Close slowly, then change side'],
      mistake: 'Rolling the hips back. Make the movement smaller.' },
    { id: 'seated-calf', name: 'Seated calf raise', muscle: 'Calves', group: 'Legs', picks: [], kind: 'machine', kg: 10,
      load: { ankle: 3, knee: 1 }, moves: ['ankleload'],
      about: 'Works your calves, sitting down.',
      setup: ['Put the pads on your thighs, near the knee', 'Put the front of your feet on the step', 'Pick a light weight'],
      steps: ['Lift your heels as high as you can', 'Stop for one second', 'Lower slowly'],
      mistake: 'Bouncing at the bottom. Slow down.' },
    { id: 'calf-raise', name: 'Standing calf raise', muscle: 'Calves', group: 'Legs', picks: [], kind: 'body',
      load: { ankle: 2, knee: 1, hip: 1, back: 1 }, moves: ['ankleload', 'stand'],
      about: 'Works your calves with your own body weight.',
      setup: ['Stand near a wall', 'Touch it with your fingers for balance', 'Feet as wide as your hips'],
      steps: ['Lift your heels', 'Stop for one second', 'Lower slowly'],
      mistake: 'Rolling the ankles outward. Push through the big toe.' },
    { id: 'pallof-press', name: 'Cable core press', muscle: 'Abs, core', group: 'Core', picks: ['Abs'], kind: 'machine', kg: 5,
      load: { back: 2, belly: 2, shoulder: 1, elbow: 1, wrist: 1, chest: 1, hip: 1 }, moves: ['push', 'stand', 'grip', 'backload'],
      about: 'Your core works to stop you from turning.',
      setup: ['Set the cable at chest height', 'Stand sideways to it', 'Hold the handle at your chest with both hands'],
      steps: ['Push the handle straight in front of you', 'Hold for two seconds without turning', 'Bring it back, then change side'],
      mistake: 'Letting the cable turn your shoulders. Use less weight.' },
    { id: 'dead-bug', name: 'Dead bug', muscle: 'Abs, core', group: 'Core', picks: ['Abs'], kind: 'body',
      load: { back: 1, belly: 2, hip: 1, shoulder: 2, neck: 1, chest: 1 }, moves: ['floor', 'overhead'],
      about: 'A slow core exercise that keeps your back on the floor.',
      setup: ['Lie on your back', 'Lift your knees above your hips', 'Point your arms at the ceiling'],
      steps: ['Lower one arm and the other leg slowly', 'Keep your lower back on the floor', 'Come back, then change side'],
      mistake: 'Letting the lower back lift. Lower your leg less.' },
    { id: 'bird-dog', name: 'Bird dog', muscle: 'Lower back, core', group: 'Core', picks: ['Abs'], kind: 'body',
      load: { back: 1, belly: 1, hip: 1, shoulder: 2, wrist: 2, knee: 2, neck: 1, elbow: 1, chest: 1 }, moves: ['floor', 'kneel'],
      about: 'A slow balance exercise for your back and core.',
      setup: ['Go on your hands and knees on a mat', 'Hands under shoulders, knees under hips', 'Look at the floor'],
      steps: ['Reach one arm forward and the other leg back', 'Hold for two seconds', 'Come back, then change side'],
      mistake: 'Turning the hips. Lift your leg lower.' },
    { id: 'bike', name: 'Easy cycling', muscle: 'Heart and legs', group: 'Cardio', picks: [], kind: 'cardio', one: true, mins: 5,
      load: { knee: 1, hip: 1, ankle: 1, back: 1, wrist: 1, neck: 1 }, moves: [],
      about: 'Easy on your joints. Good to warm up.',
      setup: ['Set the saddle so your knee stays a little bent at the bottom', 'Sit tall', 'Pick an easy level'],
      steps: ['Pedal at a pace where you can still talk', 'Keep your shoulders relaxed', 'Slow down for the last minute'],
      mistake: 'Pushing a hard level slowly. An easier level is kinder to your knees.' },
    { id: 'walk', name: 'Walking', muscle: 'Heart and legs', group: 'Cardio', picks: [], kind: 'cardio', one: true, mins: 5,
      load: { knee: 1, hip: 1, ankle: 1, back: 1 }, moves: ['stand'],
      about: 'Simple and gentle, on the treadmill or outside.',
      setup: ['Start slowly', 'Stand tall', 'Look ahead, not at your feet'],
      steps: ['Walk at a pace where you can still talk', 'Let your arms swing', 'Slow down for the last minute'],
      mistake: 'Holding on to the treadmill. Go slower instead.' },
    { id: 'elliptical', name: 'Elliptical', muscle: 'Heart, whole body', group: 'Cardio', picks: [], kind: 'cardio', one: true, mins: 5,
      load: { knee: 2, hip: 2, ankle: 2, back: 1, shoulder: 1, elbow: 1, wrist: 1, chest: 1 }, moves: ['stand', 'grip'],
      about: 'Moves your arms and legs without impact.',
      setup: ['Step on one foot at a time', 'Hold the fixed handles first', 'Pick an easy level'],
      steps: ['Keep your whole foot on the plate', 'Push and pull the handles', 'Stay at a pace where you can still talk'],
      mistake: 'Leaning on the handles. Stand tall.' },
    // Home strength: body weight
    { id: 'incline-push-up', name: 'Incline push-up', muscle: 'Chest, triceps', group: 'Chest', picks: ['Chest'], kind: 'body', place: 'both',
      load: { shoulder: 2, elbow: 2, wrist: 2, chest: 3, back: 1, belly: 2, neck: 1, ankle: 1 }, moves: ['push', 'stand'],
      about: 'A push-up with your hands on a bench or a table. Easier than on the floor.',
      setup: ['Pick a bench, a sofa or a table that cannot slide', 'Put your hands on the edge, a bit wider than your shoulders', 'Step back until your body is one straight line'],
      steps: ['Bend your elbows and bring your chest to the edge', 'Stop for one second', 'Push back until your arms are almost straight'],
      mistake: 'Letting the hips drop. Squeeze your belly, or use a higher edge.' },
    { id: 'knee-push-up', name: 'Knee push-up', muscle: 'Chest, triceps', group: 'Chest', picks: ['Chest'], kind: 'body', place: 'both',
      load: { shoulder: 2, elbow: 2, wrist: 3, chest: 3, back: 1, belly: 2, knee: 2, neck: 1 }, moves: ['push', 'floor', 'kneel'],
      about: 'A push-up with your knees on the floor.',
      setup: ['Kneel on a mat or a folded towel', 'Put your hands under your shoulders, a bit wider', 'Walk your hands forward until your body is straight from head to knees'],
      steps: ['Bend your elbows and lower your chest', 'Stop just above the floor', 'Push back up slowly'],
      mistake: 'Lifting the hips to the ceiling. Keep head, hips and knees in one line.' },
    { id: 'chair-squat', name: 'Chair squat', muscle: 'Quads, glutes', group: 'Legs', picks: [], kind: 'body', place: 'both',
      load: { knee: 2, hip: 2, ankle: 2, back: 1, belly: 1, chest: 1 }, moves: ['kneebend', 'hipload', 'ankleload', 'stand'],
      about: 'Sit down and stand up. Good for legs and balance.',
      setup: ['Put a strong chair against a wall', 'Stand in front of it, feet as wide as your shoulders', 'Hold your arms in front of you'],
      steps: ['Push your hips back and go down slowly', 'Touch the chair lightly, do not drop', 'Push through your whole foot and stand up'],
      mistake: 'Letting the knees fall inward. Keep them above your toes.' },
    { id: 'step-up', name: 'Step-up', muscle: 'Quads, glutes', group: 'Legs', picks: [], kind: 'body', place: 'both',
      load: { knee: 3, hip: 3, ankle: 2, back: 1, belly: 1, chest: 1 }, moves: ['kneebend', 'hipload', 'ankleload', 'stand'],
      about: 'Going up one step, one leg at a time.',
      setup: ['Use a low, solid step or the bottom stair', 'Stand near a wall or rail for balance', 'Put one whole foot on the step'],
      steps: ['Push through that foot and stand up on the step', 'Stop for one second', 'Step down slowly, then change leg'],
      mistake: 'Jumping up from the back foot. Let the front leg do the work.' },
    { id: 'wall-sit', name: 'Wall sit', muscle: 'Quads', group: 'Legs', picks: [], kind: 'body', place: 'both', secs: 20, one: true,
      load: { knee: 3, hip: 2, ankle: 2, back: 1, belly: 2, chest: 2 }, moves: ['kneebend', 'hipload', 'ankleload', 'stand'],
      about: 'You sit against a wall and hold.',
      setup: ['Stand with your back against a wall', 'Walk your feet forward, as wide as your hips', 'Wear shoes that do not slip'],
      steps: ['Slide down until it feels like work, no lower than a chair', 'Hold still and keep breathing', 'Slide up slowly at the end'],
      mistake: 'Holding your breath. Breathe slowly the whole time.' },
    { id: 'side-leg-lift', name: 'Side leg lift', muscle: 'Side glutes', group: 'Legs', picks: [], kind: 'body', place: 'both',
      load: { hip: 2, knee: 1, back: 1, shoulder: 1, elbow: 1, neck: 1 }, moves: ['floor', 'hipload'],
      about: 'Works the side of your hips, lying down.',
      setup: ['Lie on your side, legs straight', 'Rest your head on your arm', 'Bend the bottom leg a little for balance'],
      steps: ['Lift the top leg slowly, not very high', 'Stop for one second', 'Lower slowly, then change side'],
      mistake: 'Rolling back. Keep your hips one above the other.' },
    { id: 'standing-leg-lift', name: 'Standing leg lift', muscle: 'Side glutes', group: 'Legs', picks: [], kind: 'body', place: 'both',
      load: { hip: 2, knee: 1, ankle: 2, back: 1 }, moves: ['stand', 'hipload', 'ankleload'],
      about: 'Works the side of your hips, standing up.',
      setup: ['Stand next to a wall or a chair', 'Hold it with one hand', 'Stand tall, feet together'],
      steps: ['Lift the outside leg to the side', 'Stop for one second', 'Lower slowly, then change side'],
      mistake: 'Leaning to the other side. Lift the leg less high.' },
    { id: 'plank', name: 'Plank', muscle: 'Abs, core', group: 'Core', picks: ['Abs'], kind: 'body', place: 'both', secs: 20, one: true,
      load: { back: 2, belly: 3, shoulder: 2, elbow: 2, wrist: 1, chest: 2, neck: 1, hip: 1, ankle: 1 }, moves: ['floor', 'kneel', 'push', 'backload'],
      about: 'You hold your body in one straight line.',
      setup: ['Lie on your belly on a mat', 'Put your elbows under your shoulders', 'Put your toes on the floor'],
      steps: ['Lift your body into one straight line', 'Squeeze your belly and glutes, and hold', 'Keep breathing, then come down slowly'],
      mistake: 'Letting the lower back sink. Stop earlier, or put your knees down.' },
    // Home strength: band or dumbbells. kg is the weight of ONE dumbbell.
    { id: 'band-pull-apart', name: 'Band pull-apart', muscle: 'Rear shoulders', group: 'Shoulders', picks: [], kind: 'band', place: 'both',
      load: { shoulder: 2, elbow: 1, wrist: 1, neck: 2, chest: 2, back: 1 }, moves: ['open', 'pull', 'stand'],
      about: 'Opens your chest and works the back of your shoulders.',
      setup: ['Hold a light band in front of you at chest height', 'Hands as wide as your shoulders', 'Stand tall, arms almost straight'],
      steps: ['Pull the band apart', 'Squeeze your shoulder blades for one second', 'Come back slowly'],
      mistake: 'Lifting the shoulders to the ears. Keep them low, or use a lighter band.' },
    { id: 'db-floor-press', name: 'Dumbbell floor press', muscle: 'Chest, triceps', group: 'Chest', picks: ['Chest'], kind: 'dumbbell', two: true, place: 'both', kg: 3,
      load: { shoulder: 2, elbow: 2, wrist: 2, chest: 3, neck: 1, back: 1, belly: 1 }, moves: ['push', 'grip', 'floor'],
      about: 'A chest press lying on the floor. The floor protects your shoulders.',
      setup: ['Lie on your back, knees bent', 'Hold one dumbbell in each hand above your chest', 'Keep your elbows a little away from your body'],
      steps: ['Lower until your elbows touch the floor softly', 'Stop for one second', 'Push up until your arms are almost straight'],
      mistake: 'Dropping the elbows on the floor. Go down slowly.' },
    { id: 'db-row', name: 'Dumbbell row', muscle: 'Upper back', group: 'Back', picks: ['Lats'], kind: 'dumbbell', place: 'both', kg: 3,
      load: { shoulder: 2, elbow: 2, wrist: 2, back: 2, neck: 1, chest: 2, belly: 2, hip: 1, knee: 2 }, moves: ['pull', 'grip', 'backload', 'kneel'],
      about: 'Works your back, one arm at a time.',
      setup: ['Put one hand and one knee on a bench or sofa', 'Keep your back flat', 'Hold the dumbbell with a straight arm'],
      steps: ['Pull your elbow up along your side', 'Stop for one second', 'Lower slowly, then change side'],
      mistake: 'Turning the body to lift the weight. Use a lighter dumbbell.' },
    { id: 'db-curl', name: 'Dumbbell curl', muscle: 'Biceps', group: 'Arms', picks: ['Biceps'], kind: 'dumbbell', two: true, place: 'both', kg: 2,
      load: { elbow: 3, wrist: 2, shoulder: 1, neck: 1, chest: 1, back: 1, belly: 1 }, moves: ['pull', 'grip', 'stand'],
      about: 'Works the front of your arms.',
      setup: ['Stand tall, one dumbbell in each hand', 'Palms forward', 'Keep your elbows against your sides'],
      steps: ['Bend your elbows and lift the dumbbells', 'Stop for one second', 'Lower slowly'],
      mistake: 'Swinging the body. Use a lighter weight.' },
    { id: 'db-side-raise', name: 'Dumbbell side raise', muscle: 'Side shoulders', group: 'Shoulders', picks: [], kind: 'dumbbell', two: true, place: 'both', kg: 1,
      load: { shoulder: 3, neck: 2, elbow: 1, wrist: 2, chest: 2, back: 1 }, moves: ['open', 'grip', 'stand'],
      about: 'Works the side of your shoulders. Very light weights are enough.',
      setup: ['Stand tall, one dumbbell in each hand', 'Bend your elbows a little', 'Keep your shoulders low'],
      steps: ['Lift your arms to the side, no higher than your shoulders', 'Stop for one second', 'Lower slowly'],
      mistake: 'Lifting too high or too heavy. Stop at shoulder height.' },
    { id: 'db-goblet-squat', name: 'Goblet squat', muscle: 'Quads, glutes', group: 'Legs', picks: [], kind: 'dumbbell', place: 'both', kg: 4,
      load: { knee: 3, hip: 3, ankle: 2, back: 2, belly: 2, chest: 2, shoulder: 2, elbow: 2, wrist: 2, neck: 1 }, moves: ['kneebend', 'hipload', 'ankleload', 'backload', 'grip', 'stand'],
      about: 'A squat with one dumbbell in front of your chest.',
      setup: ['Hold one dumbbell with both hands, close to your chest', 'Stand with your feet as wide as your shoulders', 'Turn your toes out a little'],
      steps: ['Push your hips back and bend your knees', 'Go down only as far as it feels good', 'Push through your whole foot and stand up'],
      mistake: 'Rounding the back. Keep your chest up and go less low.' },
    // Cardio
    { id: 'march', name: 'Marching on the spot', muscle: 'Heart and legs', group: 'Cardio', picks: [], kind: 'cardio', place: 'both', mins: 5, one: true,
      load: { knee: 1, hip: 2, ankle: 1, back: 1, chest: 1 }, moves: ['stand', 'hipload'],
      about: 'Walking on the spot. No equipment needed.',
      setup: ['Stand tall on a flat floor', 'Wear shoes that do not slip', 'Keep a wall or chair close for balance'],
      steps: ['Lift one knee, then the other', 'Let your arms swing', 'Slow down for the last minute'],
      mistake: 'Leaning back. Lift your knees less high.' },
    { id: 'jumping-jacks', name: 'Jumping jacks', muscle: 'Heart, whole body', group: 'Cardio', picks: [], kind: 'cardio', place: 'both', mins: 3,
      load: { knee: 3, hip: 3, ankle: 3, back: 2, belly: 2, chest: 3, shoulder: 2, elbow: 1, neck: 2 }, moves: ['overhead', 'stand', 'ankleload', 'hipload', 'kneebend'],
      about: 'Jumps with open arms and legs. This one is hard on the joints.',
      setup: ['Pick a flat floor with space around you', 'Wear sport shoes', 'Stand with your feet together, arms down'],
      steps: ['Jump and open your arms and legs', 'Jump back and close them', 'Land softly with bent knees'],
      mistake: 'Landing hard. Go slower, or step to the side and do not jump.' },
    { id: 'run', name: 'Easy run', muscle: 'Heart and legs', group: 'Cardio', picks: [], kind: 'cardio', place: 'both', mins: 5, one: true,
      load: { knee: 3, hip: 3, ankle: 3, back: 2, belly: 2, chest: 3, neck: 2 }, moves: ['stand', 'ankleload', 'hipload', 'kneebend'],
      about: 'A slow run where you can still talk.',
      setup: ['Wear running shoes', 'Walk for two minutes first', 'Pick a flat and even way'],
      steps: ['Take short, light steps', 'Stay at a pace where you can still talk', 'Walk for the last minute'],
      mistake: 'Starting too fast. Slow down until you can talk.' },
    { id: 'incline-walk', name: 'Uphill walk', muscle: 'Heart, glutes', group: 'Cardio', picks: [], kind: 'cardio', place: 'gym', mins: 5, one: true,
      load: { knee: 2, hip: 2, ankle: 2, back: 1, chest: 2 }, moves: ['stand', 'ankleload', 'hipload'],
      about: 'Walking uphill on the treadmill. Hard work without running.',
      setup: ['Start flat and slow', 'Put on the safety clip', 'Raise the slope a little at a time'],
      steps: ['Walk with your whole foot on the belt', 'Stand tall and let your arms swing', 'Make it flat again for the last minute'],
      mistake: 'Hanging on the handles. Lower the slope instead.' },
    { id: 'rowing', name: 'Rowing machine', muscle: 'Heart, whole body', group: 'Cardio', picks: [], kind: 'cardio', place: 'gym', mins: 5,
      load: { knee: 2, hip: 2, ankle: 2, back: 3, belly: 2, chest: 2, shoulder: 2, elbow: 2, wrist: 2, neck: 1 }, moves: ['pull', 'grip', 'backload', 'kneebend', 'hipload'],
      about: 'Works your legs, back and arms together.',
      setup: ['Fix your feet with the straps', 'Pick an easy level', 'Sit tall and hold the handle'],
      steps: ['Push with your legs first', 'Then pull the handle to your lower ribs', 'Go back slowly: arms, body, legs'],
      mistake: 'Pulling with a round back. Sit tall and push with the legs.' },
    { id: 'stairs', name: 'Stair climber', muscle: 'Heart, legs', group: 'Cardio', picks: [], kind: 'cardio', place: 'gym', mins: 5, one: true,
      load: { knee: 3, hip: 3, ankle: 2, back: 1, chest: 2, belly: 1 }, moves: ['kneebend', 'hipload', 'ankleload', 'stand'],
      about: 'Climbing stairs on a machine.',
      setup: ['Start at the slowest level', 'Hold the rails lightly', 'Put your whole foot on the step'],
      steps: ['Climb with small, steady steps', 'Stand tall', 'Slow down for the last minute'],
      mistake: 'Leaning on the rails. Pick a slower level.' },
    // Stretching: secs is the hold. sides: 2 means left, then right.
    { id: 'neck-stretch', name: 'Neck stretch', muscle: 'Neck', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 20, sides: 2, one: true,
      load: { neck: 2, shoulder: 1 }, moves: [],
      about: 'A soft stretch for the side of your neck.',
      setup: ['Sit or stand tall', 'Let your shoulders hang', 'Look straight ahead'],
      steps: ['Bring one ear toward your shoulder', 'Stop when you feel a light pull', 'Hold, breathe, and come back slowly'],
      mistake: 'Pulling the head with your hand. The weight of the head is enough.' },
    { id: 'shoulder-stretch', name: 'Shoulder stretch', muscle: 'Rear shoulders', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 20, sides: 2, one: true,
      load: { shoulder: 2, elbow: 1 }, moves: [],
      about: 'Stretches the back of your shoulder.',
      setup: ['Stand or sit tall', 'Bring one arm across your chest', 'Hold it with your other arm'],
      steps: ['Pull the arm softly toward you', 'Keep your shoulder low', 'Hold and breathe'],
      mistake: 'Pressing on the elbow. Hold the arm just above it.' },
    { id: 'chest-stretch', name: 'Chest opener', muscle: 'Chest', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 20, one: true,
      load: { shoulder: 2, chest: 2, elbow: 1, neck: 1 }, moves: ['open'],
      about: 'Opens the front of your chest.',
      setup: ['Stand in a doorway', 'Put your forearms on the frame, elbows below your shoulders', 'Put one foot in front'],
      steps: ['Lean forward a little', 'Stop when you feel a light pull in your chest', 'Hold and breathe'],
      mistake: 'Leaning too far. The front of the shoulder should not hurt.' },
    { id: 'triceps-stretch', name: 'Triceps stretch', muscle: 'Back of the arms', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 20, sides: 2, one: true,
      load: { shoulder: 3, elbow: 2, neck: 1, chest: 1 }, moves: ['overhead'],
      about: 'Stretches the back of your arm.',
      setup: ['Sit or stand tall', 'Lift one arm and bend the elbow', 'Put your hand behind your neck'],
      steps: ['Hold the elbow with your other hand', 'Guide it back softly', 'Hold and breathe'],
      mistake: 'Pushing the head forward. Keep your neck long.' },
    { id: 'hip-stretch', name: 'Kneeling hip stretch', muscle: 'Front of the hip', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 20, sides: 2, one: true,
      load: { hip: 2, knee: 3, ankle: 1, back: 1, belly: 2 }, moves: ['floor', 'kneel', 'kneebend', 'hipload'],
      about: 'Stretches the front of your hip. Good if you sit a lot.',
      setup: ['Kneel on a soft mat', 'Put one foot in front, knee above the ankle', 'Hold a chair for balance'],
      steps: ['Move your hips forward a little', 'Keep your back tall', 'Hold and breathe'],
      mistake: 'Arching the lower back. Squeeze your glutes and move less.' },
    { id: 'hamstring-stretch', name: 'Hamstring stretch', muscle: 'Back of thighs', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 30, sides: 2, one: true,
      load: { hip: 2, knee: 1, back: 1 }, moves: ['floor'],
      about: 'Stretches the back of your leg while your back rests.',
      setup: ['Lie on your back next to a wall or door frame', 'Put one heel up on the wall', 'Keep the other leg on the floor'],
      steps: ['Straighten the leg until you feel a light pull', 'Keep your hips on the floor', 'Hold and breathe'],
      mistake: 'Locking the knee. Keep it a little bent.' },
    { id: 'knee-hug', name: 'Knee hug', muscle: 'Glutes, lower back', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 20, sides: 2, one: true,
      load: { hip: 2, knee: 2, back: 1, neck: 1, belly: 1, shoulder: 1, elbow: 1, wrist: 1 }, moves: ['floor'],
      about: 'A soft stretch for your glutes and lower back.',
      setup: ['Lie on your back', 'Bend both knees', 'Keep your head on the floor'],
      steps: ['Bring one knee toward your chest', 'Hold behind the thigh with both hands', 'Breathe, then lower slowly'],
      mistake: 'Pulling hard. Let the leg come only as far as it wants.' },
    { id: 'back-twist', name: 'Lying back twist', muscle: 'Back, waist', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 20, sides: 2, one: true,
      load: { back: 2, hip: 3, knee: 1, shoulder: 1, neck: 1, belly: 2, chest: 1 }, moves: ['floor', 'backload', 'open'],
      about: 'A slow turn for your back, lying down.',
      setup: ['Lie on your back', 'Bend your knees, feet flat', 'Open your arms to the side'],
      steps: ['Let both knees go slowly to one side', 'Keep your shoulders on the floor', 'Hold, breathe, and come back slowly'],
      mistake: 'Pushing the knees down. Put a pillow under them.' },
    { id: 'cat-cow', name: 'Cat and cow', muscle: 'Back', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 30, one: true,
      load: { back: 2, neck: 2, wrist: 2, elbow: 1, shoulder: 1, knee: 2, hip: 1, belly: 1, chest: 1 }, moves: ['floor', 'kneel'],
      about: 'Moves your back slowly up and down.',
      setup: ['Go on your hands and knees', 'Hands under shoulders, knees under hips', 'Look at the floor'],
      steps: ['Breathe out and round your back', 'Breathe in and let your belly go down a little', 'Move slowly from one to the other'],
      mistake: 'Going too far. Make small, slow movements.' },
    { id: 'child-pose', name: 'Child’s pose', muscle: 'Back, shoulders', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 30, one: true,
      load: { knee: 3, hip: 2, ankle: 2, back: 1, shoulder: 2, neck: 1, belly: 1 }, moves: ['floor', 'kneel', 'overhead', 'kneebend'],
      about: 'A resting stretch for your back and shoulders.',
      setup: ['Kneel on a soft mat', 'Bring your big toes together', 'Open your knees a little'],
      steps: ['Sit back toward your heels', 'Slide your hands forward on the floor', 'Rest your head and breathe'],
      mistake: 'Forcing the hips down. Put a pillow between your heels and hips.' },
    { id: 'calf-stretch', name: 'Calf stretch', muscle: 'Calves', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 30, sides: 2, one: true,
      load: { ankle: 2, knee: 1, hip: 1, back: 1 }, moves: ['stand', 'ankleload'],
      about: 'Stretches the back of your lower leg.',
      setup: ['Stand facing a wall', 'Put your hands on it', 'Step one foot back'],
      steps: ['Keep the back leg straight, heel on the floor', 'Bend the front knee until you feel a light pull', 'Hold and breathe'],
      mistake: 'Turning the back foot out. Point it at the wall.' },
    { id: 'quad-stretch', name: 'Quad stretch', muscle: 'Front of thighs', group: 'Stretching', picks: [], kind: 'stretch', place: 'both', secs: 20, sides: 2, one: true,
      load: { knee: 3, hip: 2, ankle: 2, back: 1, shoulder: 1 }, moves: ['stand', 'ankleload'],
      about: 'Stretches the front of your thigh.',
      setup: ['Stand next to a wall and hold it', 'Bend one knee behind you', 'Hold that foot, or your trouser leg'],
      steps: ['Keep your knees close together', 'Stand tall and squeeze your glutes', 'Hold and breathe'],
      mistake: 'Pulling the heel hard. Stop at a light pull.' }
  ];
  var BY = {};
  EX.forEach(function (e) { BY[e.id] = e; e.place = e.place || (e.kind === 'machine' || e.id === 'bike' || e.id === 'elliptical' ? 'gym' : 'both'); });

  // ---- Where they train: { at: 'gym' | 'home', gear: ['band', 'dumbbell'] } -----------------
  /** Can they do it there? At the gym there is everything. This says nothing about safety: that is blocked(). */
  function fits(id, place) {
    var e = BY[id];
    if (!e || !place || place.at !== 'home') return !!e;
    return e.place === 'both' && (e.kind !== 'band' && e.kind !== 'dumbbell' || (place.gear || []).indexOf(e.kind) >= 0);
  }
  /** Stretches and minutes are not part of the strength lists. */
  function strength(e) { return e.kind !== 'cardio' && e.kind !== 'stretch'; }

  // ---- Workout shapes: each slot takes the first exercise that is safe ----------------------
  var SLOT = {
    push: ['chest-press', 'wall-push-up'], push2: ['chest-fly', 'chest-press', 'wall-push-up'],
    pullA: ['lat-pulldown', 'supported-row', 'band-row'], pullB: ['seated-row', 'supported-row', 'band-row'],
    shoulderA: ['shoulder-press', 'rear-fly', 'band-rotation'], shoulderB: ['rear-fly', 'band-rotation'],
    biceps: ['biceps-curl'], triceps: ['triceps-pushdown'],
    quadA: ['leg-press', 'leg-curl', 'glute-bridge', 'clamshell'], quadB: ['leg-extension', 'glute-bridge', 'clamshell'], ham: ['leg-curl', 'glute-bridge', 'clamshell'],
    glute: ['hip-abduction', 'glute-bridge', 'clamshell'], glute2: ['glute-bridge', 'clamshell'],
    calf: ['seated-calf', 'calf-raise'], core: ['pallof-press', 'dead-bug', 'bird-dog'], core2: ['dead-bug', 'bird-dog', 'pallof-press'],
    hLegA: ['db-goblet-squat', 'chair-squat', 'glute-bridge', 'clamshell'], hPushA: ['db-floor-press', 'incline-push-up', 'wall-push-up'], hPullA: ['db-row', 'band-row', 'bird-dog'],
    hSide: ['side-leg-lift', 'standing-leg-lift', 'clamshell'], hShoulder: ['db-side-raise', 'band-pull-apart', 'band-rotation'], hCoreA: ['dead-bug', 'bird-dog', 'plank'],
    hLegB: ['step-up', 'glute-bridge', 'clamshell'], hPushB: ['knee-push-up', 'incline-push-up', 'wall-push-up'], hPullB: ['band-row', 'db-row', 'bird-dog'],
    hGlute: ['glute-bridge', 'side-leg-lift', 'clamshell'], hArms: ['db-curl', 'band-pull-apart'], hCalf: ['calf-raise'], hCoreB: ['plank', 'dead-bug', 'bird-dog']
  };
  var ROUTINES = {
    'Upper body A': ['push', 'pullA', 'shoulderA', 'pullB', 'biceps', 'core'],
    'Lower body A': ['quadA', 'ham', 'glute', 'calf', 'core'],
    'Upper body B': ['pullB', 'push2', 'shoulderB', 'pullA', 'triceps', 'core2'],
    'Lower body B': ['quadB', 'glute2', 'ham', 'glute', 'calf', 'core2'],
    'Full body A': ['quadA', 'push', 'pullA', 'glute', 'shoulderA', 'core'],
    'Full body B': ['ham', 'pullB', 'push2', 'quadB', 'shoulderB', 'core2'],
    'Home A': ['hLegA', 'hPushA', 'hPullA', 'hSide', 'hShoulder', 'hCoreA'],
    'Home B': ['hLegB', 'hPushB', 'hPullB', 'hGlute', 'hArms', 'hCalf', 'hCoreB']
  };
  var STRETCH = {
    'Full body stretch': ['neck-stretch', 'shoulder-stretch', 'chest-stretch', 'triceps-stretch', 'cat-cow', 'child-pose', 'back-twist', 'knee-hug', 'hamstring-stretch', 'hip-stretch', 'quad-stretch', 'calf-stretch'],
    'Upper body stretch': ['neck-stretch', 'shoulder-stretch', 'chest-stretch', 'triceps-stretch', 'cat-cow', 'child-pose', 'back-twist'],
    'Lower body stretch': ['hip-stretch', 'quad-stretch', 'calf-stretch', 'hamstring-stretch', 'knee-hug', 'back-twist']
  };
  var STRETCH_TWICE = { 'Upper body stretch': ['chest-stretch', 'cat-cow'] }; // short ones, to get to about 6 minutes
  /** Every name EasyFit gives to a workout. */
  var NAMES = Object.keys(ROUTINES).concat(Object.keys(STRETCH), ['My stretches', 'Cardio', 'Free workout']);
  /** The name of a suggested workout at this place: gym workouts become Home A or Home B, one after the other through the week. */
  function nameAt(name, place) { return place && place.at === 'home' && !/^Home/.test(name) ? (/^Lower|^Full body B/.test(name) ? 'Home B' : 'Home A') : name; }
  function routineNames(days) { return days >= 4 ? ['Upper body A', 'Lower body A', 'Upper body B', 'Lower body B'] : ['Full body A', 'Full body B']; }

  // ---- Safety check -------------------------------------------------------------------------
  function daysSince(iso, now) {
    if (!iso) return null;
    var t = new Date(iso + 'T12:00:00').getTime();
    return isNaN(t) ? null : Math.floor(((now || new Date()).getTime() - t) / 86400000);
  }
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  /** Is the check-up answered well enough to make a plan? Returns what is missing, or ''. */
  function missing(h) {
    if (!h || !(h.weight > 0) || !(h.height > 0) || !(h.age > 0)) return 'body';
    if (!h.exp) return 'exp';
    if (!h.stopsAnswered) return 'stops';
    if (h.surgery !== 'yes' && h.surgery !== 'no') return 'surgery';
    if (h.surgery === 'yes' && !(h.surgeries || []).length) return 'surgeryArea';
    if (h.surgery === 'yes' && h.surgeries.some(function (s) { return !s.cleared; })) return 'cleared';
    if (h.pain !== 'yes' && h.pain !== 'no') return 'pain';
    if (h.pain === 'yes' && !(h.pains || []).length) return 'painArea';
    return '';
  }

  /**
   * The safety check. status: 'todo' (questions not answered), 'stop' (no workout now), 'adapted' or 'ok'.
   * caps: the most load each area may get (0 to 3). why: short reasons to show. ask: what to do next.
   */
  function check(h, now) {
    var out = { status: 'ok', caps: {}, moves: {}, maxKg: 15, kgBy: 'mine', why: [], ask: [], limited: false, baseline: 0, areas: [] };
    if (missing(h)) { out.status = 'todo'; return out; }
    now = now || new Date();
    var stop = function (why, ask) { out.status = 'stop'; out.why.push(why); if (ask && out.ask.indexOf(ask) < 0) out.ask.push(ask); };
    var cap = function (area, n) { out.caps[area] = Math.min(out.caps[area] == null ? 3 : out.caps[area], n); out.limited = true; if (out.areas.indexOf(area) < 0) out.areas.push(area); };
    var DOC = 'Talk to your doctor or physio before you train. Ask them which exercises you can do.';

    (h.stops || []).forEach(function (s) {
      if (!STOPS[s]) return;
      stop(STOPS[s] + '.', s === 'chest' || s === 'faint' || s === 'numb'
        ? 'If it is happening now, call emergency services: 15 or 112 in France. If it is over, see a doctor before you train.'
        : s === 'baby' ? 'Ask your doctor or midwife which exercises are right for you now.' : 'See a doctor before you train.');
    });
    if (h.age < 16) stop('You are under 16.', 'Train with a coach or a parent who can help you on the machines.');

    if (h.surgery === 'yes') h.surgeries.forEach(function (s) {
      var name = AREAS[s.area], d = daysSince(s.date, now), ok = s.cleared === 'yes';
      if (d != null && d < 0) d = 0; // a date in the future: treat as brand new
      out.surgery = true;
      if (s.area === 'other' || !name) return stop('EasyFit has no safe rules for this surgery.', DOC);
      if (s.area === 'back' && (d == null || d < 183)) return stop(d == null ? 'Back surgery, with no date.' : 'Back surgery less than 6 months ago.', 'Follow the exercises from your physio for now. Come back when they say the gym is fine.');
      if (!ok && (s.area === 'back' || s.area === 'belly' || s.area === 'chest')) return stop(name + ' surgery, and no yes from a doctor or physio yet.', DOC);
      if (!ok && (d == null || d < 90)) return stop(name + ' surgery ' + (d == null ? 'with no date' : 'less than 3 months ago') + ', and no yes from a doctor or physio yet.', DOC);
      if (!ok) { cap(s.area, 0); out.why.push(name + ' surgery without a yes from a doctor or physio: no exercise for this area.'); out.ask.push('Ask your doctor or physio if you can train your ' + lower(name) + ' again.'); return; }
      if (d == null || d < 90) { cap(s.area, 0); out.why.push(name + ' surgery ' + (d == null ? 'with no date' : 'less than 3 months ago') + ': the app leaves this area to your physio.'); return; }
      if (d < 365) { cap(s.area, 1); out.why.push(name + ' surgery less than a year ago: only gentle exercises for this area.'); return; }
      cap(s.area, 2); out.why.push(name + ' surgery more than a year ago: no hard exercises for this area.');
    });

    if (h.pain === 'yes') h.pains.forEach(function (p) {
      var name = AREAS[p.area], n = +p.score || 0;
      out.baseline = Math.max(out.baseline, n);
      if (n >= 7) return stop('Strong pain today: ' + n + ' out of 10' + (name && p.area !== 'other' ? ' (' + lower(name) + ')' : '') + '.', 'Rest this area and see a doctor or physio.');
      if (p.area === 'other' || !name) return stop('EasyFit has no safe rules for pain in this area.', DOC);
      if (p.area === 'chest') return stop('Pain in the chest.', 'See a doctor before you train. If it is happening now, call 15 or 112 in France.');
      if (n >= 4) { cap(p.area, 1); out.why.push(name + ' pain at ' + n + ' out of 10: only gentle exercises for this area.'); return; }
      cap(p.area, 2); out.why.push(name + ' pain at ' + n + ' out of 10: no hard exercises for this area.');
    });

    // The report always wins: movements to avoid, and the heaviest weight.
    var rep = h.report || {};
    (rep.avoid || []).forEach(function (m) { if (MOVES[m]) { out.moves[m] = true; out.limited = true; } });
    if ((rep.avoid || []).length) out.why.push('Your report says to avoid: ' + rep.avoid.filter(function (m) { return MOVES[m]; }).map(function (m) { return lower(MOVES[m]); }).join(', ') + '.');
    if (h.limitKg > 0) out.maxKg = +h.limitKg;
    if (rep.maxKg > 0) { if (+rep.maxKg <= out.maxKg) out.kgBy = 'report'; out.maxKg = Math.min(out.maxKg, +rep.maxKg); out.why.push('Your report says ' + rep.maxKg + ' kg at most.'); }
    if (h.age >= 65) { out.older = true; out.why.push('Fewer sets and longer rest to start gently.'); }
    if (out.status !== 'stop' && out.limited) out.status = 'adapted';
    return out;
  }

  /** Why this exercise is not for them now, or '' when it is fine. hurt: { id: ISO date } of exercises that hurt. */
  function blocked(id, c, hurt, now) {
    var e = BY[id];
    if (!e) return 'Unknown exercise';
    if (c.status === 'todo') return '';
    if (c.status === 'stop') return 'No workout for now';
    for (var a in c.caps) if ((e.load[a] || 0) > c.caps[a]) return 'Too much for your ' + lower(AREAS[a]);
    for (var i = 0; i < e.moves.length; i++) if (c.moves[e.moves[i]]) return 'Your report says to avoid: ' + lower(MOVES[e.moves[i]]);
    if (e.kg && capKg(e, c) < stepKg(e)) return 'Your weight limit is too low for this ' + (e.kind === 'dumbbell' ? 'exercise' : 'machine');
    var d = hurt && hurt[id] ? daysSince(hurt[id], now) : null;
    if (d != null && d < 14) return 'It hurt last time. Try again in ' + (14 - Math.max(d, 0)) + ' days';
    return '';
  }
  function gentle(id, c) { return Object.keys(BY[id].load).some(function (a) { return c.caps[a] != null; }); }
  function safe(c, hurt, now, place) { return c.status === 'todo' || c.status === 'stop' ? [] : EX.filter(function (e) { return fits(e.id, place) && !blocked(e.id, c, hurt, now); }).map(function (e) { return e.id; }); }

  // ---- The workout --------------------------------------------------------------------------
  // Machines go up by 2.5 kg, dumbbells by 1 kg: also the lightest weight there is.
  function stepKg(e) { return e.kind === 'dumbbell' ? 1 : 2.5; }
  /** The heaviest weight for one hand or one machine. Two dumbbells: half of the limit each. */
  function capKg(e, c) { return e.two ? c.maxKg / 2 : c.maxKg; }
  function roundKg(x, e) { var s = e ? stepKg(e) : 2.5; return Math.floor(x / s + 1e-6) * s; }
  function firstKg(id, c) { var e = BY[id], soft = e.kind === 'dumbbell' ? Math.floor(e.kg / 2) : 5; return !e.kg ? 0 : Math.max(stepKg(e), Math.min(gentle(id, c) ? soft : e.kg, roundKg(capKg(e, c), e))); }
  // ---- Sets: { kg, reps, w: warm-up, d: done }. In the log a finished set is { kg, reps, w }. ----
  var SETS_MAX = 10;
  /** The table for one exercise. Reps start at the low end of the plan ("8-12" is 8), holds in seconds. */
  function rows(i) { var out = []; for (var k = 0; k < i.sets; k++) out.push({ kg: i.kg || 0, reps: i.mins ? 0 : i.secs || parseInt(i.reps, 10) || 0, w: false, d: false }); return out; }
  /** A workout in progress from an older version had only ticks. Its finished sets have no reps: nothing is made up. */
  function oldRows(i) { return (i.sd || []).map(function (d) { return { kg: i.kg || 0, reps: d || i.mins ? 0 : i.secs || parseInt(i.reps, 10) || 0, w: false, d: d }; }); }
  function working(l) { return (l || []).filter(function (r) { return !r.w; }); }
  /** One exercise for the log. kg, sets and done count the real sets, not the warm-ups. */
  function logItem(i) {
    var done = i.rows.filter(function (r) { return r.d; }), w = working(done), out = { id: i.id, kg: w.reduce(function (m, r) { return Math.max(m, r.kg); }, 0), sets: working(i.rows).length, mins: i.mins, done: w.length };
    // Cardio: the minutes that were really done (r.s: seconds). A tick by hand, without the timer, counts as planned.
    var s = done.reduce(function (n, r) { return n + (r.s || 0); }, 0); if (i.mins && s) out.mins = Math.max(1, Math.round(s / 60));
    if (!i.mins) out.list = done.map(function (r) { return { kg: r.kg, reps: r.reps, w: !!r.w }; });
    return out;
  }
  /** kg × reps of all finished sets without the warm-ups, twice for two dumbbells. Old workouts have no reps: 0. */
  function volume(id, list) { var e = BY[id]; return !e || !e.kg ? 0 : working(list).reduce(function (n, r) { return n + r.kg * r.reps; }, 0) * (e.two ? 2 : 1); }
  /** The same set of the last workout with this exercise: { kg, reps } (reps 0 when that workout did not save them), or null. */
  function lastSet(id, n, warm, log) {
    for (var i = (log || []).length - 1; i >= 0; i--) for (var j = 0; j < log[i].items.length; j++) {
      var x = log[i].items[j]; if (x.id !== id) continue;
      if (x.list) return x.list.filter(function (r) { return !!r.w === !!warm; })[n] || null;
      return !warm && n < x.done ? { kg: x.kg || 0, reps: 0 } : null;
    }
    return null;
  }
  // ---- Progress ----
  /** Every workout with this exercise, the oldest first: { date, kg, done, mins, list }. */
  function history(id, log) { var out = []; (log || []).forEach(function (l) { l.items.forEach(function (i) { if (i.id === id) out.push({ date: l.date, kg: i.kg, done: i.done, mins: i.mins, list: i.list }); }); }); return out; }
  /** Estimated one rep max. Only for 1 to 12 reps: above that the calculation says nothing. */
  function oneRm(kg, reps) { return kg > 0 && reps >= 1 && reps <= 12 ? kg * (1 + reps / 30) : 0; }
  /**
   * One number for each day: [{ d, v, text }]. kind: 'kg' heaviest weight, 'set' best set (kg × reps), 'max' estimated one rep max,
   * 'reps' most reps or seconds in a set, 'mins'. Workouts without reps are left out where reps are needed.
   */
  function series(id, log, kind) {
    var best = {}, out = [];
    history(id, log).forEach(function (x) {
      var put = function (v, text) { if (v > 0 && (!best[x.date] || v > best[x.date].v)) best[x.date] = { d: x.date, v: v, text: text }; }, r = function (n) { return Math.round(n * 10) / 10; };
      if (kind === 'mins') return put(x.mins, x.mins + ' min');
      if (kind === 'kg') return x.done && put(x.kg, x.kg + ' kg');
      working(x.list).forEach(function (s) {
        if (kind === 'reps') put(s.reps, s.reps + (BY[id].secs ? ' s' : ' reps'));
        else if (kind === 'set') put(s.kg * s.reps, s.kg + ' kg × ' + s.reps);
        else put(oneRm(s.kg, s.reps), r(oneRm(s.kg, s.reps)) + ' kg');
      });
    });
    Object.keys(best).sort().forEach(function (d) { out.push(best[d]); });
    return out;
  }
  /** The last 6 months, the oldest first: { m: '2026-12', n: workouts, mins, kg }. */
  function months(log, today) {
    var y = +today.slice(0, 4), m = +today.slice(5, 7) - 1, out = [], by = {};
    for (var k = 5; k >= 0; k--) { var d = new Date(y, m - k, 1, 12), o = { m: d.getFullYear() + '-' + two(d.getMonth() + 1), n: 0, mins: 0, kg: 0 }; out.push(o); by[o.m] = o; }
    (log || []).forEach(function (l) { var o = by[l.date.slice(0, 7)]; if (!o) return; o.n++; o.mins += (l.secs || 0) / 60; l.items.forEach(function (i) { o.kg += volume(i.id, i.list); }); });
    out.forEach(function (o) { o.mins = Math.round(o.mins); o.kg = Math.round(o.kg); });
    return out;
  }
  var MUSCLES = ['Shoulders', 'Chest', 'Core', 'Legs', 'Back', 'Arms'];
  /** Finished sets for each muscle group in the last 30 days, without warm-ups, cardio and stretching. */
  function balance(log, today) {
    var out = {}, from = plus(today, -29); MUSCLES.forEach(function (g) { out[g] = 0; });
    (log || []).forEach(function (l) { if (l.date >= from && l.date <= today) l.items.forEach(function (i) { var e = BY[i.id]; if (e && out[e.group] != null && !i.mins && e.kind !== 'stretch') out[e.group] += i.done; }); });
    return out;
  }
  /** How many real sets fit this person. With limits: not more than their plan. */
  function maxSets(h, c, st) { return c.limited || c.older ? rhythm(h, c, st).sets : SETS_MAX; }
  /** The last weight that went well: not after a workout that was too much, too hard, or still without an answer about the next day. */
  function lastGood(id, log) {
    for (var i = (log || []).length - 1; i >= 0; i--) {
      var l = log[i], x = l.bad || l.feel === 'hard' || l.next === 'worse' || l.ask && !l.next ? null : l.items.filter(function (y) { return y.id === id && y.kg && y.done; })[0];
      if (x) return x.kg;
    }
    return 0;
  }
  /**
   * The heaviest weight for this exercise now (for one hand with two dumbbells), and why:
   * 'report' (from the report), 'mine' (the limit in the check-up) or 'gentle' (one step above the last weight that went well).
   * Every weight goes through here: typed, tapped, from the coach or by itself.
   */
  function limit(id, c, st) {
    var e = BY[id], max = Math.max(stepKg(e), Math.floor(capKg(e, c) * 4) / 4), soft = gentle(id, c) ? (lastGood(id, st && st.log) || firstKg(id, c)) + stepKg(e) : Infinity;
    return soft < max ? { max: soft, by: 'gentle' } : { max: max, by: c.kgBy };
  }
  /** A weight somebody typed ('12,5' is fine): { kg, hit } where hit is the limit that stopped it. null when it is not a number. */
  function setKg(id, v, c, st) {
    var x = parseFloat(String(v).replace(',', '.')), l = limit(id, c, st);
    if (!(x > 0)) return null;
    return x > l.max ? { kg: l.max, hit: l } : { kg: Math.max(.5, Math.round(x * 4) / 4), hit: null };
  }
  function limitText(l, e) {
    if (l.by === 'gentle') return 'One small step at a time here: ' + l.max + ' kg is the most for now.';
    return 'Your limit is ' + (e.two ? l.max * 2 + ' kg, so ' + l.max + ' kg in each hand' : l.max + ' kg') + (l.by === 'report' ? ', from your report.' : '. You can change it in your check-up.');
  }
  function rhythm(h, c, st) {
    var g = { build: ['8-12', 90], lose: ['10-15', 60], strong: ['6-8', 150], fit: ['12-15', 60] }[h.goal] || ['8-12', 90];
    var reps = g[0], rest = g[1], sets = h.exp === 'new' ? 2 : 3;
    if (h.exp === 'new' && h.goal === 'strong') reps = '8-12';
    if (c.limited || c.older) { reps = '10-15'; rest = Math.max(rest, 90); sets = 2; if (((st && st.log) || []).length >= 6 && h.exp !== 'new' && !c.older) sets = 3; }
    if (st && st.easier) sets = Math.max(1, sets - 1);
    return { sets: sets, reps: reps, rest: rest };
  }
  /** One exercise as it appears in a workout. st: { lift: {id: kg}, log: [], easier, hurt } */
  function item(id, h, c, st, more) {
    var e = BY[id], r = rhythm(h, c, st), soft = gentle(id, c);
    if (e.mins) return { id: id, sets: 1, mins: more || e.mins, kg: 0, reps: 'Easy pace', rest: 0 };
    if (e.kind === 'stretch') return { id: id, sets: more || 1, secs: e.secs, sides: e.sides || 1, kg: 0, reps: e.secs + ' s', rest: 0, gentle: soft };
    var kg = e.kg ? ((st && st.lift) || {})[id] || firstKg(id, c) : 0, top = e.kg && limit(id, c, st).max;
    if (kg > top) kg = Math.max(stepKg(e), roundKg(top, e)); // above the limit: a weight that is on the rack
    var sets = r.sets;
    if (!soft && !c.limited && !(st && st.easier) && (h.picks || []).some(function (p) { return e.picks.indexOf(p) >= 0; })) sets = Math.min(4, sets + 1);
    var out = { id: id, sets: sets, kg: kg, reps: e.secs ? e.secs + ' s' : e.kg ? r.reps : '10-12', rest: r.rest, gentle: soft };
    if (e.secs) out.secs = e.secs;
    return out;
  }
  /** Build a workout. Returns { name, items, mins, left }; items is empty when there is nothing safe. */
  function build(name, h, c, st, now, place) {
    st = st || {};
    name = nameAt(name, place);
    var out = { name: name, items: [], mins: 0, left: 0 };
    if (c.status === 'stop' || c.status === 'todo') return out;
    var ok = function (id) { return fits(id, place) && !blocked(id, c, st.hurt, now); }, used = {}, home = /^Home/.test(name);
    var bmi = h.weight / Math.pow(h.height / 100, 2);
    var cardio = (home ? ['march', 'walk'] : bmi >= 30 ? ['bike', 'walk', 'elliptical'] : ['walk', 'bike', 'elliptical']).filter(ok)[0];
    var main = [];
    (ROUTINES[name] || ROUTINES['Full body A']).forEach(function (slot) {
      var id = SLOT[slot].filter(function (x) { return ok(x) && !used[x]; })[0];
      if (!id) { out.left++; return; }
      used[id] = true; main.push(item(id, h, c, st));
    });
    // Limits can leave a short list: fill it from the rest of the safe exercises.
    if (main.length < 5) EX.forEach(function (e) { if (main.length < 5 && strength(e) && !used[e.id] && ok(e.id) && (home ? e.place === 'both' : c.limited || out.left)) { used[e.id] = true; main.push(item(e.id, h, c, st)); } });
    if (main.length < 3) { out.few = true; return out; }
    // The muscles they picked go first.
    var pri = function (i) { return (h.picks || []).some(function (p) { return BY[i.id].picks.indexOf(p) >= 0; }) ? 0 : 1; };
    main = main.map(function (i, k) { return [pri(i), k, i]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
    if (cardio) main.unshift(item(cardio, h, c, st));
    if (cardio && (h.goal === 'lose' || h.goal === 'fit')) main.push(item(cardio, h, c, st, c.limited || c.older ? 10 : 15));
    out.items = main;
    out.mins = minutes(main);
    return out;
  }
  function minutes(items) { return Math.round(items.reduce(function (t, i) { return t + (i.mins ? i.mins * 60 : BY[i.id].kind === 'stretch' ? i.sets * i.sides * (i.secs + 5) : i.sets * ((i.secs || 45) + i.rest) + 60); }, 0) / 60); }
  /** How long a cardio session can be. New people, people over 65 and people with limits: 20 minutes at most. */
  function cardioMins(h, c) { return h.exp === 'new' || h.age >= 65 || c.limited ? [10, 15, 20] : [10, 15, 20, 30]; }
  /** One activity for some minutes. Empty when it is not safe, or not possible there. */
  function cardio(id, mins, h, c, st, now, place) {
    var ok = c.status !== 'stop' && c.status !== 'todo' && BY[id] && BY[id].kind === 'cardio' && fits(id, place) && !blocked(id, c, st && st.hurt, now), top = cardioMins(h, c).slice(-1)[0];
    mins = Math.max(1, Math.min(mins || 10, top));
    return { name: 'Cardio', kind: 'cardio', items: ok ? [item(id, h, c, st, mins)] : [], mins: ok ? mins : 0 };
  }
  /** A stretching session: a name from STRETCH, or a list of their own. Only what is safe today. */
  function stretch(name, h, c, st, now) {
    var ids = Array.isArray(name) ? name : STRETCH[name] || STRETCH['Full body stretch'], twice = STRETCH_TWICE[name] || [];
    if (c.status === 'stop' || c.status === 'todo') ids = [];
    var items = ids.filter(function (id) { return BY[id] && BY[id].kind === 'stretch' && !blocked(id, c, st && st.hurt, now); }).map(function (id) { return item(id, h, c, st, twice.indexOf(id) >= 0 ? 2 : 1); });
    return { name: Array.isArray(name) ? 'My stretches' : STRETCH[name] ? name : 'Full body stretch', kind: 'stretch', items: items, mins: minutes(items), left: ids.length - items.length };
  }
  // ---- My workouts: { id, name, items: [{ id, sets, reps, rest, secs, mins }] } --------------
  var OWN_MAX = 20, OWN_ITEMS = 15;
  function within(v, lo, hi, d) { v = Math.round(+v); return v >= lo && v <= hi ? v : v > hi ? hi : v < lo ? lo : d; }
  /** One exercise with the sets, reps and rest a person chose. People with limits keep their rhythm: not more sets, not heavier reps, not less rest. */
  function ownItem(x, h, c, st) {
    var e = BY[x.id], i = item(x.id, h, c, st, e.mins ? within(x.mins, 1, cardioMins(h, c).slice(-1)[0], e.mins) : e.kind === 'stretch' ? within(x.sets, 1, 10, 1) : 0), r;
    if (e.mins) return i;
    if (e.secs) { i.secs = within(x.secs, 5, 120, e.secs); i.reps = i.secs + ' s'; }
    if (e.kind === 'stretch') return i;
    r = rhythm(h, c, st);
    i.sets = within(x.sets, 1, 10, i.sets); i.rest = within(x.rest, 0, 300, i.rest);
    if (!e.secs) i.reps = String(within(x.reps, 1, 30, 10));
    if (c.limited || c.older) { i.sets = Math.min(i.sets, r.sets); i.rest = Math.max(i.rest, r.rest); if (!e.secs) i.reps = String(Math.max(+i.reps, 10)); if (e.secs) i.secs = Math.min(i.secs, e.secs), i.reps = i.secs + ' s'; }
    return i;
  }
  /** My own workout with today's rules. all: every exercise, with .no when it is not possible now. items: what can be done. */
  function own(w, h, c, st, now, place) {
    var all = w.items.filter(function (x) { return BY[x.id]; }).map(function (x) {
      var no = c.status === 'todo' ? 'First do your check-up' : blocked(x.id, c, st && st.hurt, now) || (fits(x.id, place) ? '' : BY[x.id].place === 'gym' ? 'This needs the gym' : 'You said you don’t have this at home');
      return no ? { id: x.id, no: no } : ownItem(x, h, c, st);
    }), items = all.filter(function (i) { return !i.no; });
    return { name: w.name, own: true, all: all, items: items, mins: minutes(items) };
  }
  /** A suggested workout as the person changed it. list: [{ id, and only what they set themselves: sets, reps, rest, secs, mins }].
   *  The rest still follows the plan, and today's rules decide again. k: the place in the list. */
  function edited(name, list, h, c, st, now, place) {
    var o = own({ name: name, items: list }, h, c, st, now, place), xs = list.filter(function (x) { return BY[x.id]; });
    o.all.forEach(function (i, k) { i.k = k; if (!i.no && !xs[k].reps && !BY[i.id].secs && !i.mins) i.reps = item(i.id, h, c, st).reps; });
    return { name: name, edited: true, all: o.all, items: o.items, mins: o.mins };
  }
  /** Less time today: keep the warm-up and the first exercises, 3 at least. */
  function shorter(items, mins) {
    var warm = items.length && items[0].mins ? 1 : 0, out = items.slice();
    while (out.length > warm + 3 && minutes(out) > mins) out.pop();
    return out;
  }
  /** Other safe exercises for the same muscles, gentlest first. */
  function swaps(id, c, st, skip, now, place) {
    var e = BY[id], sum = function (x) { return Object.keys(x.load).reduce(function (t, a) { return t + x.load[a]; }, 0); };
    return EX.filter(function (x) { return x.id !== id && x.group === e.group && (skip || []).indexOf(x.id) < 0 && fits(x.id, place) && !blocked(x.id, c, st && st.hurt, now); })
      .sort(function (a, b) { return sum(a) - sum(b); }).map(function (x) { return x.id; });
  }
  /** Training days that suit them: [Mon..Sun]. */
  function bestDays(h, c) {
    if (c.limited || c.older) return [true, false, false, true, false, false, false];
    if (h.exp === 'new') return [true, false, true, false, true, false, false];
    return [true, true, false, true, true, false, false];
  }

  // ---- After the workout --------------------------------------------------------------------
  /** Was it too much? entry: { pain: 0-10, feel: 'easy'|'good'|'hard', next: 'same'|'more'|'worse' } */
  function tooMuch(entry, c) {
    if (entry.next === 'more' || entry.next === 'worse') return true;
    return entry.pain > Math.max(3, (entry.base == null ? c.baseline : entry.base) + 1);
  }
  /** Change next time's weights. Returns { lift, easier }. */
  function adapt(entry, h, c, st) {
    var lift = {}, bad = tooMuch(entry, c), k;
    for (k in (st.lift || {})) lift[k] = st.lift[k];
    // Cardio and stretching never change the weights. They can make the next workout easier, not harder.
    if (entry.kind) return { lift: lift, easier: bad || !!st.easier };
    (entry.items || []).forEach(function (i) {
      var e = BY[i.id], s = e && stepKg(e);
      if (!e || !e.kg || !i.kg) return;
      // Different weights in one workout: go on from the lightest real set.
      var own = working(i.list).map(function (r) { return r.kg; }).filter(Boolean), at = own.length ? Math.min.apply(null, own) : i.kg;
      if (bad || entry.feel === 'hard' && c.limited) lift[i.id] = Math.max(Math.min(s, at), at - s);
      else if (entry.feel === 'easy' && i.done >= i.sets && !(st.fix && st.fix[i.id])) lift[i.id] = Math.max(at, Math.min(at + s, roundKg(capKg(e, c), e)));
      else lift[i.id] = at;
    });
    return { lift: lift, easier: bad };
  }
  /** Two workouts in the last three that were too much: pause and see a physio. since: ISO date of their last visit.
   *  A stretching or cardio session that went well does not hide the bad ones. */
  function needsPhysio(log, c, since) {
    var l = (log || []).filter(function (e) { return (!since || e.date > since) && (!e.kind || e.bad || e.next === 'worse'); }).slice(-3);
    return l.filter(function (e) { return e.next === 'worse' || e.bad; }).length >= 2;
  }
  /** Workouts that still need the question "how do you feel since then?". */
  function waiting(log, today) { return (log || []).filter(function (l) { return l.ask && !l.next && l.date < today; }); }
  /**
   * Can anything start today? 'plan' is yes. Everything else is no, for every kind of session:
   * 'todo', 'stop', 'next' (how do you feel?), 'physio', 'done', 'rest' or 'pain' (how is your pain?).
   */
  function dayState(h, st, now) {
    now = now || new Date();
    var c = check(h, now), log = st.log || [], t = day(now), y = plus(t, -1), some = function (f) { return log.some(f); };
    if (c.status === 'todo') return 'todo';
    // Stopped for something other than today's pain: no need to ask about pain first.
    if (c.status === 'stop' && check(Object.assign({}, h, { pain: 'no' }), now).status === 'stop') return 'stop';
    if (waiting(log, t).length) return 'next';
    if (needsPhysio(log, c, st.physio)) return 'physio';
    var lim = c.limited || c.status === 'stop';
    // With a limit: one session a day, and a rest day after it. Without one: more is fine, but not after a bad one.
    if (some(function (l) { return l.date === t && (lim || l.lim || l.bad); })) return 'done';
    if (some(function (l) { return l.next === 'worse' && l.nextOn === t || l.date === y && (lim || l.lim); })) return 'rest';
    if (h.pain === 'yes' && h.painOn !== t) return 'pain';
    return c.status === 'stop' ? 'stop' : 'plan';
  }

  // ---- Days: '2026-12-25', always in the phone's own time -------------------------------------
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function day(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function dateOf(iso, time) { var p = iso.split('-'), t = (time || '12:00').split(':'); return new Date(+p[0], p[1] - 1, +p[2], +t[0], +t[1]); }
  function plus(iso, n) { var p = iso.split('-'); return day(new Date(+p[0], p[1] - 1, +p[2] + n, 12)); }
  function weekday(iso) { return (dateOf(iso).getDay() + 6) % 7; } // 0 = Monday

  // ---- My schedule ------------------------------------------------------------------------------
  // week: 7 days, Monday first, each a list of up to 2 sessions. over: { date: list } for changes of one date only.
  // A session: { k: 'auto' | 'easy' | 'own' | 'cardio' | 'stretch', t: '18:00', at: 'gym' | 'home' | '' (as on Today) } and
  //   auto: EasyFit's suggestion (n: its name, once the week was changed by hand), easy and stretch: n, own: id, cardio: act and mins.
  // A plan never makes anything safe: on the day, dayState() and blocked() decide.
  var TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  /** Any saved schedule, also an old one with only days and one time. */
  function schedule(s, today) {
    s = s || {};
    var time = TIME.test(s.time) ? s.time : '18:00', out = Object.assign({ lead: 30, notify: false, fired: '' }, s, { time: time });
    if (!Array.isArray(s.week) || s.week.length !== 7) {
      var days = Array.isArray(s.days) && s.days.length === 7 ? s.days : [true, true, false, true, true, false, false];
      out.week = days.map(function (on) { return on ? [{ k: 'auto', t: time }] : []; });
      out.over = {}; out.pauses = []; out.rev = 1; out.since = today || day(new Date());
      if (s.cal) out.cal = s.cal === [days, time, s.lead].join() ? 1 : -1;
    }
    delete out.days;
    out.over = out.over || {}; out.pauses = out.pauses || [];
    return out;
  }
  function autos(week) { return week.reduce(function (n, l) { return n + l.filter(function (x) { return x.k === 'auto'; }).length; }, 0); }
  function autoName(week, i, j) {
    var x = week[i][j], k = 0, r = routineNames(autos(week));
    if (x.n && ROUTINES[x.n]) return x.n;
    for (var a = 0; a <= i; a++) for (var b = 0; b < week[a].length; b++) { if (a === i && b === j) return r[k % r.length]; if (week[a][b].k === 'auto') k++; }
  }
  /** Give every suggestion its name, so moving one does not change the others. */
  function freeze(week) { return week.map(function (l, i) { return l.map(function (x, j) { return x.k === 'auto' ? Object.assign({}, x, { n: autoName(week, i, j) }) : Object.assign({}, x); }); }); }
  function pausedOn(s, d) { return (s.pauses || []).some(function (p) { return d >= p.from && d <= p.to; }); }
  /** What is planned on a date: first the change for that date, then the normal week. mine: my own workouts. */
  function dayPlan(s, date, mine) {
    var d = typeof date === 'string' ? date : day(date), i = weekday(d), off = pausedOn(s, d), one = s.over[d];
    var list = off ? [] : (one || s.week[i]).map(function (x, j) {
      var o = { date: d, j: j, k: x.k, t: x.t, at: x.at || '', kind: x.k === 'cardio' || x.k === 'stretch' ? x.k : '' }, w;
      if (x.k === 'own') { w = (mine || []).filter(function (m) { return m.id === x.id; })[0]; if (w) { o.id = w.id; o.name = w.name; return o; } o.k = 'auto'; } // deleted: EasyFit's suggestion again
      if (x.k === 'cardio' && BY[x.act]) { o.act = x.act; o.mins = x.mins; o.name = BY[x.act].name + ', ' + x.mins + ' min'; return o; }
      if (x.k === 'stretch') { o.name = STRETCH[x.n] ? x.n : 'Full body stretch'; return o; }
      o.name = x.n && ROUTINES[x.n] ? x.n : one ? routineNames(autos(s.week))[0] : autoName(s.week.map(function (l, a) { return l.map(function (y, b) { return a === i && b === j ? Object.assign({}, y, { k: 'auto' }) : y; }); }), i, j);
      return o;
    });
    list.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : a.j - b.j; });
    return { date: d, off: off, changed: !!one && !off, list: list };
  }
  /** Which planned sessions are done. Something else on that day counts too. */
  function doneOn(list, entries) {
    var left = entries.slice(), out = list.map(function () { return false; });
    [function (s, e) { return (e.kind || '') === s.kind && (s.kind || e.name === s.name || nameAt(s.name, { at: 'home' }) === e.name); }, function (s, e) { return (e.kind || '') === s.kind; }, function () { return true; }].forEach(function (same) {
      list.forEach(function (s, n) { if (out[n]) return; for (var k = 0; k < left.length; k++) if (same(s, left[k])) { left.splice(k, 1); out[n] = true; return; } });
    });
    return out;
  }
  // Every change gives back a new schedule, so "Undo" can put the old one back.
  function changed(s, today) { var n = copy(s); n.rev = (n.rev || 1) + 1; Object.keys(n.over).forEach(function (d) { if (d < plus(today, -30)) delete n.over[d]; }); return n; }
  function listOn(s, d) { return copy(s.over[d] || freeze(s.week)[weekday(d)]); }
  function byTime(l) { return l.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; }); }
  /** Set one day. every: this weekday in every week, not only this date. */
  function setDay(s, d, list, every, today) {
    var n = changed(s, today); list = byTime(copy(list).slice(0, 2));
    if (every) { n.week = freeze(n.week); n.week[weekday(d)] = list; delete n.over[d]; n.since = today; } else n.over[d] = list;
    return n;
  }
  /** Move session j to another date. how: 'move' (that day is free), 'swap' (the two days change place) or 'both'. */
  function moveTo(s, from, j, to, how, every, today) {
    var a = listOn(s, from), b = listOn(s, to), x;
    if (from === to || !a[j]) return s;
    if (how === 'swap') { x = a; a = b; b = x; }
    else {
      if (b.length > 1) return s;
      x = a.splice(j, 1)[0];
      if (b.length && b[0].t === x.t) { var h = +x.t.slice(0, 2); x.t = two(h < 22 ? h + 1 : h - 1) + x.t.slice(2); } // not at the same moment
      b.push(x);
    }
    return setDay(setDay(s, from, a, every, today), to, b, every, today);
  }
  function copyDay(s, from, to, every, today) { return setDay(s, to, listOn(s, from), every, today); }
  function clearWeek(s, monday, every, today) {
    var n = changed(s, today), i;
    if (every) { n.week = n.week.map(function () { return []; }); n.over = {}; n.since = today; } else for (i = 0; i < 7; i++) n.over[plus(monday, i)] = [];
    return n;
  }
  /** A new normal week with EasyFit's suggestions on these days: [Mon..Sun]. */
  function setDays(s, days, today) { var n = changed(s, today); n.week = days.map(function (on) { return on ? [{ k: 'auto', t: n.time }] : []; }); n.over = {}; n.since = today; return n; }
  /** A deleted workout of my own: its days go back to EasyFit's suggestion. */
  function dropOwn(s, id, today) {
    var used = false, fix = function (l) { return l.map(function (x) { if (x.k !== 'own' || x.id !== id) return x; used = true; return { k: 'auto', t: x.t, at: x.at }; }); }, n = changed(s, today);
    n.week = n.week.map(fix); Object.keys(n.over).forEach(function (d) { n.over[d] = fix(n.over[d]); });
    return used ? n : s;
  }
  /** A holiday: from today until a date, 60 days at most. */
  function pause(s, to, today) { var n = changed(s, today), top = plus(today, 59); n.pauses = n.pauses.filter(function (p) { return p.to < today; }).slice(-50); n.pauses.push({ from: today, to: to > top ? top : to < today ? today : to }); return n; }
  function unpause(s, today) { var n = changed(s, today); n.pauses = n.pauses.map(function (p) { return p.to >= today ? { from: p.from, to: plus(today, -1) } : p; }).filter(function (p) { return p.from <= p.to; }); n.since = today; return n; }
  /** People with limits: one session a day and a rest day after it. Gives the dates of the next 5 weeks that break this. */
  function clashes(s, c, today) {
    var out = [], before = false;
    if (!c.limited) return out;
    for (var k = 0; k < 36; k++) { var d = plus(today, k), n = dayPlan(s, d).list.length; if (n > 1 || n && before) out.push(d); before = n > 0; }
    return out;
  }
  /** Does this change break the rest-day rule where it was fine before? The first date, or ''. */
  function newClash(old, now, c, today) { var had = clashes(old, c, today); return clashes(now, c, today).filter(function (d) { return had.indexOf(d) < 0; })[0] || ''; }
  /** The next date with nothing on it and nothing the day before or after. skip: a date that becomes free (the one that moves). */
  function nextFree(s, d, skip) {
    var empty = function (x) { return x === skip || !dayPlan(s, x).list.length; };
    for (var k = 1; k < 29; k++) { var x = plus(d, k); if (x !== skip && !pausedOn(s, x) && empty(x) && empty(plus(x, -1)) && empty(plus(x, 1))) return x; }
    return '';
  }
  function groupsOf(x, mine, place) {
    var w, n = nameAt(x.name, x.at ? { at: x.at } : place);
    if (x.kind) return [];
    if (x.k === 'own') { w = (mine || []).filter(function (m) { return m.id === x.id; })[0]; return w ? w.items.filter(function (i) { return BY[i.id] && strength(BY[i.id]) && BY[i.id].group !== 'Core'; }).map(function (i) { return BY[i.id].group; }) : []; }
    return /^Lower/.test(n) ? ['Legs'] : /^Upper/.test(n) ? ['Chest', 'Back', 'Shoulders', 'Arms'] : ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs'];
  }
  /** Friendly tips about a week, for people without limits. Never a no. place: where they train when a session does not say it. */
  function weekTips(s, monday, mine, place) {
    var days = [], out = [], i, g;
    for (i = 0; i < 8; i++) days.push(dayPlan(s, plus(monday, i), mine).list);
    for (i = 0; i < 7 && !out.length; i++) { g = days[i].reduce(function (l, x) { return l.concat(groupsOf(x, mine, place)); }, []); if (days[i + 1].some(function (x) { return groupsOf(x, mine, place).some(function (y) { return g.indexOf(y) >= 0; }); })) out.push({ k: 'same', i: i }); }
    if (days.slice(0, 7).every(function (l) { return l.length; })) out.push({ k: 'norest' });
    return out;
  }
  /** The last planned day that was missed, asked only once. null when there is none. */
  function missed(s, log, now, mine, c) {
    var t = day(now), on = function (d) { return log.some(function (l) { return l.date === d; }); };
    for (var k = 1; k < 7; k++) {
      var d = plus(t, -k); if (d < (s.since || t) || s.asked && d <= s.asked) return null;
      var l = dayPlan(s, d, mine).list;
      if (l.length && !on(d) && !(c && c.limited && on(plus(d, -1)))) return l[0];
    }
    return null;
  }
  /** The exact moments of the reminders for the next 8 weeks: { at, name, t, early }. Only .at goes to the server. */
  function moments(s, log, now, mine, place) {
    var out = {}, t = day(now), add = function (d, x, early) { var k = d.toISOString(); if (d > now && (!out[k] || out[k].early)) out[k] = { at: k, name: nameAt(x.name, x.at ? { at: x.at } : place), t: x.t, early: early }; };
    for (var k = 0; k < 56; k++) {
      var d = plus(t, k), l = dayPlan(s, d, mine).list, ok = k ? [] : doneOn(l, log.filter(function (e) { return e.date === t; }));
      l.forEach(function (x, n) {
        if (ok[n]) return;
        var at = dateOf(d, x.t), eight = dateOf(d, '08:00'), lead = new Date(at.getTime() - s.lead * 60000);
        add(lead, x, false);
        if (!n && lead > eight) add(eight, x, true); // 8 in the morning: you have a workout today
      });
    }
    return Object.keys(out).sort().slice(0, 120).map(function (k) { return out[k]; });
  }
  /** The calendar file: a weekly event for each session, without the dates that changed, and single events for those. */
  function calendar(s, now, mine, place, minsOf) {
    var DAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], t = day(now), stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), seq = Math.floor(now / 60000), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EasyFit//Routine//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:EasyFit'];
    var loc = function (d) { return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + 'T' + two(d.getHours()) + two(d.getMinutes()) + '00'; }, text = function (v) { return String(v).replace(/[\r\n]+/g, ' ').replace(/([\\;,])/g, '\\$1'); };
    var normal = Object.assign({}, s, { over: {}, pauses: [] });
    function event(uid, x, d, more) {
      var start = dateOf(d, x.t), end = new Date(start.getTime() + (minsOf(x) || 60) * 60000), name = text(nameAt(x.name, x.at ? { at: x.at } : place)), early = +x.t.slice(0, 2) * 60 + +x.t.slice(3) - 480;
      L.push('BEGIN:VEVENT', 'UID:easyfit-' + uid + '@easyfit', 'SEQUENCE:' + seq, 'DTSTAMP:' + stamp, 'DTSTART:' + loc(start), 'DTEND:' + loc(end));
      more.forEach(function (m) { L.push(m); });
      L.push('SUMMARY:EasyFit: ' + name, 'DESCRIPTION:Open EasyFit to start.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:EasyFit: ' + name, 'TRIGGER:-PT' + s.lead + 'M', 'END:VALARM');
      if (early > s.lead) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:EasyFit today: ' + name, 'TRIGGER:-PT' + early + 'M', 'END:VALARM');
      L.push('END:VEVENT');
    }
    for (var k = 0; k < 7; k++) {
      var d = plus(t, k), i = weekday(d), out = [];
      for (var w = 0; w < 13; w++) { var e = plus(d, 7 * w); if (s.over[e] || pausedOn(s, e)) out.push(e); }
      dayPlan(normal, d, mine).list.forEach(function (x, n) { event(DAY[i] + (n || ''), x, d, ['RRULE:FREQ=WEEKLY;BYDAY=' + DAY[i]].concat(out.map(function (e) { return 'EXDATE:' + loc(dateOf(e, x.t)); }))); });
    }
    Object.keys(s.over).sort().forEach(function (d) { if (d >= t) dayPlan(s, d, mine).list.forEach(function (x, n) { event(d + '-' + n, x, d, []); }); });
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }

  // ---- Achievements: they reward coming back, never heavier weights or training with pain --------
  function weekOf(d) { var p = d.split('-'); return Math.floor((Date.UTC(+p[0], p[1] - 1, +p[2]) / 864e5 + 3) / 7); } // weeks start on Monday
  /** Weeks in a row with at least one workout: the best run, and the one going on now. A paused week does not break the row. */
  function streak(log, today, pauses) {
    var off = {}; (pauses || []).forEach(function (p) { for (var w = weekOf(p.from); w <= weekOf(p.to); w++) off[w] = 1; });
    var joined = function (a, b) { for (var w = a + 1; w < b; w++) if (!off[w]) return false; return true; };
    var weeks = log.map(function (l) { return weekOf(l.date); }).filter(function (w, i, a) { return a.indexOf(w) === i; }).sort(function (a, b) { return a - b; }), best = 0, run = 0, last = weeks[weeks.length - 1];
    weeks.forEach(function (w, i) { run = i && joined(weeks[i - 1], w) ? run + 1 : 1; best = Math.max(best, run); });
    return { best: best, now: today && weeks.length && joined(last, weekOf(today)) ? run : 0 };
  }
  function badges(log, pauses) {
    var kinds = {}; log.forEach(function (l) { l.items.forEach(function (i) { kinds[i.id] = 1; }); });
    var n = log.length, w = streak(log, '', pauses).best, k = Object.keys(kinds).length;
    return [['w1', 'First workout', n, 1], ['w5', '5 workouts', n, 5], ['s2', '2 weeks in a row', w, 2], ['k10', '10 exercises tried', k, 10], ['w10', '10 workouts', n, 10], ['s4', '4 weeks in a row', w, 4], ['w25', '25 workouts', n, 25], ['s12', '12 weeks in a row', w, 12], ['w50', '50 workouts', n, 50]]
      .map(function (b) { return { id: b[0], name: b[1], have: Math.min(b[2], b[3]), need: b[3], got: b[2] >= b[3] }; });
  }

  // ---- Backup file ----------------------------------------------------------------------------
  /** Check a backup file and copy only the fields EasyFit knows. null when anything looks wrong:
   *  a half-read check-up could hide a surgery or a pain, so nothing is repaired or guessed. */
  function readBackup(o) {
    function bad() { throw new Error('bad'); }
    function obj(v) { return v == null ? {} : typeof v === 'object' && !Array.isArray(v) ? v : bad(); }
    function list(v, f, max) { return v == null ? [] : Array.isArray(v) && v.length <= (max || 300) ? v.map(f) : bad(); }
    function num(lo, hi, none) { return function (v) { return v == null || v === '' ? (none === undefined ? null : none) : typeof v === 'number' && v >= lo && v <= hi ? v : bad(); }; }
    function one(set) { return function (v) { return v == null || v === '' ? '' : typeof v === 'string' && set.indexOf(v) >= 0 ? v : bad(); }; }
    function must(f) { return function (v) { var x = f(v); return x === '' || x == null ? bad() : x; }; }
    function date(v) { return v == null || v === '' ? '' : typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(new Date(v)) ? v : bad(); }
    function text(max) { return function (v) { return v == null ? '' : typeof v === 'string' ? v.slice(0, max) : bad(); }; }
    function map(v, keys, f) { var out = {}; v = obj(v); Object.keys(v).forEach(function (k) { if (keys.indexOf(k) < 0) bad(); out[k] = f(v[k]); }); return out; }
    function clock(v) { return typeof v === 'string' && TIME.test(v) ? v : bad(); }
    function readOwn(w) {
      return { id: /^w\w{1,20}$/.test(w.id) ? w.id : bad(), name: must(text(40))(w.name), items: list(w.items, function (i) { return { id: must(one(Object.keys(BY)))(i.id), sets: num(1, 10, 2)(i.sets), reps: num(1, 30, 10)(i.reps), rest: num(0, 300, 60)(i.rest), secs: num(5, 120)(i.secs), mins: num(1, 60)(i.mins) }; }, OWN_ITEMS) };
    }
    function readEdit(i) {
      var x = { id: must(one(Object.keys(BY)))(i.id) }, lim = { sets: [1, 10], reps: [1, 30], rest: [0, 300], secs: [5, 120], mins: [1, 60] };
      Object.keys(lim).forEach(function (k) { if (i[k] != null) x[k] = num(lim[k][0], lim[k][1])(i[k]); });
      return x;
    }
    function readSession(x) {
      var s = { k: must(one(['auto', 'easy', 'own', 'cardio', 'stretch']))(x.k), t: clock(x.t), at: one(['gym', 'home'])(x.at) };
      if (s.k === 'own') s.id = /^w\w{1,20}$/.test(x.id) ? x.id : bad();
      else if (s.k === 'cardio') { s.act = must(one(EX.filter(function (e) { return e.kind === 'cardio'; }).map(function (e) { return e.id; })))(x.act); s.mins = must(num(1, 60))(x.mins); }
      else if (x.n) s.n = one(s.k === 'stretch' ? Object.keys(STRETCH) : Object.keys(ROUTINES))(x.n); else if (s.k !== 'auto') bad();
      return s;
    }
    try {
      if (!o || o.app !== 'easyfit' || o.v !== 1 || !o.health) bad();
      var h = obj(o.health), t = obj(o.training), sc = obj(h.scan), rp = obj(h.report), ids = Object.keys(BY), areas = Object.keys(AREAS), kg = num(0, 500, 0), yn = one(['yes', 'no']);
      return {
        health: {
          name: text(20)(h.name), goal: must(one(['build', 'lose', 'strong', 'fit']))(h.goal), picks: list(h.picks, must(one(['Chest', 'Lats', 'Biceps', 'Abs']))),
          weight: num(30, 300)(h.weight), height: num(120, 230)(h.height), age: num(10, 100)(h.age), exp: one(['new', 'some', 'regular'])(h.exp), limitKg: num(2.5, 200)(h.limitKg),
          weights: list(h.weights, function (w) { return { d: must(date)(w.d), kg: must(num(30, 300))(w.kg) }; }, 2000),
          scan: { fat: num(3, 70)(sc.fat), muscle: num(10, 120)(sc.muscle), water: num(20, 80)(sc.water) },
          report: { avoid: list(rp.avoid, must(one(Object.keys(MOVES)))), maxKg: num(1, 200)(rp.maxKg), date: date(rp.date), note: text(600)(rp.note) },
          stops: list(h.stops, must(one(Object.keys(STOPS)))), stopsAnswered: h.stopsAnswered === true,
          surgery: yn(h.surgery), surgeries: list(h.surgeries, function (x) { return { area: must(one(areas))(x.area), date: date(x.date), cleared: one(['yes', 'no', 'unsure'])(x.cleared) }; }),
          pain: yn(h.pain), pains: list(h.pains, function (x) { return { area: must(one(areas))(x.area), score: must(num(0, 10))(x.score) }; }), painOn: date(h.painOn), days: h.days === true
        },
        training: {
          lift: map(t.lift, ids, kg), easier: t.easier === true, fix: map(t.fix, ids, function (v) { return v === true ? v : bad(); }), hurt: map(t.hurt, ids, must(date)), physio: date(t.physio),
          badges: map(t.badges, badges([]).map(function (b) { return b.id; }), must(date)), notes: map(t.notes, ids, text(60)),
          log: list(t.log, function (l) {
            var e = {
              date: must(date)(l.date), name: l.own === true ? must(text(40))(l.name) : must(one(NAMES))(l.name), feel: one(['easy', 'good', 'hard'])(l.feel), pain: num(0, 10, 0)(l.pain), base: num(0, 10)(l.base),
              ask: l.ask === true, bad: l.bad === true, items: list(l.items, function (i) { 
                var x = { id: must(one(ids))(i.id), kg: kg(i.kg), sets: num(0, 20, 0)(i.sets), mins: num(0, 300, 0)(i.mins), done: num(0, 20, 0)(i.done) };
                if (i.list != null) x.list = list(i.list, function (r) { return { kg: num(0, 300, 0)(r.kg), reps: num(0, 1000, 0)(r.reps), w: r.w === true }; }, 20);
                return x;
              })
            };
            if (l.next) { e.next = one(['same', 'more', 'worse'])(l.next); e.nextOn = date(l.nextOn); }
            if (l.own === true) e.own = true;
            if (l.lim === true) e.lim = true;
            if (l.kind) e.kind = one(['cardio', 'stretch'])(l.kind);
            if (l.secs) e.secs = num(0, 14400)(l.secs);
            return e;
          }, 1000)
        },
        mine: !o.mine ? null : { at: one(['gym', 'home'])(o.mine.at) || 'gym', gear: o.mine.gear == null ? null : list(o.mine.gear, must(one(['band', 'dumbbell'])), 2), own: list(o.mine.own, readOwn, OWN_MAX), edits: map(o.mine.edits, Object.keys(ROUTINES), function (l) { return list(l, readEdit, OWN_ITEMS); }),
          // The program they follow (plus.js): only its name and its first day.
          prog: o.mine.prog && one(['start', 'muscle', 'lean', 'home', 'move'])(o.mine.prog.id) && date(o.mine.prog.from) ? { id: o.mine.prog.id, from: o.mine.prog.from } : null },
        saved: map(o.saved, ids, function (v) { return v === true; }),
        schedule: !o.schedule ? null : o.schedule.week ? {
          week: Array.isArray(o.schedule.week) && o.schedule.week.length === 7 ? o.schedule.week.map(function (l) { return list(l, readSession, 2); }) : bad(),
          over: (function (v) { var out = {}; v = obj(v); Object.keys(v).slice(-400).forEach(function (d) { out[must(date)(d)] = list(v[d], readSession, 2); }); return out; })(o.schedule.over),
          pauses: list(o.schedule.pauses, function (p) { return { from: must(date)(p.from), to: must(date)(p.to) }; }, 60).filter(function (p) { return p.from <= p.to && p.to <= plus(p.from, 60); }),
          time: must(clock)(o.schedule.time), lead: [0, 15, 30, 60].indexOf(o.schedule.lead) >= 0 ? o.schedule.lead : bad()
        } : {
          days: Array.isArray(o.schedule.days) && o.schedule.days.length === 7 ? o.schedule.days.map(function (d) { return d === true; }) : bad(),
          time: /^([01]\d|2[0-3]):[0-5]\d$/.test(o.schedule.time) ? o.schedule.time : bad(), lead: [0, 15, 30, 60].indexOf(o.schedule.lead) >= 0 ? o.schedule.lead : bad()
        }
      };
    } catch (e) { return null; }
  }

  // ---- Two sets of data become one: "Yes, move it to my account" ------------------------------
  /** mine: the account's data, guest: what was saved without an account. Both { health, training, extra, workout, saved, schedule }.
   *  Nothing is lost, and when both have a limit the stricter one stays. */
  function join(mine, guest) {
    var out = {}, k;
    for (k in guest) out[k] = mine[k] || guest[k];
    if (mine.health && guest.health) out.health = joinHealth(mine.health, guest.health);
    if (mine.training && guest.training) out.training = joinTraining(mine.training, guest.training);
    if (mine.saved && guest.saved) out.saved = Object.assign({}, guest.saved, mine.saved);
    if (mine.mine && guest.mine) { out.mine = Object.assign({}, guest.mine, mine.mine); out.mine.own = (mine.mine.own || []).concat((guest.mine.own || []).filter(function (w) { return !(mine.mine.own || []).some(function (m) { return m.id === w.id; }); })).slice(0, OWN_MAX); }
    return out;
  }
  function byDate(k) { return function (a, b) { return a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0; }; }
  function lowest(a, b) { return a > 0 && b > 0 ? Math.min(a, b) : a || b || null; }
  function both(a, b) { return (a || []).concat(b || []).filter(function (x, i, l) { return l.indexOf(x) === i; }); }
  function joinHealth(a, b) {
    var h = Object.assign({}, b), k, days = {}, areas = {}, pains = {}, ra = a.report || {}, rb = b.report || {};
    for (k in a) if (a[k] != null && a[k] !== '') h[k] = a[k];
    h.stops = both(a.stops, b.stops);
    h.stopsAnswered = !!(a.stopsAnswered || b.stopsAnswered);
    (b.surgeries || []).concat(a.surgeries || []).forEach(function (s) {
      var o = areas[s.area];
      // The same area twice: no yes from a doctor, no date, or the newest date wins.
      areas[s.area] = !o ? Object.assign({}, s) : { area: s.area, date: o.date && s.date ? (o.date > s.date ? o.date : s.date) : '', cleared: [o.cleared, s.cleared].filter(function (c) { return c !== 'yes'; }).sort().pop() || (o.cleared === 'yes' && s.cleared === 'yes' ? 'yes' : '') };
    });
    h.surgeries = Object.keys(areas).map(function (x) { return areas[x]; });
    h.surgery = a.surgery === 'yes' || b.surgery === 'yes' ? 'yes' : a.surgery || b.surgery || '';
    (b.pains || []).concat(a.pains || []).forEach(function (p) { pains[p.area] = Math.max(pains[p.area] || 0, +p.score || 0); });
    h.pains = Object.keys(pains).map(function (x) { return { area: x, score: pains[x] }; });
    h.pain = a.pain === 'yes' || b.pain === 'yes' ? 'yes' : a.pain || b.pain || '';
    h.painOn = ''; // ask again today
    h.limitKg = lowest(a.limitKg, b.limitKg);
    h.report = Object.assign({}, rb, ra, { avoid: both(ra.avoid, rb.avoid), maxKg: lowest(ra.maxKg, rb.maxKg), date: ra.date || rb.date || '', note: both([ra.note], [rb.note]).filter(Boolean).join('\n').slice(0, 600) });
    (b.weights || []).concat(a.weights || []).forEach(function (w) { days[w.d] = w; });
    h.weights = Object.keys(days).sort().map(function (d) { return days[d]; });
    return h;
  }
  function joinTraining(a, b) {
    var t = Object.assign({}, b, a), pick = function (x, y, f) { var o = Object.assign({}, x), k; for (k in (y || {})) o[k] = o[k] ? f(o[k], y[k]) : y[k]; return o; };
    var early = function (x, y) { return x < y ? x : y; }, late = function (x, y) { return x > y ? x : y; };
    t.lift = pick(a.lift, b.lift, Math.min);
    t.hurt = pick(a.hurt, b.hurt, late);
    t.notes = pick(a.notes, b.notes, function (x) { return x; });
    t.fix = Object.assign({}, b.fix, a.fix);
    t.badges = pick(a.badges, b.badges, early);
    t.easier = !!(a.easier || b.easier);
    // A physio visit clears earlier warnings: only when both know about one.
    t.physio = a.physio && b.physio ? early(a.physio, b.physio) : '';
    t.log = (b.log || []).concat(a.log || []).sort(byDate('date')).slice(-1000);
    return t;
  }

  // ---- Health words in the chat: these messages stay on the phone ----------------------------
  // Latin letters with accents removed, so "opéré" is found as "opere".
  function plain(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '').replace(/[’`]/g, "'"); }
  var URGENT = /chest pain|pain in (my|the) chest|chest (hurts|is tight|feels tight)|tight(ness)? in (my|the) chest|can'?t breathe|trouble breathing|short of breath|faint|passed out|black(ed)? out|numb|bladder|douleurs? (a|dans) la poitrine|mal (a|dans) la poitrine|du mal a respirer|essouffle|evanoui|malaise|engourdi|perte de force|الم في الصدر|ضيق تنفس|اغماء/;
  var HEALTH = /pain|hurt|ache|aching|\bsore|injur|surger|surgical|operat(ed|ion)|post-?op|\brehab|physio|doctor|\bmedic|\bdiagnos|hernia|herniated|\bdisc\b|slipped dis|scoliosis|sciatica|arthrit|arthros|osteo|tendin|tendon|sprain|torn|\btear\b|fractur|broken|ligament|\bacl\b|menisc|rotator|carpal|prosthe|replacement|implant|\bstent|heart (attack|disease|problem|condition|surgery)|blood pressure|hypertens|diabet|asthma|epilep|cancer|pregnan|postpartum|c-section|fibromyalg|swollen|swelling|stiff|dizz|\bmal\b|douleur|douloure|\bfait mal|blesse|blessure|chirurg|\boper(e|ee|es)\b|cicatrice|kine\b|kinesi|medecin|docteur|hernie|sciatique|scoliose|entorse|dechir|fracture|casse\b|enceinte|grossesse|cesarienne|accouch|tension arterielle|asthme|cardiaque|gonfle|vertige|raideur|\bbilan\b|(^|\s)الم(\s|$)|وجع|يوجع|عمليه|عملية|جراح|اصابه|اصابة|كسر|حامل|طبيب/;
  var WORDS = {
    neck: /neck|\bcou\b|nuque|cervical|رقب/, shoulder: /shoulder|rotator|epaule|كتف/, elbow: /elbow|coude|كوع/, wrist: /wrist|\bhand\b|carpal|poignet|\bmain\b|معصم/,
    back: /\bback\b|spine|\bdisc\b|sciatic|lumbar|scolio|\bdos\b|lombaire|hernie discale|herniated|ظهر/, hip: /\bhips?\b|hanche|ورك/, knee: /knee|\bacl\b|menisc|genou|ركب/,
    ankle: /ankle|\bfoot\b|\bfeet\b|achilles|cheville|\bpieds?\b|كاحل/, belly: /belly|abdom|stomach|c-section|cesarienne|ventre|بطن/, chest: /heart|cardiaque|coeur|قلب/
  };
  // ---- "The leg press is too easy": weights are for the app, not for the AI --------------------------
  var ALIAS = {
    'chest-press': /developpe (machine|assis|couche)|presse (a |des |pour les )?(pecs|pectoraux|poitrine)/, 'chest-fly': /pec ?deck|butterfly|ecarte/, 'lat-pulldown': /pull ?down|tirage (vertical|poitrine|haut)|poulie haute/,
    'seated-row': /tirage (horizontal|assis)|rameur assis|rowing( assis)?\b/, 'supported-row': /tirage (appui|soutenu)|rowing (appui|soutenu)/, 'shoulder-press': /developpe epaules?|presse (a |des )?epaules?|military press/,
    'rear-fly': /rear (delt|fly)|oiseau|arriere d.epaules?/, 'biceps-curl': /curl (biceps|machine)|biceps/, 'triceps-pushdown': /push ?down|triceps|extension (des )?triceps/, 'leg-press': /presse( a| aux| des)? (cuisses?|jambes?)|\bla presse\b/,
    'leg-extension': /extensions? (de |des )?(jambes?|cuisses?|quadriceps)|leg extensions?/, 'leg-curl': /curl (jambes?|ischios?)|ischios?|hamstring curl/, 'hip-abduction': /abduct(ion|eurs?)|hip opener/, 'seated-calf': /calf|calves|mollets?/,
    'pallof-press': /pallof|core press/, 'db-floor-press': /floor press|developpe (au )?sol/, 'db-row': /rowing (haltere|un bras)|one.arm row/, 'db-curl': /curl (avec )?halteres?/, 'db-side-raise': /side raise|lateral raise|elevations? laterales?/, 'db-goblet-squat': /goblet|squat/
  };
  var NOUN = { row: /\brows?\b|\btirage\b/, curl: /\bcurls?\b/, press: /\bpress(e)?\b|\bdeveloppe\b/, fly: /\bfl(y|ies)\b/, raise: /\braises?\b/ };
  /** Which exercise with a weight the message names. prefer: ids to choose first when a word fits more than one ("the row"). */
  function namedIn(t, prefer) {
    var full = EX.filter(function (e) { return t.indexOf(lower(e.name)) >= 0; }).sort(function (a, b) { return b.name.length - a.name.length; })[0], l, k, first = function (l) { return (prefer || []).filter(function (id) { return l.indexOf(id) >= 0; })[0] || l[0]; };
    if (full) return { id: full.id, words: lower(full.name) };
    l = Object.keys(ALIAS).filter(function (id) { return ALIAS[id].test(t); });
    if (l.length) { l.sort(function (a, b) { return t.match(ALIAS[b])[0].length - t.match(ALIAS[a])[0].length; }); k = t.match(ALIAS[l[0]])[0]; return { id: l.length > 1 && t.match(ALIAS[l[1]])[0].length === k.length ? first(l) : l[0], words: k }; }
    for (k in NOUN) if (NOUN[k].test(t)) { l = EX.filter(function (e) { return e.kg && lower(e.name).split(' ').indexOf(k) >= 0; }).map(function (e) { return e.id; }); return { id: first(l), words: t.match(NOUN[k])[0] }; }
    return null;
  }
  var UP = /too (easy|light)|more weight|heavier|\bincrease|(go|move|put it|turn it) up|add (some |more )?(weight|kg|kilos)|trop (facile|leger|legere)|plus (lourde?s?|de poids|de kg|de kilos)|augmente|ajoute|\bmonte/;
  var DOWN = /too (heavy|hard|difficult|much weight)|less weight|lighter|\breduce|decrease|(go|move|put it|turn it) down|lower the|trop (lourde?|dure?|difficile|de poids)|moins (lourde?|de poids|dure?|de kg)|plus (leger|legere)|\bbaisse|diminue|reduis|\bdescend/;
  var PUT = /\b(put|set|make|change|use|mets|met|mettre|mettez|regle|passe|passer|je veux|i want|switch)\b/;
  /**
   * A message about the weight of one exercise: { id, dir: 'up' | 'down' | 'set', kg }. Otherwise null, and the AI may answer.
   * now: the exercise in progress, or ''.
   */
  function weightTalk(text, now, prefer) {
    var t = plain(text), hit = namedIn(t, prefer), id = hit ? hit.id : now, e = BY[id], rest, n, dir;
    if (!e || !e.kg) return null;
    rest = hit ? t.replace(hit.words, ' ') : t;
    if (/\b(not|n't|isn't|pas|jamais|never)\b[^.!?]{0,12}(too|trop|heav|light|easy|more|plus|lourd|facile)/.test(rest)) return null;
    n = rest.match(/(\d+(?:[.,]\d+)?)\s*(kg|kgs|kilos?|kilogram\w*)\b/) || PUT.test(rest) && rest.match(/(?:\bat|\bto|\bon|\ba|\bsur|=)\s*(\d+(?:[.,]\d+)?)(?!\s*(?:[.,]?\d|reps?|sets?|x|min|s\b|sec|times|fois|series?|%|days?|jours?|weeks?))/);
    n = n && parseFloat(n[1].replace(',', '.'));
    if (n && n < 500 && PUT.test(rest)) return { id: id, dir: 'set', kg: n };
    dir = UP.test(rest) ? 'up' : DOWN.test(rest) ? 'down' : '';
    if (dir) return { id: id, dir: dir };
    return n && n < 500 && !/\?/.test(rest) && hit ? { id: id, dir: 'set', kg: n } : null;
  }
  /** What a weight card starts with. */
  function newKg(w, kg, c, st) {
    var s = stepKg(BY[w.id]), x = setKg(w.id, w.dir === 'set' ? w.kg : w.dir === 'up' ? kg + s : Math.max(Math.min(s, kg), kg - s), c, st);
    return x;
  }
  /** Kilos never go to the AI, also not the ones somebody types in the chat. */
  function noKg(text) { return String(text).replace(/\d+(?:[.,]\d+)?\s*(kgs?|kilos?|kilograms?|kilogrammes?|lbs?|pounds?|livres?)\b/gi, 'some $1'); }
  /** The AI's answer without its last command line, and what that line asks for. Works while the answer is still arriving. */
  function readReply(full) {
    var out = { text: '', swap: '', weight: null }, by = function (n) { n = n.trim().replace(/\.$/, '').toLowerCase(); return (EX.filter(function (e) { return e.name.toLowerCase() === n; })[0] || {}).id || ''; };
    var s = full.match(/SWAP:[ \t]*([^\n]+?)\s*$/i), w = full.match(/WEIGHT:[ \t]*([^\n]+?)[ \t]+(UP|DOWN)\s*\.?\s*$/i);
    if (w) { w = { id: by(w[1]), dir: w[2].toLowerCase() }; if (w.id && BY[w.id].kg) out.weight = w; } else if (s) out.swap = by(s[1]);
    out.text = full.replace(/[ \t]*\b(SWAP|WEIGHT):[^\n]*/g, '').replace(/^[ \t]*(swap|weight):[^\n]*/gim, '').replace(/(^|\n)[ \t]*(S(W(AP?)?)?|W(E(I(G(HT?)?)?)?)?)\s*$/, '').trim();
    return out;
  }
  /** null when the message can go to the AI. Otherwise { urgent, areas }. */
  function healthTalk(text) {
    var t = plain(text), urgent = URGENT.test(t);
    if (!urgent && !HEALTH.test(t)) return null;
    return { urgent: urgent, areas: Object.keys(WORDS).filter(function (a) { return WORDS[a].test(t); }) };
  }

  return {
    AREAS: AREAS, MOVES: MOVES, STOPS: STOPS, EX: EX, BY: BY, routineNames: routineNames, missing: missing, check: check, blocked: blocked,
    gentle: gentle, safe: safe, fits: fits, strength: strength, nameAt: nameAt, STRETCH: STRETCH, NAMES: NAMES, cardio: cardio, cardioMins: cardioMins, stretch: stretch, stepKg: stepKg, capKg: capKg, item: item, build: build, minutes: minutes, swaps: swaps, bestDays: bestDays, rhythm: rhythm,
    own: own, edited: edited, OWN_MAX: OWN_MAX, OWN_ITEMS: OWN_ITEMS, shorter: shorter, waiting: waiting, dayState: dayState, day: day, dateOf: dateOf, plus: plus, weekday: weekday,
    schedule: schedule, dayPlan: dayPlan, doneOn: doneOn, setDay: setDay, moveTo: moveTo, copyDay: copyDay, listOn: listOn, clearWeek: clearWeek, setDays: setDays, dropOwn: dropOwn, pause: pause, unpause: unpause, pausedOn: pausedOn,
    clashes: clashes, newClash: newClash, nextFree: nextFree, weekTips: weekTips, missed: missed, moments: moments, calendar: calendar,
    tooMuch: tooMuch, adapt: adapt, needsPhysio: needsPhysio, streak: streak, badges: badges, readBackup: readBackup, join: join, healthTalk: healthTalk,
    SETS_MAX: SETS_MAX, rows: rows, oldRows: oldRows, working: working, logItem: logItem, volume: volume, lastSet: lastSet, maxSets: maxSets,
    history: history, oneRm: oneRm, series: series, months: months, balance: balance, MUSCLES: MUSCLES,
    limit: limit, limitText: limitText, lastGood: lastGood, setKg: setKg, weightTalk: weightTalk, newKg: newKg, noKg: noKg, readReply: readReply
  };
})();
