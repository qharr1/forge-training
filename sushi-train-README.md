# Sushi Train Australia catalogue

Snapshot assembled 29 December 2026 for Forge Training, with 214 searchable restaurant dishes, takeaway variants and common condiments. It is an independent reference, not endorsed by or connected to Sushi Train Australia.

## Sources and reliability

* [Sushi Train Australia menu](https://sushitrain.com.au/menu/) — dish names and categories, including regional variants. Not every restaurant carries every item.
* [Sushi Train allergen information](https://sushitrain.com.au/nutrition/) — the chain's public document describes allergens, not comprehensive energy/macronutrient panels. This catalogue is **not** an allergen guide.
* Published energy (94 entries): menu kJ and named takeaway piece counts from [Upper Coomera](https://guava.failover.uber.com/au/store/sushi-train-upper-coomera/-yMOkznyS_uLP2xYWrP8eQ), [Coomera](https://guava.failover.uber.com/au/store/sushi-train-coomera/KuL3-jCcUWC2T80rU0WHaQ), [Ormeau Station](https://guava.failover.uber.com/au/store/sushi-train-ormeau-station/7I-GBt_RVQ2Qw2lMXj5UBg), [Helensvale](https://guava.failover.uber.com/au/store/sushi-train-helensvale/DMXxgwx7Vp60_S1-yZTVDA) and other Australian Sushi Train takeaway listings on Uber Eats, cross-checked when available. These are advertised figures, not a measured nutrient analysis; portion sizes, recipes, sauce inclusions and preparation may differ between dining in and takeaway.
* Macros are **rough estimated** protein, available carbohydrate and fat amounts based on typical components (rice, fish/meat, avocado, tofu, batter, mayonnaise and sauces), informed by generic Australian food composition values in the [FSANZ AFCD](https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd). These are independently authored approximations, not Sushi Train-provided values or an exact ingredient recipe calculation. Unknown fibre, sugar and sodium remain blank. For the 106 original entries without listed energy, energy is estimated from the approximate macro mix (4 kcal/g protein and carbohydrate, 9 kcal/g fat); fibre and other energy contributors are not separately counted. Use the actual nutrition label if available.

## Units

The rows in `sushi-train-foods.js` retain the reference piece count and published kJ (if found). A listed 4-piece order is divided by 4 into per-piece energy, using 1 kcal = 4.184 kJ; macros are proportionately adjusted to be consistent with the listed energy. This is an energy constraint, **not validation of the macro composition**. Default piece counts are convenience suggestions only, not confirmed dine-in plate counts. Count the actual pieces eaten; all dishes can be edited. For bowls, desserts and sauces with no piece count, one serving represents one whole named dish or stated quantity. Platters represent the **entire** listed platter; use a fractional serving to log your share. Some items have only broad ingredient estimates where recipes are not published.

No private meal or diary information is sent to Sushi Train, Uber Eats, or another service when searching the bundled catalogue. The data is cached for offline searching after the app updates.

## Mini udon (v1.14.1)

The [official menu](https://sushitrain.com.au/menu/) identifies fourteen regular/curry udon options available in mini sizes. All are now separate entries. No credible whole-mini-bowl nutrition panel or verified portion ratio was found. A third-party listing for mini chicken karaage udon describes an 80 g serving, which is not a verified whole bowl, so it was not used. Each mini entry estimates half of the corresponding regular bowl energy and estimated macros. The mini chicken karaage udon starts at approximately 277 kcal (regular listing: 2,320 kJ). This is a convenience estimate, not a measured or restaurant-published mini value; it is editable in the diary and recipes. The 94 original listed-energy entries are unchanged.
