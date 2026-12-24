# EasyFit

A gym app in the iOS 26 "Liquid Glass" style. Enter your body, your check-up results ("bilan") and any
surgery or chronic pain. EasyFit leaves out the exercises that could be too much, makes your workout and
adapts it with your pain ratings. An AI coach answers questions about training.

Open `index.html` in a browser. There is no build step.
On a computer it shows a phone in the middle of the page; on a phone it fills the screen.

## Screens

1. Goal
2. Check-up in 3 steps: body, bilan, health questions, then the result (what is left out, and why)
3. Body (3D body, your numbers, muscle picker)
4. Today (your workout, or why there is none today)
5. Machines and exercises (26), with a tutorial for each
6. Workout (a timer for each set, exercise and rest, weight, "It hurts") and a short rating at the end
7. AI coach
8. Progress and achievements
9. Schedule (gym days, time, reminders, your name, account and password, delete my data), opened from the bell on Today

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
- More pain during or the day after a workout: lighter next time. Twice in three workouts: see a physio.

Each exercise has a `load` from 1 to 3 for each body area, and `moves` that a report can rule out. A physio can
check these two lines for every exercise. Run `npm test` after any change.

## Your data

Name, achievements, body, check-up, surgery, pain, workouts and schedule are saved in the browser on the phone only, one set
for each account. They are never sent to a server, so they do not follow you to another phone. Clearing the browser's data deletes them.

Several people can use one phone. After logging out, nothing from the last person is on the screen. If someone used EasyFit
without an account and somebody logs in, EasyFit asks "Is the EasyFit data on this phone yours?". Nothing moves without a yes, because
the safety limits of one person are wrong for another. If the account already has data, a yes adds the two together and keeps
the stricter limits. When a login ends, the data stays on the phone and comes back after the next login.

On Schedule, "Save a backup" makes a file with everything, and "Restore" reads it on any phone. The file has health
answers in it, so keep it private.

## Offline

After the first visit, the whole app is saved on the phone (`sw.js`), so it opens fast and works without internet.
Only the login and the AI coach need internet. After changing `index.html`, `plan.js`, `accounts.js` or a picture, run
`npm run stamp`, or phones keep the old version. `npm test` fails if you forget. A phone shows a new version the
second time it is opened.

## Reminders

On Schedule you pick your gym days, the time and when to be reminded (at start, 15 min,
30 min or 1 hour before). Two kinds of reminder:

- **Add to my calendar** downloads a calendar file with a weekly event for each day and two alarms:
  at 8 in the morning, and before the workout.
  Your phone's calendar then reminds you even when EasyFit is closed.
- **Phone notifications** remind you at 8 in the morning and before the workout, even when EasyFit is closed
  (needs an account and the setup below). Without the setup they only work while EasyFit is open.
  On iPhone this needs iOS 16.4 or later and EasyFit added to the Home Screen.

### Set up closed-app reminders (free)

Supabase checks every 5 minutes who has a workout soon and asks `api/push.js` to send the notification. The server
keeps only the gym days, time and time zone of each phone, and forgets a phone after 90 days without opening EasyFit.

1. Run `npm run push-setup -- https://your-app.vercel.app` with your real (production) address. Preview addresses don't
   work, because Vercel puts a login in front of them.
2. In Vercel, add `PUSH_KEY`. Its value is in `push-key.local.txt`. Redeploy.
3. In Supabase, open SQL Editor, paste everything from `push-setup.local.sql` and run it.
4. On the phone, open EasyFit from the Home Screen, log in, and turn on Phone notifications on Schedule.

Both `.local` files are private and git ignores them. Keep the key: a new one turns off every phone's reminders.

## Home Screen icon

On iPhone, open the site in Safari, tap Share, then Add to Home Screen. EasyFit gets its own
icon and opens full screen like an app. Icons are in `icons/`, set up in `manifest.webmanifest`.

## Deploy on Vercel

Import this repo in Vercel as a new project. Use the "Other" framework preset with no build
command and no output folder: Vercel serves `index.html` as it is, and `api/coach.js` runs as a
server function.

## Accounts (Supabase, free)

EasyFit opens on a login page: "I'm new" or "I have an account", "Forgot my password" and "Continue without an account".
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
workout and the list of exercises that are safe for this person. It does not get weight, height, age, weight limit, check-up,
surgery or pain. A message with health words (in English, French or simple Arabic) is not sent: the app answers it
from the safety rules. This word list can miss some wording, so the chat also asks people to keep health details
in the check-up. The model is set at the top of `api/coach.js`.

## Pictures

The 3D body and machine pictures come from the EasyFit Figma file.
Exercise pictures in `img/ex/`: [Exercise data by RepDB (repdb.co)](https://repdb.co), free tier. The credit must stay visible
in the app, and the pictures may not be shared as a dataset or used as input for generative AI.
