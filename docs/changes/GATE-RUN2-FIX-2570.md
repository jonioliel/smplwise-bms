# GATE-RUN2-FIX-2570 - wire ratchet after FIX-TK5-2573

## Why
FIX-TK5-2573 added `POST /tickets/rfqs/{rfq_id}/vendors/{vendor_id}/link/new` to the
2.57 train without a wire response model. `scripts/wire_ratchet.py` on the train head
(aaadfbb3d) reports `tickets_rfq 50->51`, so `test_wire_ratchet_2480.py` fails there.
Found by the RFQ-FIX6-2580 row; confirmed by the lead on a clean export of aaadfbb3d.

## Change
- `scripts/wire_ratchet_baseline.json`: `tickets_rfq` 50 -> 51, total 897 -> 898
  (`wire_ratchet.py --ratchet --allow-raise`).

## Reason for the raise (required by the ratchet)
The train is frozen for release; modelling the full RFQ answer is new work. The raise
is the documented single route above. Follow-up in 2.58: model that route (or the RFQ
detail answer it returns) and lower the baseline back to 50 or below.

## Tests
- `scripts/wire_ratchet.py` on aaadfbb3d: UP `tickets_rfq 50->51` before; in balance after.
- `smplwise_vms/backend/tests/test_wire_ratchet_2480.py` (PC): 3 failed / 4 passed before; 7 passed after.
