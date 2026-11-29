-- FIX-WA3-2572 (DEEP-REVIEW-2571-WISKEY-ACCESS WA3-01, owner decision 29.11 = a): the person who asked a door's current explicit
-- emergency OPEN attempt (`door_emergency.retry_open`, "try again" on a door whose OPEN ended unknown). The direct engine's context
-- resolver (`wiskey_emergency_direct.incident_context`) authorizes and names THIS person for that attempt and for the bounded retries
-- that follow it; NULL = the incident's starter (`door_emergency_incidents.requested_by`), as before.
-- Number 0228: the next number on the 2.57 train (0227 is the last); pilot/CAL-BILL-2580 (2.58) also drafted a 0228 and takes the next free number.
-- Additive only; older code never reads the column. Rollback: leave it (NULL everywhere = every attempt is the starter's, the 2.56 behaviour).
ALTER TABLE door_emergency_doors ADD COLUMN attempt_by TEXT;
