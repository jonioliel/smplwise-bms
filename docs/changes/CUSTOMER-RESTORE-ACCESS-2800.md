# CUSTOMER-RESTORE-ACCESS-2800 - three rules of the customers

Branch `pilot/CUSTOMER-RESTORE-ACCESS-2800`, on the 2.79.0 release commit (`30aaeb8e3`). One commit for each rule. No migration, no route, no
setting.

## 1. CUSTOMER-RESTORE-CONTACT-2800: who was taken off a customer stays off

After a merge the people of a customer who is here are the ones of today, with what each of them may see today. A resident who is here and is
not on the customer's card stays off it. A resident who is not here comes in with his place at the customer. The answer, the log and the
sentence on the backup screen count who stayed off (`contacts`): `services/customer_restore.py` `_Merge.removed`.
