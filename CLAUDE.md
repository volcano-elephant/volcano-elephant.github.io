# Notes for Claude

- Each game is `games/<slug>/` (index.html, optional game.json and cover.jpg) or a single `games/<slug>.html`. `site/build.mjs` makes everything else. Never edit `dist/`.
- To add a game: add its files, write a `game.json` (see README), add a 1280x720 `cover.jpg` that shows real play, run `npm run build`, commit, push to `main`. The workflow publishes it.
- Keep a game's folder name once it is public. The folder name is its web address.
- Games are public and for children. Keep family names, locations and other private details out of games, covers and text.
- Copy style: short, plain sentences. British spelling.
