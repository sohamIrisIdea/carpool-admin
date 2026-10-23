# Carpool Admin Panel

This is the admin dashboard used to manage rides, verifications, payments, and support for the Carpool app.

## Where it lives online

There are two versions of this site:

- **Test version** — for trying out changes safely before anyone else sees them.
  👉 https://commuride-admin-dev.web.app

- **Live version** — the real one, used for actual admin work.
  👉 https://commuride-admin-prod.web.app

Both versions look and work the same — the only difference is which version they're connected to behind the scenes (test data vs. real data).

## Running it on your computer (before publishing anything)

```
npm install      # first time only
npm run dev
```

This starts a local copy at a URL printed in the terminal (usually `http://localhost:5173`). It's connected to the **test** backend, so it's safe to click around and try things — nothing here is visible to anyone else until you publish (below).

## How to publish an update

Open a terminal in this folder and run one of these:

**To update the test version:**
```
npm run deploy:dev
```

**To update the live version:**
```
npm run deploy:prod
```

That's it — the command builds the latest changes and puts them live at the matching link above within a minute or two.

## A couple of things to know

- Always try changes on the **test version** first. Only run the "live" command once you're sure everything works.
- You need to be logged into the Firebase tool on your computer for these commands to work (this is a one-time setup, already done).
- Nothing gets published unless you run one of the two commands above — editing files on your computer alone doesn't change what people see online.

## Important: this only publishes the website, not the backend

This panel talks to a separate project — the Convex backend, which lives in the `carpool-app`
folder — and it also has a test version and a live version:

| This panel (website) | Talks to (backend) |
| --- | --- |
| Test version (`commuride-admin-dev`) | Convex **dev** deployment — updates automatically whenever `npx convex dev` is running in `carpool-app` |
| Live version (`commuride-admin-prod`) | Convex **prod** deployment — only updates when someone runs `npx convex deploy` in `carpool-app` |

If a change you're publishing here depends on new backend code (a new button that calls a brand-new
function, say), that backend code needs to be deployed too — otherwise the live site will show the
button but it won't work. For the **test version** this basically never needs a separate step, since
the dev backend auto-updates. For the **live version**, deploy the backend first:

```
cd ../carpool-app
npx convex deploy
```

This asks you to confirm in the terminal (it won't run unattended) — answer yes, then come back here
and run `npm run deploy:prod` as normal.
