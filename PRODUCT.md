# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
People who keep their links, to-dos and short notes in one place and need them on every device. Two confirmed groups:
- Users of the URL Bookmarker Chrome extension, opening the same synced data from a phone or another computer.
- The wider public, using the website on its own as a bookmark manager (confirmed by the owner; no further detail on this audience yet).

Typical moments: paste a link on the phone to keep it for later, open a saved link quickly at a desk, tick off a to-do, jot a note.

## Product Purpose
A personal start page and bookmark manager that works anywhere you can sign in. Success: a link is saved in seconds, found again in seconds, and is the same on every device.

## Positioning
Syncs both ways with the URL Bookmarker Chrome extension through one Supabase row per user, so the extension (new-tab page in Chrome) and the website are two views of the same data. Installable as an app (PWA) with an Android share target, so "Share → Bookmarks" saves a page from any app.

## Operating Context
- Desktop: a browser tab kept open, or the installed app window; keyboard use (`/` to search, Alt+Up/Down to move folders).
- Phone: installed to the home screen, one-handed, often on mobile data; links arrive through the share sheet.
- Works offline from the copy on the device; syncs every 60 s and when the tab returns to view.

## Capabilities and Constraints
- Sign in with email and password; sign-up and password reset by emailed one-time code (Supabase Auth).
- Home: greeting with the user's name, clock and world clocks, Google search, frequently used links.
- Bookmarks in folders: add (title and icon read from the page by the server), rename, move, delete with Undo, search, drag folders to reorder, import/export JSON in the extension's format.
- To-do list and notes with tabs and basic formatting.
- Data shape and the merge rules in `lib/sync.js` must stay compatible with the extension; changing them breaks sync.
- Next.js 16 (App Router), React 19, plain JavaScript, plain CSS (`app/globals.css`), no UI library. Deployed by the owner on Vercel.

## Brand Commitments
- Name: "Bookmarks", subtitle "Developed by Lakshay".
- App icon: white bookmark ribbon on blue `#2563eb` (`public/icon-*.png`, drawn by `lib/make_icons.py`, same as the extension).
- The owner allowed the website's look to diverge from the extension's (photo background and frosted glass are no longer binding).
- Owner preference: no purple gradients, emoji or glow; plain, clean, neutral UI.

## Evidence on Hand
- Real usage: the owner's own account (about 195 links in about 20 folders). Not to be shown in screenshots or docs.
- Screenshots in `screenshots/` use made-up sample data ("Alex").
- No testimonials, user counts, logos of customers or press. Do not invent any.

## Product Principles
1. Speed to save and to find beats everything else.
2. The phone is a first-class device, not a shrunk desktop.
3. Never lose data: Undo over confirm dialogs, offline copy, sync that merges rather than overwrites.
4. Stay compatible with the extension's data.
5. Quiet interface; the user's links are the content.

## Accessibility & Inclusion
No product-specific standard set. Baseline: WCAG 2.2 AA contrast, full keyboard use, visible focus, reduced-motion support.
