// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_init.sql';
import m0001 from './0001_add_percent_override.sql';
import m0002 from './0002_purchase_split_drop_health.sql';
import m0003 from './0003_purchase_organs_liver.sql';
import m0004 from './0004_purchase_veg_fruits.sql';
import m0005 from './0005_add_composition_override.sql';
import m0006 from './0006_add_stock_up_plans.sql';
import m0007 from './0007_add_started_at.sql';
import m0008 from './0008_freezing_human_robot.sql';
import m0009 from './0009_jazzy_mister_fear.sql';
import m0010 from './0010_broken_night_nurse.sql';
import m0011 from './0011_useful_thena.sql';
import m0012 from './0012_split_weight_goal.sql';
import m0013 from './0013_adopt_orphan_purchases.sql';
import m0014 from './0014_add_target_weight.sql';
import m0015 from './0015_add_diet_pauses.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011,
m0012,
m0013,
m0014,
m0015
    }
  }
  