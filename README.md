# EasyFit

A gym app in the iOS 26 "Liquid Glass" style. Enter your body, your check-up results ("bilan") and any
surgery or chronic pain. EasyFit leaves out the exercises that could be too much, makes your workout and
adapts it with your pain ratings. An AI coach answers questions about training.

Open `index.html` in a browser. There is no build step.
On a computer it shows a phone in the middle of the page; on a phone it fills the screen.

## Screens

Three tabs, **Today**, **Train** and **Me**, and the coach (the star next to them). One big button on each page.

- **First start**: goal, then the check-up with one question on each page. Later the check-up is a list: tap a line to change one thing.
- **Today**: your workout and Start. Under it: less time, gym or home, swap. "How do you feel today?" makes the workout lighter when you
  are tired or sore, never harder. Tap an exercise to change, swap, move or remove it. A day off has its own page.
- **Train**: find any exercise, programs, my workouts (up to 20 with 15 exercises), cardio and stretching.
- **Programs**: five plans of 4 to 8 weeks. They fill the schedule, and `plan.js` still makes every workout and keeps every limit.
- **Workout**: the 3D person, one row with kg and reps, one timer with one main button, "It hurts". All sets are one tap away.
- **After it**: a summary, new bests, two questions, and a picture to share. The picture never has body weight or health on it.
- **Me**: a 3D muscle body to turn and tap (rested, recovering, tired), new bests, my week, progress, my weights, schedule.
- **Settings**: light, dark or like the phone, the voice coach, check-up, reminders, account, backup.

Old addresses (`#machines`, `#body`, `#settings`) still open the right page.

## Look

`app.css` has every color as a variable, once for light and once for dark (`:root[data-look=dark]`), and the shared pieces (`.card`, `.lrow`,
`.quick`, `.rail`). Use the variables in `index.html`, not color codes. Blue is the main action, yellow is a win or a caution, red is only for
"It hurts" and deleting.

## Rested muscles, new bests, programs

`plus.js` works these out from the saved workouts; nothing new is stored except the program, today's "How do you feel?" and the last recap you saw.
**"46% rested" is an estimate** from the sets, the weights and the hours since then. It does not know your sleep, food or health, it never
unlocks an exercise, and a physiotherapist or trainer has not checked it. The voice uses the phone's own speech and sends nothing.

The muscle body is `vendor/body.bin`, made by `tools/make-body.py` from **BodyParts3D, © The Database Center for Life Science**, license
[CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en). The credit in Settings must stay, and a changed `body.bin` keeps the same license.
`muscles3d.js` draws it. Without WebGL a picture (`img/body-rest.webp`, made with `EasyMuscles.picture`) is shown instead.

## Home, cardio and stretching

Pick "At the gym" or "At home" on Today, and say what you have at home (nothing, a band, dumbbells). EasyFit then only
uses exercises that fit. Cardio is 20 minutes at most for new people, people over 65 and people with limits.
Stretching sessions leave out every stretch that is not safe for you.

## My weights

Each exercise has its own weight. You change it on the exercise page, in My weights, during a workout or with the coach.
Machines move by 2.5 kg, dumbbells by 1 kg, and you can type a number. `P.limit` in `plan.js` always wins: the report's heaviest
weight, your own limit in the check-up, and for gentle exercises one step above the last weight that went well. Two dumbbells
share the limit. A switch on each exercise stops EasyFit from raising the weight by itself; it still goes down after too much.

## The timer

`timer.js` is the one clock. The timer, the ring, the picture and what is saved all read from it, and `tests/timer.test.mjs` runs it with a made-up time.
It keeps start times and never counts ticks, so a locked phone, midnight or summer time change nothing. In short:

- 3, 2, 1 comes before each set and is not counted. A set can be paused; going to another exercise pauses it too.
- The minutes and seconds really done are saved. Less than 30 seconds of cardio, or 5 seconds of a hold, is not saved.
- With the phone locked, cardio, holds and rests go on and end at the right moment. A set of reps stops after 2 minutes away, and EasyFit asks.
- The total time leaves out pauses, and times away of more than 5 minutes in which no timer was running.
- After midnight a workout stays, and is saved on the day it started. After 6 hours without a touch, EasyFit asks if it should save it.

