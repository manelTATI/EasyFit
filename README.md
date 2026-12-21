# EasyFit

Tappable iPhone prototype of EasyFit, a gym app in the iOS 26 "Liquid Glass" style.
Enter your body, pick the muscles you want to train, get the right machines,
step-by-step tutorials, a workout tracker with a rest timer and an AI coach.

Open `index.html` in a browser. It starts on the Goal screen. There is no build step.
On a computer it shows a phone in the middle of the page; on a phone it fills the screen.

## Screens

1. Goal
2. Body (3D body, weight, height, body fat, muscle picker)
3. Today
4. Machines
5. Machine tutorial (lat pulldown)
6. Workout (sets and rest timer)
7. AI coach
8. Progress
9. Schedule (gym days, time and reminders), opened from the bell on Today

## Reminders

On Schedule you pick your gym days, the time and when to be reminded (at start, 15 min,
30 min or 1 hour before). Two kinds of reminder:

- **Add to my calendar** downloads a calendar file with a weekly event and alarm for each day.
  Your phone's calendar then reminds you even when EasyFit is closed.
- **Phone notifications** show a reminder while EasyFit is open or in the background.
  On iPhone this needs iOS 16.4 or later and EasyFit added to the Home Screen.

## Home Screen icon

On iPhone, open the site in Safari, tap Share, then Add to Home Screen. EasyFit gets its own
icon and opens full screen like an app. Icons are in `icons/`, set up in `manifest.webmanifest`.

## Deploy on Vercel

Import this repo in Vercel as a new project. Use the "Other" framework preset with no build
command and no output folder: Vercel serves `index.html` as it is.

## Pictures

The 3D body and machine pictures come from the EasyFit Figma file.
Exercise data by RepDB (repdb.co). Check the picture licence before a public release.
