# Wonder Book

A collage scrapbook of curiosities: each subject is a book spread with its own paper, a free collage of images, cut-outs, tape, scraps and text, plus questions, a reading shelf and a timeline.

## How it fits together

- `src/` is the source: `wonder-book.html` (the whole app in one page), `tex/` (paper textures and scrapbook pieces), `fonts/`.
- `app/` is the built copy the desktop app downloads. **Never edit it by hand.** Rebuild it with `python3 tools/build.py`.
- `desktop/` is the desktop shell (Electron). On every launch it reads `app/manifest.json` from this repository's `main` branch, downloads any changed files, checks each one against its hash, and switches to the new version. It keeps working offline with the last version it fetched.

## Publishing an update

1. Edit files in `src/`.
2. Run `python3 tools/build.py`.
3. Commit and push to `main`. Installed apps pick it up the next time they are opened (GitHub can take a few minutes to serve the new files).

Only changes to `desktop/` need a new download of the app itself.

## Building the desktop app

```bash
python3 tools/build.py
rm -rf desktop/app && cp -r app desktop/app
npx @electron/packager desktop "Wonder Book" --platform=darwin --arch=arm64 --icon=desktop/icon.icns --electron-version=33.2.1 --out=dist
```

A person's pages, notes and images are stored on their own computer and never in this repository.
