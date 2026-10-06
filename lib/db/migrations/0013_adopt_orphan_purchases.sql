-- Purchases logged from the Today screen were saved without a plan, so they
-- counted towards nothing and appeared on no screen: the user had logged them
-- and the plan still read 0. Adopt each orphan into the plan of the same pet
-- whose days cover the day it was bought. Anything with no such plan stays
-- unattached.
UPDATE `purchases`
SET `stock_up_id` = (
  SELECT `p`.`id` FROM `stock_up_plans` AS `p`
  WHERE `p`.`pet_id` = `purchases`.`pet_id`
    AND `p`.`started_at` IS NOT NULL
    AND `purchases`.`purchased_at` >= `p`.`started_at`
    AND `purchases`.`purchased_at` < `p`.`started_at` + `p`.`target_days` * 86400000
  ORDER BY `p`.`started_at` DESC
  LIMIT 1
)
WHERE `stock_up_id` IS NULL;
