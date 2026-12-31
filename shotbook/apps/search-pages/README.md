# Pages for search engines

Builds plain pages in English and German for the site around the app: some guides, target faces and disciplines. They hold no script and ask nothing from other servers.

```sh
pnpm install && pnpm --filter '@rangefoundry/shotbook^...' run build
node apps/search-pages/src/index.ts <folder of the site>
```

The folder must hold the finished site with its `sitemap.xml`, `tokens.css`, `fonts/` and `icon.png`. The command adds the pages and `pages.css`, and puts their addresses into the sitemap. It makes every page before it writes the first one, and it overwrites nothing.

- `src/content.ts` says which records get a page, and holds the sentences written for each. A sentence has no digits: `{ten}` and the like take the number from the catalogue.
- `src/pages.ts` makes the HTML. Guides come from `packages/guides`, names of columns from `packages/texts`, drawings from `packages/svg-drawings`.

To add a page, add its id to `src/content.ts` with a sentence in each language. A page says something of its own, so not every record gets one.

The address of a page never changes: other sites link to it.
