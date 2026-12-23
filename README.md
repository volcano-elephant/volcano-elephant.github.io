# Volcano Elephant

Free browser games. Play them at **https://volcano-elephant.github.io**

## Add a game

1. Open the [upload page](https://github.com/volcano-elephant/volcano-elephant.github.io/upload/main/games).
2. Drag your game in. It can be one `.html` file, or a folder with an `index.html` in it.
3. Press the green **Commit changes** button.

Wait about two minutes. The game is now on the site, with its own page, picture and share card. The search listing (sitemap) updates too.

To replace a game, upload a file or folder with the same name. To remove one, delete it from the `games` folder.

## Make a game page better (optional)

The site reads the name and description from inside your game file. To write your own, add a file called `game.json` to the game's folder. For a single file such as `space-race.html`, call it `space-race.json` and put it next to the game.

```json
{
  "title": "Space Race",
  "tagline": "Beat the aliens to Mars",
  "description": "One or two sentences. Google and X show this.",
  "about": ["First paragraph.", "Second paragraph."],
  "controls": [["Steer", "Arrow keys"], ["Jump", "Space"]],
  "tags": ["Space", "Racing"]
}
```

The site takes a photo of the game for you. To use your own picture, add `cover.jpg` to the folder (or `space-race.jpg` next to a single file). Wide pictures work best, such as 1280 by 720.

## Change the site name, coffee link or X name

Edit `site.json`.

## Move to your own web address

Buy a domain, add it in **Settings, Pages, Custom domain**, then change `url` in `site.json`.
