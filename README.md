# anujssmishra.github.io

Personal website of Anuj S.S Mishra, Ph.D. scholar in Information Technology & Systems at IIM Lucknow.
Live at **https://anujssmishra.myfanverse.in** (GitHub Pages, custom domain set in `CNAME`).

The front page is a short intro and then one large picture and button for each part of the site: an object floating in a pool of water. The research portfolio is at `/portfolio/`. There is no build step: plain HTML, a stylesheet and a small script for each of the two pages.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The front page: your intro, the links and the contact links |
| `assets/css/liquid.css`, `assets/js/liquid.js` | The front page's styles, and the script that draws its water (and runs the light switch) |
| `front-source/` | The drawings behind two of the front page's pictures: the papers and the stop button. The globe comes from the travel map maker |
| `portfolio/index.html` | The research portfolio: all of its content |
| `assets/css/site.css` | The portfolio's styles, colours (light and dark), layout |
| `assets/js/site.js` | The portfolio's theme toggle, mobile menu, copy buttons, and the papers-and-talks chain in the header area |
| `assets/fonts/` | Self-hosted Archivo and IBM Plex Mono (SIL Open Font License) |
| `assets/img/` | Portrait crops (a background-blurred head-and-shoulders crop, Dec 2026), the front page's pictures (`me.webp`, and `float-….webp`, one for each link), still water for browsers that cannot draw it (`water-day.webp`, `water-night.webp`), and the social-sharing images (`og-front.jpg` for the front page, `og.jpg` for the portfolio) |
| `assets/video/` | The videos in the notes. Each one is three files with the note's name: the video (`.mp4`), its still picture (`.jpg`) and its captions (`.vtt`) |
| `CV-PhD-ANUJ-SS-MISHRA.pdf` | The CV that every "CV" link opens: a two-page CV built from the portfolio's content. Replace this file to update it; keep the name |
| `.github/workflows/uptime.yml` | A daily check that the site is up. If it is down, it opens a "Website is down" issue, which GitHub emails to you, and it closes that issue when the site is back. It can also be run by hand from the Actions tab |
| `travel-map/` | The travel map maker at `/travel-map/`: a page where anyone can turn their trips into an animated map and save it as a video. It has its own styles, scripts and pictures, and uses nothing from the rest of the site. The front page links to it. To remove it, delete this folder and its link |
| `404.html`, `robots.txt`, `sitemap.xml`, `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | Site plumbing |

The `google-site-verification` tag in the `<head>` of `index.html` keeps the site verified in Google Search Console. Leave it in place.

## The links on the front page

Each link is one `<li>` in the list of links in `index.html`:

```html
<li>
  <a class="card" href="https://example.com/">
    <span class="thumb" data-pool><img src="/assets/img/float-example.webp" width="1200" height="750" alt=""></span>
    <b class="title">Name of the link</b>
    <span class="line">One short line about it</span>
    <span class="button">Open it</span>
  </a>
</li>
```

- **Add a link:** copy a block like this one and change its address, picture, title, line and button. The layout fits itself to any number: one column on phones, two on tablets, three on laptops, and the last row always fills the width. The water draws itself under every `data-pool`.
- **Its picture:** one object on a transparent background, 1200 × 750 pixels, saved in `assets/img/`; it floats in the pool. A photo works too: add `class="photo"` to its `<img>` and it fills the pool. With no picture, delete the `<img>` and the pool stays empty.
- **New note:** point the Notes link at it and change "Latest: …".
- **Remove a link:** delete its `<li>`.
- **Bring the café link back:** use the block above with `https://myfanverse.in/`, "Café discovery", "Cafés in Lucknow by area, mood and budget" and "Find a café".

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
