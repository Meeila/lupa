#!/usr/bin/env bash
# Seeds the simulator's database with realistic demo data for App Store
# screenshots, then sets the app language.
#
#   bash design/seed-screenshots.sh <udid> <pl|en> [empty]
#
# "empty" seeds the plan with no purchases at all — the state where the plan
# exists but the shopping hasn't happened, which the Today screen has to show
# as zero days with the plan's days outlined rather than filled.
#
# The app must have been launched once already so migrations have run.
set -euo pipefail
UDID="${1:?usage: seed-screenshots.sh <udid> <pl|en>}"
LANG_CODE="${2:?usage: seed-screenshots.sh <udid> <pl|en> [empty]}"
MODE="${3:-full}"
BUNDLE=com.bozenaczech.lupa

CONTAINER=$(xcrun simctl get_app_container "$UDID" "$BUNDLE" data)
DB="$CONTAINER/Documents/SQLite/barf.db"
[ -f "$DB" ] || { echo "no database at $DB — launch the app once first"; exit 1; }

NOW=$(($(date +%s) * 1000))
DAY=$((24 * 60 * 60 * 1000))
STARTED=$((NOW - 2 * DAY))     # plan is two days in
RUNOUT=$((NOW + 8 * DAY))      # purchases cover eight days

if [ "$MODE" = "empty" ]; then
  PURCHASES=""
else
  PURCHASES="INSERT INTO purchases
  (pet_id,purchased_at,grams,animal_part_id,meat_g,bone_g,organs_g,liver_g,veg_g,fruits_g,stock_up_id)
VALUES
  (1,$((NOW - 3 * DAY)),2500,'chicken_thigh',1975,525,0,0,0,0,1),
  (1,$((NOW - 3 * DAY)),300,'beef_liver',0,0,0,300,0,0,1),
  (1,$((NOW - 2 * DAY)),900,'veg_carrot',0,0,0,0,900,0,1),
  (1,$((NOW - 1 * DAY)),400,'chicken_heart',0,0,400,0,0,0,1);

INSERT INTO stock_state (pet_id,current_grams,runout_date) VALUES (1,4100,$RUNOUT);"
fi

sqlite3 "$DB" <<SQL
PRAGMA foreign_keys = OFF;
DELETE FROM purchases; DELETE FROM stock_up_plans; DELETE FROM stock_state;
DELETE FROM pet_profiles; DELETE FROM pets; DELETE FROM settings;

INSERT INTO pets (id,name,species,birthdate,weight_g,weight_unit,activity_level,neutered,created_at)
VALUES (1,'Lupa','dog','2022-03-14',18000,'kg','moderate',1,$NOW);

INSERT INTO pet_profiles (pet_id,first_time_on_raw,feeds_bones,has_veggies)
VALUES (1,0,1,1);

-- 450 g/day x 14 days = 6300 g, split at the adult ratios
INSERT INTO stock_up_plans
  (id,pet_id,target_days,daily_grams_snapshot,
   target_muscle_g,target_bone_g,target_organs_g,target_liver_g,target_veg_g,target_fruits_g,
   created_at,started_at)
VALUES (1,1,14,450,3465,630,315,315,1260,315,$STARTED,$STARTED);

-- Part-filled, so the progress bars read as a real shop in progress
$PURCHASES

INSERT INTO settings (id,weight_unit_default,notif_lead_days,notif_hour,active_pet_id,language)
VALUES (1,'kg',3,9,1,'$LANG_CODE');
SQL

echo "seeded ($LANG_CODE, $MODE): pet Lupa, 14-day plan two days in"
