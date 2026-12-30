# anujssmishra.github.io

Personal website of Anuj S.S Mishra, Ph.D. scholar in Information Technology & Systems at IIM Lucknow.
Live at **https://anujssmishra.myfanverse.in** (GitHub Pages, custom domain set in `CNAME`).

The front page is a wall with a door for each part of the site; the research portfolio is behind the first one, at `/portfolio/`. There is no build step: plain HTML, a stylesheet and a small script for each of the two pages.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The front page: name, one line about you, the doors and the contact links |
| `assets/css/doors.css`, `assets/js/doors.js` | The front page's styles and script (light switch, doors that open) |
| `portfolio/index.html` | The research portfolio: all of its content |
| `assets/css/site.css` | The portfolio's styles, colours (light and dark), layout |
| `assets/js/site.js` | The portfolio's theme toggle, mobile menu, copy buttons, and the papers-and-talks chain in the header area |
| `assets/fonts/` | Self-hosted Archivo and IBM Plex Mono (SIL Open Font License) |
| `assets/img/` | Portrait crops (a background-blurred head-and-shoulders crop, Dec 2026), the pictures behind the doors (`door-portrait.webp`, `door-earth.webp`), and the social-sharing images (`og-doors.jpg` for the front page, `og.jpg` for the portfolio) |
| `assets/video/` | The videos in the notes. Each one is three files with the note's name: the video (`.mp4`), its still picture (`.jpg`) and its captions (`.vtt`) |
| `CV-PhD-ANUJ-SS-MISHRA.pdf` | The CV that every "CV" link opens: a two-page CV built from the portfolio's content. Replace this file to update it; keep the name |
| `.github/workflows/uptime.yml` | A daily check that the site is up. If it is down, it opens a "Website is down" issue, which GitHub emails to you, and it closes that issue when the site is back. It can also be run by hand from the Actions tab |
| `travel-map/` | The travel map maker at `/travel-map/`: a page where anyone can turn their trips into an animated map and save it as a video. It has its own styles, scripts and pictures, and uses nothing from the rest of the site. The front page has a door to it. To remove it, delete this folder and its door |
| `404.html`, `robots.txt`, `sitemap.xml`, `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | Site plumbing |

The `google-site-verification` tag in the `<head>` of `index.html` keeps the site verified in Google Search Console. Leave it in place.

## The doors

Each door is one `<li>` in the list of doors in `index.html`: a link, the drawing of the door, what is behind it, and its two lines of text.

- **Change where a door leads, or its text:** edit the `href` and the `label` in that `<li>`.
- **New note:** point the Notes door at it, and change "Latest: …" and the words behind the door.
- **Add a door:** copy the Notes `<li>` (`door--panel`). Change the link, the text and what is in `room`, and give the door its own colour with `style="--door: #2f6f8f"` on the link. Up to three doors stand side by side on phones; four stand two by two. Wide screens put up to four on one wall; for more, change `--n: 4` in `doors.css`.
- **Remove a door:** delete its `<li>`. The rest move up by themselves.
- **Bring the café door back:** it is kept in `door-source/cafe.html`. Paste it back in before `</ul>`.

Old links to parts of the portfolio, such as `/#publications`, are sent on to `/portfolio/#publications` by the short script in the `<head>`. The daily check looks for `id="name"` on the front page, so keep it on the heading.

## Common updates to the portfolio

**Add a conference paper or talk.** In `portfolio/index.html`, find the right year under "Conference papers and talks" and copy an existing `<li class="entry">` block. To have it appear in the chain of blocks under the introduction, keep these attributes on the `<li>`:

```html
<li class="entry" id="p-short-id" data-chain data-date="2027-08-12" data-short="AMCIS" data-place="City">
```

- `data-date` (YYYY-MM-DD) orders the chain.
- `data-short` and `data-place` are the two words shown on the block.
- Add `data-state="pending"` for something accepted but not yet presented; it is drawn as a dashed block.

The fingerprints on the blocks are computed in the browser from the entry's text, so nothing else needs editing. If you add a pending entry, add a sentence to the chain note (`.chain-note`) saying what dashed blocks mean. When the talk has happened, remove `data-state="pending"`, change the status text and dot (`dot--pending` to `dot--done`), and remove that sentence.

Then link the new entry from the matching theme under "Research" (Artificial intelligence, Blockchain systems, Digital public infrastructure, Cyber risk) by adding it to that theme's "Related work" line.

**Authors.** Each entry has an author line under its title, with your name in bold:

```html
<p class="entry-authors"><strong>Anuj S.S Mishra</strong>, Arunabha Mukhopadhyay</p>
```

**Change a status** (for example "Conditionally accepted" to "Accepted"): edit the `entry-status` paragraph of that entry.

**Update the date in the footer** ("Last updated …") and the `lastmod` in `sitemap.xml` whenever content changes.