## The 3D person

A 3D person does the exercise on the workout page, in cardio and stretching sessions and on the "How to" page. The movement comes from the timer (`timer.js`), so it is always in step, also after the phone was locked. One rep is 6 seconds: 2 for the effort, 1 hold, 3 slowly back. "Slower" makes it 8 seconds. It never ends a set. The timer always shows what is left: in a set of reps it counts down at this pace (8 reps are 48 seconds), then says "Finished? Tap Done". A rest is blue and counts down to the next set.

- `moves.js`: the 58 movements as data: where the hips, hands and feet are at the start and the finish, the machines, and what happens at each second. Written from the steps in `plan.js`, not from the pictures. **A physiotherapist has not checked them yet.**
- Walking, running and the arms of the jumping jacks are recorded from real people: the free [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu) (clips 35_01, 35_17 and 14_06), averaged, made the same on both sides and fitted to our person (`FLOW` in `moves.js`). It was created with funding from NSF EIA-0196217. Keep this credit.
- The working muscles light up in orange, from `WORK` in `plus.js`. A stretch shows in blue what it stretches, from `FEEL` in `moves.js`.
- `body3d.js`: works out the arms and legs from that, so feet stay on the floor and hands on the handles.
- `coach3d.js`: draws the person and the machines: weights go up, belts run and wheels turn with the movement. Up to 60 pictures a second; a slow phone gets half. The page loads these files only when it needs them, and `sw.js` saves them for offline use after the app itself (0.8 MB).
- No WebGL, a failed download, or "Reduce Motion": the start and finish pictures are shown instead.
- `tests/look/all.html` shows all 58 at the start, middle and finish. It is not part of the app. Serve the folder (for example `npx serve`) and open it after each change in `moves.js`.

