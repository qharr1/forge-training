# Australian Food Composition Database — reference food data

`afcd-foods.js` is adapted from Food Standards Australia New Zealand (FSANZ), **Australian Food Composition Database, Release 3 – Nutrient profiles**, December 2025. [Source files](https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/data-files).

The adapted data is distributed solely under the [FSANZ Data User Licence Agreement](https://www.foodstandards.gov.au/science-data/monitoringnutrients/afcd/datauserlicenceagreement), based on Creative Commons Attribution-ShareAlike 3.0 Australia. The licence applies to the reference data, not other independent software or data in this repository. FSANZ does not sponsor or endorse this application.

Changes: extracted food identifiers, names, values for energy, protein, available carbohydrate including sugar alcohols, total fat, fibre, total sugar and sodium; converted energy including dietary fibre from kJ to kcal; normalised whitespace; encoded selected values in compact JavaScript arrays. Preserved per 100 g and per 100 mL distinctions. No missing values are imputed. See `build-afcd.py` for the conversion.

**Limitation of Data Statement:** There are limitations associated with food composition databases. Food composition data used in the database or databases may represent an average of the nutrient content of a particular sample of foods and ingredients, determined at a particular time. The nutrient composition of foods and ingredients can vary substantially between batches and brands because of a number of factors, including changes in season, processing practices and ingredient source, and methods of calculation.

This work is based on Australian data and Australian data may not be appropriate for use in other countries.

The licence's disclaimers of warranties and liability apply; please refer to the linked licence. Match the correct food, preparation and measurement basis. Where appropriate, use the actual product's nutrition label instead of a reference average.

Other packaged-product searches use [Open Food Facts](https://world.openfoodfacts.org/) under its [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/); that remote data is independent of the AFCD reference database.
