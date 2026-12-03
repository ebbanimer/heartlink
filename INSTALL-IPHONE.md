# Heartlink on two iPhones

## Prepare the shared backend

Complete [SUPABASE-SETUP.md](SUPABASE-SETUP.md) first. It covers the Supabase project, private connection, migrations, Cloudflare deployment and runtime secret. The standalone Heartlink.html is only a one-device preview.

## Install and pair

1. On each iPhone, open the deployed HTTPS address in Safari. Share → Add to Home Screen → Add. Enable Open as Web App if offered. Install before connecting so each installed app saves its own access.
2. Open the Home Screen app on the first phone. Enter your name and choose Start our space.
3. In Our → Connection & reminders, share the partner invitation. It works once and expires after 24 hours.
4. On the second phone, open the installed app, choose Join my partner, enter that person’s name and paste the full invitation link or code.
5. Save each person’s private connection key from Our → Connection & reminders → Connection & privacy. Keep the keys private and separate. They restore access after changing phone or clearing app storage; email recovery is not provided.

## Weekly notifications

After deployment, run these once in the project terminal:

    npm run push:keys
    npm run push:publish -- https://YOUR-HEARTLINK-ADDRESS

Keep the generated .dev.vars privately. Reuse its keys on later deployments so existing push subscriptions keep working.

On each phone, open Our → Connection & reminders → Weekly conversation, choose a schedule and allow notifications. Send a test notification. iPhone web push needs a Home Screen app and iOS 16.4 or later. Schedules are separate for each person and follow their chosen time zone. Connectivity and Focus settings can delay delivery.

Anniversary/birthday/date-night reminders are in-app reminders shown in Our and Today; they do not create additional push notifications. This is labelled in the app.

## Appearance

Use the header sun/moon button for a quick change, or Our → Appearance to select Light, Dark or Use device setting. The preference persists on that phone. Device mode follows system changes automatically. Shared photos keep their natural colours.

## Editing and updating

Edit the code under src/app. Run tests and npm run deploy; pending Supabase migrations run before publishing. Keep the Worker name heartlink for the existing URL. The visible product name is Heartlink.

The local preview supports simulated player switching for linked-phone games. Actual two-phone syncing and push delivery require the deployed backend and on-device testing.