The person (`vendor/person.bin`) comes from the [MakeHuman](https://static.makehumancommunity.org/about/license.html) core body, skeleton and weights, license CC0. The shorts, the shoes, the smooth head without a face and the places of the muscles are made by `tools/make-person.mjs`; the first lines of that file say which MakeHuman files it needs. Drawing uses [three.js](https://threejs.org) 0.185.0, license MIT. Only the needed parts are in `vendor/three-easyfit.js`, made once with:

```
npm install --no-save three@0.185.0 esbuild@0.28.2
npx esbuild tools/three-entry.mjs --bundle --minify --format=esm --target=safari15 --legal-comments=inline --outfile=vendor/three-easyfit.js
```

## Safety rules

`plan.js` holds the exercise list, the safety rules and the workout builder. The rules decide, never the AI.
**They are a careful starting point, not medical advice. A physiotherapist should check them before anyone
who had surgery uses the app.** In short:

- Chest pain, fainting, new numbness, fever or an open wound, a new injury, an unfollowed heart problem,
  or pregnancy: no workout, see a doctor (or midwife) first.
- Surgery without a yes from a doctor or physio: no workout if it is less than 3 months old, or on the back, belly
  or chest. Otherwise no exercise for that area.
- Surgery with a yes: nothing for that area for 3 months, only gentle work until 1 year, then no hard exercises.
  Back surgery: no workout for 6 months.
- Pain 1 to 3 out of 10: no hard exercises for that area. 4 to 6: only gentle ones. 7 or more: no workout.
- What the person's own report says to avoid, and its heaviest weight, always win.
- With limits: one session a day, a rest day after it, and not more sets or less rest than the plan. The schedule refuses a
  change that breaks this, and offers another day.
- A plan, a workout of your own or a typed address never makes an exercise safe: `P.dayState` and `P.blocked` decide again at each start.
- More pain during or the day after a workout: lighter next time. Twice in three workouts: see a physio.

Each exercise has a `load` from 1 to 3 for each body area, and `moves` that a report can rule out. A physio can
check these two lines for every exercise. Run `npm test` after any change.

## Your data

Name, achievements, body, check-up, surgery, pain, workouts (each set with its kg and reps, the last 1,000 workouts), your own
workouts, your weights and your schedule are saved in the browser on the phone, one set for each account.
With a login, a copy is kept in the account (Supabase, table `profiles`), so a new phone or browser does not ask again. It includes the
health answers. Each person can only read their own row; the owner of the Supabase project can read all of them. Without a login, nothing is
sent, and clearing the browser's data deletes everything. "Delete my data" also deletes the copy in the account.

The app works offline and saves the copy later. If two phones changed something, both are added together and the stricter limits stay.
A workout that is still going on, and today's extra exercises, stay on the phone.

To switch this on: in Supabase, open SQL Editor, paste everything from `tools/profiles.sql` and run it. Until then the app
works, but only remembers on the phone.

Several people can use one phone. After logging out, nothing from the last person is on the screen. If someone used EasyFit
without an account and somebody logs in, EasyFit asks "Is the EasyFit data on this phone yours?". Nothing moves without a yes, because
the safety limits of one person are wrong for another. If the account already has data, a yes adds the two together and keeps
the stricter limits. When a login ends, the data stays on the phone and comes back after the next login.

In Settings, "Save a backup" makes a file with everything, and "Restore" reads it on any phone. The file has health
answers in it, so keep it private.

## Offline

After the first visit, the whole app is saved on the phone (`sw.js`), so it opens fast and works without internet. When a new version is online, the phone gets it a few seconds after the app opens or comes back, and EasyFit opens again by itself with it, never in the middle of a set.
Only the login and the AI coach need internet. After changing `index.html`, `app.css`, a `.js` file or a picture, run
`npm run stamp`, or phones keep the old version. `npm test` fails if you forget. A phone shows a new version the
second time it is opened.

## Reminders

On Schedule you plan each day: EasyFit's suggestion, a certain workout, one of yours, cardio, stretching or rest, with its own
time and place, up to 2 sessions a day. Tap a workout to see its exercises. Drag it to another day or tap the pencil, then choose "Just this week" or
"Every week". You can also take a break of up to 60 days. `P.dayPlan` in `plan.js` says what is planned on a date, and
everything reads from it. Two kinds of reminder:

- **Add to my calendar** downloads a calendar file with each session at its own time, and alarms at 8 in the morning and before
  the workout. Your phone's calendar then reminds you even when EasyFit is closed. After a change, add it again: EasyFit tells you.
- **Phone notifications** remind you at 8 in the morning and before the workout, even when EasyFit is closed
  (needs an account and the setup below). Without the setup they only work while EasyFit is open.
  On iPhone this needs iOS 16.4 or later and EasyFit added to the Home Screen.

### Set up closed-app reminders (free)

The phone sends a list of the exact moments for the next 8 weeks (120 at most), without the names of the workouts. Supabase
checks every 5 minutes and asks `api/push.js` to send what is due: each moment once, never more than 15 minutes late. The phone
finds the name itself. The server deletes moments that have passed, and a phone that did not open EasyFit for 90 days.
Logging out stops the reminders on that phone.

1. Run `npm run push-setup -- https://your-app.vercel.app` with your real (production) address. Preview addresses don't
   work, because Vercel puts a login in front of them.
2. In Vercel, add `PUSH_KEY`. Its value is in `push-key.local.txt`. Redeploy.
3. In Supabase, open SQL Editor, paste everything from `push-setup.local.sql` and run it.
4. On the phone, open EasyFit from the Home Screen, log in, and turn on Phone notifications in Settings.

Both `.local` files are private and git ignores them. Keep the key: a new one turns off every phone's reminders.

## Home Screen icon

On iPhone, open the site in Safari, tap Share, then Add to Home Screen. EasyFit gets its own
icon and opens full screen like an app. Icons are in `icons/`, set up in `manifest.webmanifest`.

## Deploy on Vercel

Import this repo in Vercel as a new project. Use the "Other" framework preset with no build
command and no output folder: Vercel serves `index.html` as it is, and `api/coach.js` runs as a
server function.

## Accounts (Supabase, free)

EasyFit opens on a login page: "I'm new" or "I have an account", "Forgot my password" and "Continue without an account". Without a login, it opens there every time; with a login, it opens on Today.
The page first asks `/api/config` if accounts are switched on. If not, it shows no form, only "Continue on this phone".
Change password and log out are on the Schedule screen.

To switch accounts on:

1. On https://supabase.com, make a new free project, separate from other apps. Choose a region in Europe.
2. Authentication, then Sign In / Providers, then Email: turn off "Confirm email". Authentication, then URL Configuration:
   put `https://easyfit-iota.vercel.app` in Site URL and in Redirect URLs.
3. Settings, then API Keys: copy the publishable key (`sb_publishable_...`) and the project address. In Vercel, open EasyFit,
   then Settings, then Environment Variables, and add `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Redeploy.
4. Open https://easyfit-iota.vercel.app/api/config. It must show the address and the key, not `{}`. When everybody has an
   account, turn off "Allow new users to sign up" in Supabase.

`api/_supabase.js` reads the two values and forgives spaces, quotes and a path after the address. `SUPABASE_PUBLISHABLE_KEY` works
as a name too. The old anon key also works, but Supabase plans to retire it in early 2027. A secret key is never sent to
the browser: `/api/config` then answers `{ "problem": "secret_key" }`. Replace that key in Supabase, because it was in the wrong place.

Good to know (checked in the Supabase docs on December 24, 2026):

- Only `easyfit-iota.vercel.app` is the address for people. The long addresses Vercel makes for each version ask for a
  Vercel login. That is not EasyFit's login.
- Supabase's own emails only go to members of your Supabase team, 2 an hour. For "Forgot my password" for other people, add your
  own email service in Supabase (SMTP). Until then, the page tells people to ask the app owner.
  ([docs](https://supabase.com/docs/guides/auth/auth-smtp))
- A new free project cannot change the email texts without its own SMTP. So the reset email has a link and no code. With SMTP, you
  can put `{{ .Token }}` in the "Reset password" email: a code is easier than a link in the installed app.
  ([docs](https://supabase.com/docs/guides/auth/auth-email-templates))
- Supabase pauses free projects with little activity for 7 days. It sends the owner a warning email about a week before. You can
  restart a paused project for 1 year. ([docs](https://supabase.com/docs/guides/platform/free-project-pausing))

When accounts are on, only logged-in people can use the AI coach, so strangers can't use up the free messages. While they are
off, the coach answers anyone who has the address.

## AI coach (Cloudflare Workers AI, free)

The coach is Google's open model Gemma 4 on Cloudflare Workers AI. The free plan gives 10,000 "neurons" a day,
about 280 coach messages (an estimate). After that the coach says to come back later; on the free plan there is no bill.

1. Make a free account at https://dash.cloudflare.com (stay on the Workers Free plan).
2. Open Workers AI, then "Use REST API". Create a Workers AI API token, and copy it with your Account ID.
3. In Vercel, open the EasyFit project, then Settings, then Environment Variables.
4. Add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, then redeploy.

The keys stay in Vercel and are never in the app or in git. The coach gets the goal, the picked muscles, today's
workout, home or gym, and the list of exercises that are safe for this person. It does not get weight, height, age, weight limit, check-up,
surgery or pain. A message with health words (in English, French or simple Arabic) is not sent: the app answers it
from the safety rules. Messages like "the leg press is too easy" are also answered by the app, with a card to change the weight.
The AI never gets a kg: numbers with kg in the chat are taken out before sending. This word list can miss some wording, so the chat also asks people to keep health details
in the check-up. The model is set at the top of `api/coach.js`.

## Pictures

The 3D body and machine pictures come from the EasyFit Figma file.
Exercise labels: [Exercise data by RepDB (repdb.co)](https://repdb.co), free tier. The credit must stay visible in the app.
The pictures in `img/ex/` are EasyFit's own, made from the 3D person by `tools/make-pictures.mjs`.
