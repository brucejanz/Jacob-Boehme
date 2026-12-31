# Jacob Boehme Resources

An archive of the bibliography, translations and guide to the web on Jacob Boehme (1575-1624) that Bruce B. Janz compiled at Augustana and the University of Central Florida.

- `legacy/`: the original pages. Don't edit.
- `additions.json`: bibliography entries added since 2009. The build puts them into both versions, in order.
- `scripts/build.mjs`: turns `legacy/` into the site. Page names, groups, notes and the contact address are set here.
- `links.json`: what the December 2026 link check found for each outside link that had moved (`now`), survives only as an Internet Archive copy (`copy`) or has neither (`gone`).
- `assets/`: styles, fonts, search, and a tracing of the *Mysterium Pansophicum* frontispiece used on the original page.
- `docs/`: the finished site. Rebuilt each time, so don't edit it by hand.

To rebuild: `npm install`, then `npm run build`.
To publish: Settings > Pages > Deploy from a branch > `main`, folder `/docs`.

The original wording is kept, apart from Bruce's email address, the bibliography's own address and the entries in `additions.json`. The old home page was one long list, and each of its sections is now a page.

The old site also hosted an English translation of Martin Buber's 1901 essay on Boehme, which is not included.
