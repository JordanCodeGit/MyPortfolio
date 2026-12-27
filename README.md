# Jordan Angkawijaya

**[jordanaw.vercel.app](https://jordanaw.vercel.app)**

![Four views of the site: Jordan in the morning at the start of the street, then in front of a school at noon, under lanterns at dusk, and on a bench at night](.github/preview.png)

My portfolio. While you scroll, I walk through a small town from morning to night, with a companion you choose. Each stop is about something I did.

## How it works

- Every word is normal text on the page. Without scripts it's a plain page with still pictures.
- The page scrolls like any other page. A small engine reads the scroll position and moves the town behind the text.
- There are no cookies, no tracking and no forms. Music and animal sounds only play after a click on the note.
- If your device is set to reduce motion, nobody walks. The picture just changes from stop to stop.

It's made with [Next.js](https://nextjs.org), TypeScript and Tailwind CSS.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. `npm test` runs the tests, and `npm run build` makes the version for the web.

## Where things are

| Folder | What's inside |
|---|---|
| `lib/content.ts` | Every word and link on the page |
| `app/` | The page and its styles |
| `components/` | The parts of the page |
| `lib/walk/` | The engine that draws the town |
| `public/` | Pictures, sounds and my CV |
| `tests/` | The tests |

The two fonts are free to use, see [app/fonts](app/fonts/README.md).
