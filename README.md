<p align="center">
  <img src="desk/web/icon-192.png" width="96" alt="Savor icon">
</p>

<h1 align="center">%savor</h1>

<p align="center">
  A recipe rolodex for your ship.<br>
  Flip through the box, scale a recipe to what you have, cook with the timers running.
</p>

**Install:** `|install ~nosfyl %savor` in your dojo, or search ~nosfyl in Landscape.

## What it does

- **Box**: a rolodex you turn with the wheel, arrow keys, a drag or the first letter. Or a grid. Search, tags, favourites, a dice, and a sort by what's already in the pantry.
- **Recipes**: paste a link, paste the text, or type one. Ingredients and times in the method are picked out by themselves: tap an ingredient for its conversions and swaps, tap a time to start a timer.
- **Portions**: by servings, by multiple, by pan size, or by "I have 6 eggs". Grams or cups, using the weight of the actual ingredient.
- **Timers**: as many as you like, kept on your ship, so they ring on every device and as a notification.
- **Cook**: one step at a time in big type, with the screen kept on, read aloud if you want, then a rating, a note for next time (shown when you next set out the ingredients) and what it used up.
- **Plan** the week, **shop** for it by aisle minus what you have, and put it away in the **pantry**, which knows what to use up and what you can make.
- **Right-click** anything, or hold a finger on it: recipes, ingredients, steps, planned meals, the list, the pantry and timers.
- **Public recipes**: the globe on a recipe puts it on your public page.
- **Share** with other ships, as a link or as text.
- **Household**: one shopping list and one week plan between ships, once both say yes. A planned meal brings its recipe along. Pantry, ratings and the rest of your box stay yours.
- **No signal**: the box still opens, and what you tick, add or plan is sent when your ship is back in reach.
- **Backup**: everything in one file, photos included, and back again.

## The public page

`/savor` on your ship lists the recipes you've made public and nothing else. Each has its own address, such as `/savor/lemony-lentil-soup`. Visitors can scale, print, cook and run timers, all in their own browser. They see the whole recipe, its notes included, but never your ratings, plan, list or pantry.

In [Vantage](https://github.com/nosfyl/vantage), add it under **Settings → Visitors → Edit**. Savor also has widgets for timers, tonight and the shopping list, and its recipes show up in the launcher, where you can also type `timer 10m pasta` or `add 2 lemons, milk`.

## Working on it

`desk/app/savor.hoon` is the agent, `desk/web/` the page. `food.js` has the cooking maths: parsing, units, scaling, aisles. No build step.

`./dev.sh` pushes the desk to a development ship, `./deploy/nosfyl.sh update` to ~nosfyl and so to everyone who installed it.

MIT
