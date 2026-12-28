"""Convert FSANZ AFCD Release 3 nutrient workbook to the app's reference data.
Download the workbook from https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/data-files
Only the named columns and units are extracted. Original values are not imputed.
Requires openpyxl. Usage: python build-afcd.py path/to/AFCD.xlsx
"""
import json, sys, math
from pathlib import Path
from openpyxl import load_workbook
w=load_workbook(sys.argv[1],read_only=True,data_only=True)
data=[]
for tab,unit in [('All solids & liquids per 100 g','g'),('Liquids only per 100 mL','mL')]:
    sh=w[tab]
    cols=['Public Food Key','Food Name','Energy with dietary fibre, equated (kJ)','Protein (g)','Available carbohydrate, with sugar alcohols (g)','Fat, total (g)','Total dietary fibre (g)','Total sugars (g)','Sodium (Na) (mg)']
    headers=[' '.join(str(x).split()) for x in next(sh.iter_rows(min_row=3,max_row=3,values_only=True))]
    idx=[headers.index(k) for k in cols]
    def number(value):
        return value if isinstance(value,(float,int)) and math.isfinite(value) and value>=0 else None
    for row in sh.iter_rows(min_row=4,values_only=True):
        k,name,kj,*nut=[row[i] for i in idx]
        if not k or not name or number(kj) is None:continue
        data.append([k,' '.join(name.split()),unit,round(kj/4.184,2),*[number(v) for v in nut]])
notice="""// Adapted from Food Standards Australia New Zealand (FSANZ), Australian Food
// Composition Database, Release 3 – Nutrient profiles (December 2025).
// Source: https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/data-files
// Licensed under the FSANZ Data User Licence Agreement:
// https://www.foodstandards.gov.au/science-data/monitoringnutrients/afcd/datauserlicenceagreement
// Changes: selected columns, kJ converted to kcal, whitespace normalised, JSON representation.
// Limitation of Data Statement: There are limitations associated with food composition databases.
// Food composition data used in the database or databases may represent an average of the nutrient
// content of a particular sample of foods and ingredients, determined at a particular time.
// The nutrient composition of foods and ingredients can vary substantially between batches and brands
// because of a number of factors, including changes in season, processing practices and ingredient
// source, and methods of calculation.
// Based on Australian data; Australian data may not be appropriate for use in other countries.
// FSANZ does not endorse this application. See afcd-README.md for details.
"""
Path('afcd-foods.js').write_text(notice+'const AFCD_FOODS='+json.dumps(data,separators=(',',':'),ensure_ascii=False)+';\n',encoding='utf-8')
print(len(data),'measures;',len({r[0] for r in data}),'unique food IDs')
