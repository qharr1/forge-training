// Sushi Train Australia menu names; serving estimates, not official nutrition panels.
// [name, category, reference quantity (0 = a whole dish), estimated P/C/F grams for
// that quantity, published kJ for that quantity (null = estimated energy), default log quantity]
// Published energy taken from listed Australian takeaway servings; converted to kcal.
// See sushi-train-README.md for sources, assumptions and limitations.
const SUSHI_TRAIN_FOODS = (() => {
  const groups={
    Nigiri:`
Salmon Nigiri|4|17|38|11|962|2
Salmon Belly Nigiri|2|8|18|9
Maguro (Raw Tuna) Nigiri|2|11|18|1
Zuke Maguro (Marinated Tuna) Nigiri|2|11|19|1
Ebi (Prawn) Nigiri|2|9|18|1
Amaebi (Sweet Prawn) Nigiri|2|8|18|1
Hamachi (Kingfish) Nigiri|2|9|18|4
Engawa (Flat Fish) Nigiri|2|8|18|5
Pink Shrimp Nigiri|2|9|18|1
Shimesaba (Mackerel) Nigiri|2|9|18|7
Ika (Squid) Nigiri|2|8|18|1
Ika Sugata (Baby Squid) Nigiri|2|8|18|1
Tako (Octopus) Nigiri|2|8|18|1
Hotate (Scallop) Nigiri|4|13|38|1|742|2
Tsubugai (Baby Clam) Nigiri|2|8|18|1
Akagai (Ark Shell) Nigiri|2|8|18|1
Smoked Duck Nigiri|2|9|18|6
Tamago (Sweet Omelette) Nigiri|2|6|20|4
Salmon & Onion Nigiri|2|9|19|5
Salmon & Avocado Nigiri|2|8|18|7
Kanikama (Crab Stick) Nigiri|4|8|38|2|718|2
Unagi (Eel) Nigiri|2|9|21|7
Unatama (Eel & Egg) Nigiri|2|8|21|6
Chicken & Avocado Nigiri|4|22|43|20|1808|2
Chicken Avocado Spicy Nigiri|2|10|22|11
Mini Ebi Tempura (Prawn Tempura) Nigiri|4|12|42|8|950|2
Mini Ebi Tempura & Avocado Nigiri|2|6|22|7
Mini Ebi Fry (Prawn) Nigiri|2|7|23|6
Mini Ebi Fry & Avocado Nigiri|2|7|23|8
Ebi Katsu (Prawn Cutlet) Nigiri|2|7|25|7
Ika Tempura (Squid) Nigiri|2|8|24|6
Kanikama Tempura Nigiri|2|5|24|6
Kanikama Avocado Nigiri|2|5|21|6
`,
    Aburi:`
Aburi Salmon Nigiri|4|17|39|15|1192|2
Aburi Salmon Belly Nigiri|2|8|19|10
Aburi Salmon Roll|4|10|28|10
Aburi Salmon & Avocado Seafood Ship|2|8|20|11
Salmon Volcano Ship|4|15|38|12|1094|2
Aburi Chicken Cheese Roll|6|19|39|9|1288|3
Aburi Hotate (Scallop) Nigiri|4|13|39|4|848|2
Aburi Wagyu Large Nigiri (Teriyaki Sauce & Shallot)|1|11|20|11
Volcano Roll|4|12|29|15
Aburi Wagyu Beef Roll|4|15|29|10|1130|2
Aburi Wagyu Beef Nigiri|4|17|38|11|1344|2
Aburi Chicken Cheese Nigiri|2|12|20|9
Aburi Chashu (Roast Pork) Nigiri|2|9|19|10
`,
    Ship:`
Avocado Seafood Ship|4|11|39|12|1300|2
Tuna Salad Ship|4|16|37|5|1030|2
Egg Salad Ship|4|12|37|8|1138|2
Hokki Salad (Surf Clam Salad) Ship|2|6|20|6
Kanikama Salad Ship|4|9|39|5|990|2
Ikura (Salmon Caviar) Ship|2|9|18|5
Lobster Salad Ship|2|7|19|7
Tobiko (Flying Fish Roe) Ship|4|10|30|1|656|2
Salmon Toro (Salmon Belly) Ship|2|8|18|8
Uni (Sea Urchin) Ship|2|7|18|3
Negitoro (Raw Tuna Belly) Ship|2|9|18|7
Salmon & Ikura Ship|4|20|38|4|1142|2
Salmon & Avocado Seafood Ship|4|16|40|17|1552|2
Salmon & Tobiko Ship|2|9|19|5
Wagyu Capsi Ship|2|9|20|7
`,
    Roll:`
Salmon Roll|12|21|54|7|1512|6
Tuna Salad Roll|6|8|25|7|806|6
Negitoro Roll (Fresh Fatty Tuna & Shallot)|6|9|25|7
Prawn & Avocado Roll|4|8|27|5
Tekka Roll (Raw Tuna)|12|23|55|1|1328|6
S.A.O Roll (Salmon, Avocado & Onion)|4|9|27|8
Salmon & Avocado Roll|8|15|49|7|1270|4
Salmon Avocado & Cream Cheese Roll|4|9|27|11
Salmon Dynamite Roll|8|15|47|4|1146|4
Chicken & Avocado Roll|8|17|52|7|1424|4
Hot Hot Chicken Roll|6|16|49|15|1600|3
Chicken Avocado Cream Cheese Roll|8|17|50|11|1544|4
Sesame Roll|4|7|28|8
Spicy Tuna Roll|4|10|27|7
Sunset Roll|4|9|28|10
Semi Dried Tomato Avocado & Cream Cheese Roll|4|5|28|11
Sweet Chilli Prawn Roll|4|9|32|8
Teriyaki Chicken & Avocado Roll|8|18|46|3|1192|4
Tiger Roll|8|22|65|23|2360|4
Chilli Wagyu Beef Roll|8|14|40|4|1018|4
Crunchy Roll|6|14|48|10|1412|3
Ebi Fry (Prawn) Roll|8|20|70|24|2400|4
Tuna Salad & Avocado Roll|8|14|48|7|1278|4
Dragon Roll|6|12|37|9|1170|3
Tuna Salad Palm Roll|1|11|34|8
Twin Roll|4|10|30|8
Prawn Stick Roll|4|8|28|7
Chicken Egg Salad Roll|4|12|29|10
Soft Shell Crab Roll|4|11|32|12
Sushi Train Roll|4|10|29|10
Karaage (Deep Fried Chicken) Roll|4|17|42|16|1602|2
California Roll|4|11|34|8|1050|2
Salmon Tempura Roll|4|11|33|12
Spicy Chicken Roll|8|16|46|5|1232|4
Mini Chicken Roll|6|10|27|3|720|6
Mini Teriyaki Chicken Roll|6|10|27|3|727|6
Chicken Roll|4|15|37|12|1338|2
`,
    Vegetarian:`
Avocado Roll|6|4|25|6|709|6
Asparagus Roll|6|4|26|1
Cucumber Roll|12|6|58|1|1102|6
Kanpyo Roll (Pickled Gourd)|6|3|31|1
Natto Roll (Fermented Soybeans)|6|8|26|4
Oshinko Roll (Pickled Radish)|6|3|28|1
Ume Q Roll (Plum Paste & Cucumber)|6|3|28|1
Asparagus & Avocado Roll|4|4|27|6
Vegetarian Roll|4|5|29|6
Inari (Sweet Tofu Pocket)|4|14|56|8|1392|2
Seaweed Ship|4|6|39|9|1138|2
Okra Tempura Nigiri|2|4|24|6
Asparagus Tempura Nigiri|2|4|24|6
Carrot & Pumpkin Tempura Nigiri|2|4|27|6
Corn Kakiage Nigiri|2|4|26|6
Kakiage Nigiri|4|7|34|4|806|2
Nasu (Eggplant) Tempura Nigiri|2|4|24|7
`,
    Entree:`
Takoyaki (Octopus Puffs)|4|8|26|10
Okonomiyaki (Seafood Pancake)|0|13|31|15
Tsukune (Chicken Meatballs)|2|12|11|8
Yokohama Shaomai (Pork & Prawn Dim Sim)|2|8|13|6
Agedashi Tofu|0|13|16|13|969
Aji Fry (Fried Fish)|1|9|11|7
Calamari|8|23|34|22|1774|4
Crab Claw|1|5|10|5
Creamy Croquette|1|4|18|8
Edamame|0|10|6|5
Gyoza (Pork Dumplings)|8|13|35|9|1156|4
Harumaki (Spring Roll)|6|7|35|13|1198|2
Kaki Fry (Crumbed Fried Oyster)|2|7|17|9
Vegetable Gyoza|8|8|33|9|1024|4
Karaage (Deep Fried Chicken)|8|48|34|58|3580|4
Spicy Karaage (Deep Fried Chicken)|8|48|35|58|3600|4
Miso Soup|0|3|4|1
Ebi Tempura (Prawn Tempura)|4|15|20|13|1076|2
`,
    'Noodles & rice':`
Chicken Karaage Udon|0|30|67|20|2320
Chicken Katsu Udon|0|29|70|18|2280
Ebi Tempura Udon|0|18|63|10|1711
Kakiage Udon|0|15|68|10|1782
Original Udon|0|13|57|5|1392
Vege Tempura Udon|0|13|75|13|1982
Wagyu Beef Udon|0|19|59|8|1596
Chicken Karaage Curry Udon|0|30|76|21|2530
Chicken Katsu Curry Udon|0|29|77|19|2490
Ebi Tempura Curry Udon|0|18|72|11|1921
Kakiage Curry Udon|0|15|76|11|1992
Original Curry Udon|0|13|66|6|1602
Vege Tempura Curry Udon|0|13|82|14|2192
Wagyu Beef Curry Udon|0|19|68|9|1806
Kakitama Chicken Karaage Udon|0|37|68|25
Kakitama Chicken Katsu Udon|0|36|70|23
Kakitama Ebi Fry Udon|0|24|71|16
Kakitama Ebi Tempura Udon|0|24|65|15
Kakitama Oyster Udon|0|24|68|16
Kakitama Wagyu Teriyaki Udon|0|25|64|16
Ramen Noodle Soup|0|20|54|13|1723
Chicken Karaage Rice Bowl|0|43|96|39|3797
Chicken Katsu Rice Bowl|0|40|99|29|3417
Teriyaki Chicken Rice Bowl|0|35|91|11|2517
Unagi (Eel) Rice Bowl|0|29|90|16|2667
Salmon & Ikura Rice Bowl|0|31|75|14|2287
Kakitama Chicken Karaage Rice Bowl|0|41|92|32
Kakitama Chicken Katsu Rice Bowl|0|40|96|28
Kakitama Ebi Fry Rice Bowl|0|27|92|25
Kakitama Prawn Tempura Rice Bowl|0|27|87|24
Kakitama Oyster Rice Bowl|0|25|89|25
Kakitama Wagyu Beef Rice Bowl|0|32|89|26
Chicken Karaage Curry Rice Bowl|0|36|94|32|3407
Chicken Katsu Curry Rice Bowl|0|35|93|25|3077
Rice (Plain)|0|5|54|1
`,
    Sashimi:`
Salmon Sashimi|9|20|0|16|945|3
Tuna Sashimi|9|30|0|1|558|3
Kingfish Sashimi|9|22|0|3|450|3
Mixed Sashimi|9|23|0|7|651|3
`,
    Dessert:`
Jelly|0|1|13|0|237
Blueberry Cheesecake|0|7|42|27|1840
Caramel Custard|0|8|37|10|1120
Chocolate Mousse|0|6|38|28|1790
Chocolate Fondant|0|6|38|18
Gelato (Banana)|0|3|24|4
Gelato (Green Tea)|0|4|25|7
Gelato (Mango)|0|2|26|3
Gelato (Rich Milk)|0|4|23|9
Taiyaki (Chocolate & Custard)|0|5|33|7
Strawberry Mousse|0|5|40|22|1560
Apple Custard Crumble|0|5|43|14|1300
`,
    'Sets & platters':`
Chicken Lover|0|35|90|20|2866
Salmon Lover|0|30|74|21|2580
Roll Lover|0|32|110|18|2978
Hot Dish Set|0|35|66|45|3528
Chicken Platter|0|100|260|65|8410
Happy Platter|0|78|252|54|7429
Ocean Platter|0|95|205|34|6329
Mini Roll Platter|0|82|304|58|8689
Mix Platter|0|96|280|96|9968
Vege Platter|0|42|257|43|6637
`,
    Sauces:`
Soy Sauce (5 mL)|0|0.4|0.3|0
Pickled Ginger (10 g)|0|0.1|2|0
Wasabi (5 g)|0|0.2|2|0.1
Mayonnaise (15 g)|0|0.1|1.3|10
Teriyaki Sauce (15 g)|0|0.5|5|0
Sweet Chilli Sauce (15 g)|0|0|9|0
`
  };
  const rows=[];
  for(const [category,lines] of Object.entries(groups)){
    for(const line of lines.trim().split('\n')){
      const [name,qty,p,c,f,kj,defaultQty]=line.split('|');
      const pieces=+qty,base=pieces||1,estimated=[+p,+c,+f],published=kj!=null&&kj!=='';
      // The macro mix is an approximation. Scale its energy contribution to the
      // published kJ where available, without inventing fibre/sugar/sodium.
      const rough=4*estimated[0]+4*estimated[1]+9*estimated[2];
      const kcal=published?+kj/4.184:rough;
      const factor=published?kcal/rough:1;
      rows.push({name,category,pieces,defaultQty:defaultQty?+defaultQty:(pieces||1),
        values:{kcal:kcal/base,protein:estimated[0]*factor/base,carbs:estimated[1]*factor/base,fat:estimated[2]*factor/base,fibre:null,sugar:null,sodium:null},
        publishedKj:published?+kj:null});
    }
  }
  // The official menu marks these fourteen udon dishes as available in mini sizes.
  // No dependable nutrition panel or serving-size ratio was found for the mini bowls.
  // Use half the regular listed energy and estimated macros as a transparent,
  // editable starting assumption, NOT a published mini energy value.
  const miniChoices=new Set([
    'Chicken Karaage Udon','Chicken Katsu Udon','Ebi Tempura Udon','Kakiage Udon',
    'Original Udon','Vege Tempura Udon','Wagyu Beef Udon',
    'Chicken Karaage Curry Udon','Chicken Katsu Curry Udon','Ebi Tempura Curry Udon',
    'Kakiage Curry Udon','Original Curry Udon','Vege Tempura Curry Udon','Wagyu Beef Curry Udon'
  ]);
  return rows.flatMap(row=>miniChoices.has(row.name)?[row,{
    ...row,name:'Mini '+row.name,defaultQty:1,publishedKj:null,estimatedMini:true,
    values:Object.fromEntries(Object.entries(row.values).map(([k,v])=>[k,v==null?null:v/2]))
  }]:[row]);
})();
