// eight to start a box with
const R = (name, serves, prep, cook, tags, ings, steps, notes = '') => ({ name, serves, prep, cook, tags: tags.split(' '), ings: ings.trim(), steps: steps.trim(), notes });
export const STARTERS = [
R('Weeknight tomato pasta', 4, 5, 25, 'dinner pasta vegetarian', `
400 g spaghetti
4 tbsp olive oil
4 cloves garlic, thinly sliced
1/2 tsp chili flakes
1 (28 oz) can whole tomatoes, crushed by hand
1 tsp salt
1 handful basil
60 g parmesan, grated`, `
Warm the olive oil and garlic in a wide pan over low heat for 4 minutes, until the garlic smells sweet and is just turning gold.
Add the chili flakes, then the tomatoes and salt. Simmer for 18 minutes, stirring now and then, until it looks jammy at the edges.
Meanwhile boil the spaghetti in well-salted water until a minute short of done. Keep a mug of the water.
Toss the spaghetti through the sauce with a splash of the water for 1 minute. Tear in the basil and finish with the parmesan.`, 'The mug of pasta water is what makes it glossy.'),
R('Sheet-pan chicken and potatoes', 4, 15, 45, 'dinner chicken', `
8 chicken thighs, bone-in
700 g potatoes, in 1-inch chunks
1 lemon, sliced
6 cloves garlic, unpeeled
3 tbsp olive oil
2 tsp salt
1 tsp smoked paprika
1 tsp dried oregano
1 handful parsley, chopped`, `
Heat the oven to 425°F. Dry the chicken well.
Toss the potatoes, garlic and lemon with half the olive oil and half the salt on a big sheet pan. Roast for 10 minutes.
Rub the chicken with the rest of the oil and salt, the paprika and the oregano.
Sit the chicken on the potatoes, skin up. Roast 35-40 minutes, until the skin is crisp and the thickest piece reads 175°F.
Rest 5 minutes, squeeze over the soft garlic and scatter with parsley.`),
R('Black bean chili', 6, 15, 50, 'dinner vegetarian soup', `
2 tbsp olive oil
1 large onion, diced
2 bell peppers, diced
4 cloves garlic, minced
2 tbsp chili powder
2 tsp ground cumin
1 (28 oz) can crushed tomatoes
3 cans black beans, drained
1 cup vegetable stock
1 1/2 tsp salt
1 square dark chocolate, optional
2 tbsp lime juice`, `
Soften the onion and peppers in the olive oil over medium heat for 10 minutes.
Stir in the garlic, chili powder and cumin for 1 minute, until it smells toasty.
Add the tomatoes, black beans, stock and salt. Bring to a bubble, then simmer 35 minutes with the lid ajar.
Melt in the chocolate, sharpen with the lime juice and taste for salt.`, 'Better on day two. Freezes for three months.'),
R('Miso salmon and greens', 2, 10, 12, 'dinner fish quick', `
2 salmon fillets
2 tbsp white miso
1 tbsp honey
1 tbsp soy sauce
2 tsp sesame oil
1 tsp fresh ginger, grated
300 g bok choy, halved
2 scallions, sliced
1 cup rice, to serve`, `
Start the rice first.
Whisk the miso, honey, soy sauce, ginger and half the sesame oil. Spread it over the salmon and leave 10 minutes.
Broil the salmon on a lined tray for 8 minutes, until it's blistered and flakes at the edge.
Fry the bok choy, cut side down, in the rest of the sesame oil for 3 minutes. Serve with the scallions on top.`),
R('Overnight focaccia', 8, 20, 25, 'bread baking', `
For the dough:
500 g bread flour
400 g water, lukewarm
10 g salt
1 tsp instant yeast
2 tbsp olive oil
To finish:
4 tbsp olive oil
1 sprig rosemary
1 tsp flaky salt`, `
# Night before
Stir the flour, water, salt and yeast to a shaggy dough. Rest 15 minutes, then fold it over itself a few times with wet hands.
Pour over the olive oil, cover and chill for 12 hours.
# On the day
Tip the dough into a well-oiled 9×13″ pan. Leave somewhere warm for 2 hours, until it wobbles.
Heat the oven to 450°F. Oil your fingers and dimple the dough right to the bottom. Scatter with rosemary and flaky salt.
Bake 22-25 minutes, until deep gold. Cool 10 minutes on a rack.`),
R('Buttermilk pancakes', 4, 10, 15, 'breakfast quick', `
2 cups flour
2 tbsp sugar
2 tsp baking powder
1/2 tsp baking soda
1/2 tsp salt
2 cups buttermilk
2 eggs
4 tbsp butter, melted
1 cup blueberries, optional`, `
Whisk the flour, sugar, baking powder, baking soda and salt.
Whisk the buttermilk, eggs and melted butter, then fold into the flour until only just mixed. Lumps are good. Rest 10 minutes.
Cook quarter-cupfuls in a lightly buttered pan over medium heat for 2 minutes, until bubbles stay open. Dot with blueberries.
Flip and cook 1 minute more. Keep warm in a 200°F oven.`),
R('Brown butter chocolate chip cookies', 24, 25, 12, 'baking dessert', `
225 g butter
200 g brown sugar
100 g sugar
2 eggs
2 tsp vanilla extract
320 g flour
1 tsp baking soda
1 tsp salt
250 g dark chocolate, chopped`, `
Melt the butter in a light-coloured pan and keep going for 6 minutes, until it foams and smells of nuts. Cool 20 minutes.
Beat in both sugars, then the eggs and vanilla, for 2 minutes until glossy.
Fold in the flour, baking soda and salt, then the chocolate. Chill at least 30 minutes.
Heat the oven to 350°F. Scoop 24 balls onto lined trays, well apart.
Bake 11-12 minutes. The middles should look underdone. Cool 10 minutes on the tray.`, 'Dough balls freeze well. Bake from frozen, 2 minutes longer.'),
R('Lemony lentil soup', 4, 10, 35, 'soup lunch vegetarian', `
2 tbsp olive oil
1 onion, diced
2 carrots, diced
3 cloves garlic, minced
1 1/2 tsp ground cumin
1/2 tsp turmeric
1 1/2 cups red lentils, rinsed
6 cups vegetable stock
1 tsp salt
3 tbsp lemon juice
1 handful cilantro`, `
Cook the onion and carrots in the olive oil over medium heat for 8 minutes.
Add the garlic, cumin and turmeric for 1 minute.
Add the lentils, stock and salt. Simmer for 20 minutes, until the lentils fall apart.
Blend half for a creamy soup, or leave it as it is. Stir in the lemon juice and top with cilantro.`),
];
