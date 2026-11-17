/**
 * Polish names for the product catalogue.
 *
 * Not a word-for-word swap of the English: Polish needs either an adjective
 * that agrees ("wątroba wołowa") or a genitive ("udo z kurczaka"), and which
 * one is idiomatic differs per cut. So this is a flat table, hand-written,
 * rather than something composed from animal + part.
 *
 * Keys are the catalogue ids from lib/domain/animalParts.ts. A test asserts
 * the two stay in step, so a new product cannot ship untranslated.
 */
export const CATALOGUE_PL: Record<string, { label: string; note?: string }> = {
  // --- chicken ---
  chicken_whole: { label: "Kurczak cały", note: "bez podrobów i piór" },
  chicken_head: { label: "Głowa kurczaka" },
  chicken_neck_skin: { label: "Szyja kurczaka", note: "ze skórą" },
  chicken_wing: { label: "Skrzydło kurczaka" },
  chicken_rib_cage: { label: "Korpusy kurczaka", note: "korpusy" },
  chicken_back: { label: "Grzbiet kurczaka" },
  chicken_foot: { label: "Łapki kurczaka" },
  chicken_breast: { label: "Pierś z kurczaka", note: "z kością" },
  chicken_leg_quarter: { label: "Ćwiartka z kurczaka" },
  chicken_leg: { label: "Noga z kurczaka" },
  chicken_thigh: { label: "Udo z kurczaka", note: "z kością" },
  chicken_drumstick: { label: "Podudzie z kurczaka", note: "z kością" },
  chicken_breast_boneless: { label: "Pierś z kurczaka", note: "bez kości" },
  chicken_thigh_boneless: { label: "Udo z kurczaka", note: "bez kości" },
  chicken_drumstick_boneless: { label: "Podudzie z kurczaka", note: "bez kości" },
  chicken_heart: { label: "Serca kurczaka" },
  chicken_gizzard: { label: "Żołądki kurczaka" },
  chicken_liver: { label: "Wątróbka z kurczaka" },
  chicken_lung: { label: "Płuca drobiowe", note: "kurczak / indyk / kaczka" },

  // --- turkey ---
  turkey_whole: { label: "Indyk cały", note: "bez podrobów i piór" },
  turkey_neck: { label: "Szyja indyka" },
  turkey_wing: { label: "Skrzydło indyka" },
  turkey_back: { label: "Grzbiet indyka" },
  turkey_breast: { label: "Pierś z indyka", note: "z kością" },
  turkey_thigh: { label: "Udo z indyka", note: "z kością" },
  turkey_leg: { label: "Noga z indyka" },
  turkey_breast_boneless: { label: "Pierś z indyka", note: "bez kości" },
  turkey_thigh_boneless: { label: "Udo z indyka", note: "bez kości" },
  turkey_heart: { label: "Serca indyka" },
  turkey_gizzard: { label: "Żołądki indyka" },
  turkey_liver: { label: "Wątróbka z indyka" },

  // --- duck ---
  duck_whole: { label: "Kaczka cała", note: "bez podrobów i piór" },
  duck_head: { label: "Głowa kaczki" },
  duck_frame: { label: "Korpus kaczki" },
  duck_neck: { label: "Szyja kaczki" },
  duck_wing: { label: "Skrzydło kaczki" },
  duck_foot: { label: "Łapki kaczki" },
  duck_leg: { label: "Noga z kaczki", note: "udo z podudziem" },
  duck_breast_boneless: { label: "Pierś z kaczki", note: "bez skóry i kości" },
  duck_heart: { label: "Serca kaczki" },
  duck_liver: { label: "Wątróbka z kaczki" },

  // --- goose ---
  goose_gizzard: { label: "Żołądki gęsie" },

  // --- guineafowl ---
  guineafowl_whole: { label: "Perliczka cała", note: "patroszona, bez podrobów" },

  // --- rabbit ---
  rabbit_whole: { label: "Królik cały", note: "bez podrobów i futra" },
  rabbit_whole_prey: { label: "Królik w całości", note: "z podrobami i futrem" },
  rabbit_head: { label: "Głowa królika" },
  rabbit_meat: { label: "Królik", note: "mięso bez kości" },
  rabbit_liver: { label: "Wątróbka z królika" },
  rabbit_kidney: { label: "Nerki królika" },

  // --- lamb ---
  lamb_neck: { label: "Szyja jagnięca" },
  lamb_ribs: { label: "Żebra jagnięce" },

  // --- pork ---
  pork_feet: { label: "Nóżki wieprzowe" },
  pork_tails: { label: "Ogony wieprzowe" },
  pork_ribs: { label: "Żebra wieprzowe" },
  pork_loin: { label: "Schab" },
  pork_ham: { label: "Szynka wieprzowa" },
  pork_shoulder: { label: "Łopatka wieprzowa" },
  pork_heart: { label: "Serce wieprzowe" },
  pork_tongue: { label: "Ozór wieprzowy" },
  pork_liver: { label: "Wątroba wieprzowa" },
  pork_kidney: { label: "Nerki wieprzowe" },
  pork_spleen: { label: "Śledziona wieprzowa" },
  pork_brain: { label: "Mózg wieprzowy" },
  pork_pancreas: { label: "Trzustka wieprzowa" },
  pork_lung: { label: "Płuca wieprzowe" },

  // --- beef ---
  beef_stew: { label: "Wołowina gulaszowa" },
  beef_leg: { label: "Udziec wołowy", note: "udziec" },
  beef_tenderloin: { label: "Polędwica wołowa" },
  beef_flank: { label: "Łata wołowa" },
  beef_heart: { label: "Serce wołowe" },
  beef_tripe: { label: "Żwacz wołowy", note: "żwacz" },
  beef_tongue: { label: "Ozór wołowy" },
  beef_liver: { label: "Wątroba wołowa" },
  beef_kidney: { label: "Nerki wołowe" },
  beef_spleen: { label: "Śledziona wołowa" },
  beef_brain: { label: "Mózg wołowy" },
  beef_pancreas: { label: "Trzustka wołowa" },
  beef_lung: { label: "Płuca wołowe" },

  pork_cheek: { label: "Policzki wieprzowe" },
  pork_neck_meat: { label: "Karkówka wieprzowa", note: "bez kości" },
  pork_ear: { label: "Uszy wieprzowe", note: "chrząstka, liczona jako mięso" },
  beef_cheek: { label: "Policzki wołowe" },
  beef_brisket: { label: "Mostek wołowy" },
  beef_skirt: { label: "Przepona wołowa", note: "membrana" },
  beef_trachea: { label: "Tchawica wołowa", note: "chrząstka, liczona jako mięso" },
  beef_gullet: { label: "Przełyki wołowe", note: "chrząstka, liczona jako mięso" },

  // --- fish ---
  fish_sprat: { label: "Szprotki", note: "całe, drobnych ości nie liczymy" },
  fish_mackerel: { label: "Makrela", note: "cała, drobnych ości nie liczymy" },
  fish_cod: { label: "Dorsz", note: "filet" },
  fish_salmon: { label: "Łosoś", note: "filet" },

  // --- eggs ---
  egg_whole: { label: "Jajo", note: "ze skorupką" },
  egg_no_shell: { label: "Jajo", note: "bez skorupki" },


  // --- vegetables ---
  veg_carrot: { label: "Marchew" },
  veg_pumpkin: { label: "Dynia" },
  veg_spinach: { label: "Szpinak" },
  veg_broccoli: { label: "Brokuł" },
  veg_zucchini: { label: "Cukinia" },
  veg_green_beans: { label: "Fasolka szparagowa" },
  veg_sweet_potato: { label: "Batat" },
  veg_cucumber: { label: "Ogórek" },
  veg_celery: { label: "Seler naciowy" },
  veg_beetroot: { label: "Burak" },
  veg_kale: { label: "Jarmuż" },
  veg_mixed: { label: "Warzywa mieszane", note: "mieszanka" },

  // --- fruit ---
  fruit_apple: { label: "Jabłko", note: "bez pestek" },
  fruit_blueberry: { label: "Borówki" },
  fruit_banana: { label: "Banan" },
  fruit_pear: { label: "Gruszka", note: "bez pestek" },
  fruit_strawberry: { label: "Truskawki" },
  fruit_raspberry: { label: "Maliny" },
  fruit_watermelon: { label: "Arbuz", note: "bez pestek" },
  fruit_mango: { label: "Mango", note: "bez pestki" },
  fruit_mixed: { label: "Owoce mieszane", note: "mieszanka" },
};
