# Carpool Admin Panel

This is the admin dashboard used to manage rides, verifications, payments, and support for the Carpool app.

## Where it lives online

There are two versions of this site:

- **Test version** — for trying out changes safely before anyone else sees them.
  👉 https://carpool-admin-dev.web.app

- **Live version** — the real one, used for actual admin work.
  👉 https://carpool-admin-prod.web.app

Both versions look and work the same — the only difference is which version they're connected to behind the scenes (test data vs. real data).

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
