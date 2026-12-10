# Bookmarks (website)

The URL Bookmarker extension as a website: open it on any phone or computer, sign in, and your links, folders, to-dos, notes, greeting name and world clocks are there. It uses the **same Supabase account and data** as the extension (`bookmarker_data` table), so a link saved in the extension shows up here and the other way round.

*Developed by Lakshay.*

## Screenshots

The screenshots use made-up sample data.

**Home:** greeting, clock, Google search, your most-used links and world clocks, over an Unsplash slideshow.

![Home](screenshots/home.png)

**Bookmarks:** every saved link as a card with its site icon, in folders. Press `/` to search.

![All bookmarks](screenshots/bookmarks.png)

**To-do:** a simple checklist that syncs with the extension.

![To-do](screenshots/todo.png)

**Sign in:** the same account as the extension. The eye button shows the password.

![Sign in](screenshots/signin.png)

**On a phone:** folders become a strip at the top. Each link's copy, edit and delete sit behind its "⋯" button, so titles get the full width.

<img src="screenshots/phone.jpg" alt="Bookmarks on a phone" width="300">

## What it does

- **Sign in** with the extension's email and password, **Create account**, or **Forgot password?** (emailed code). Same rules as the extension.
- **Home:** greeting, clock, Google search, frequently used links, world clocks, over the Unsplash slideshow.
- **Add link** (header): paste an address and the title fills in from the page (or type your own); pick a folder or type a new name. Saved before the title arrived? The link gets it a moment later. Links saved earlier whose title is just their address, or that have no icon, get the page title and icon too, in the background after you sign in. Drag folders in the sidebar to reorder them (or Alt+Up / Alt+Down), the same as in the extension. The site reads the page on its server (`/api/title`), only for signed-in users and only public addresses.
- **Folders and search:** rename, delete (with Undo), edit titles, copy links. Press `/` to search. Alt+Up / Alt+Down on a folder moves it.
- **Deleting** a link happens at once, with **Undo** in the message that appears (no "are you sure?" box).
- **Frosted glass** over the photo: bright photos are dimmed so text stays readable. With "reduce transparency" turned on in your system settings, the panes turn solid.
- **To-do** and **Notes** with tabs and formatting, as in the extension.
- **Import / Export** the same `bookmarks.json` file as the extension.
- **Install it as an app:** on Android and in Chrome or Edge on a computer, click **Install app** in the header. On iPhone, tap **Share** in Safari, then **Add to Home Screen**. It opens in its own window, works offline (your links come from the copy saved on the device and sync when you're back online), and long-pressing the icon offers **Add link**. On Android it also shows up in the **Share** menu: share a page to Bookmarks and the Add link panel opens with it filled in.

Not here (browser-only features of the extension): Chrome's own bookmarks, the backup folder, the update button.

## Run it

```
npm install
npm run dev
```

`.env.local` holds the Supabase URL and publishable key (copy `.env.example`). The publishable key is public by design: row-level security lets each user read only their own row. Never put the `service_role` key here.

`node lib/sync.check.mjs` checks the sync rules; `node lib/title.check.mjs` checks title reading and the private-address guard.

## Put it online

Deploy to [Vercel](https://vercel.com) (free): import the folder or its GitHub repo, add the two variables from `.env.example` under **Environment Variables**, deploy. The address Vercel gives you is the link to open on your phone.

The Supabase project needs nothing new: the extension's `supabase.sql` already created the table and its policies.

## Keep in step with the extension

`lib/sync.js` copies the extension's merge rules (`mergeSync` in `shared.js`, the stamping in `background.js`). If those change in the extension, change them here too.
