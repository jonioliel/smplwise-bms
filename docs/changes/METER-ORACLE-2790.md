# METER-ORACLE-2790: the counter of the meters against meters whose truth is known

Branch `pilot/METER-ORACLE-2790`, on `pilot/METER-FALSE-READING-2790`. Tests only; the product does not change.

`tests/meter_oracle.py` invents meters: a register that really counts (steady, varying, none, high, on and off; a new register up to a very old
one; steps of one unit up to a thousand), a gateway that reports it every minute, five or fifteen, and a server that looks every minute. Faults
are put over the reports. Because the meter is invented, the right total is known before the counter sees anything:

- the total is the truth, at most one reading late, and at no moment is more counted than was used;
- where nobody could know the truth from the readings alone, the counter has to say so (an event, or a reading that is still held), and may be
  wrong by no more than the meter could have measured.

| Kinds | |
|---|---|
| Nothing is wrong | a healthy meter; no reports for an hour or a week; the program starts again; a real reset, declared or not |
| One report | zero, x1000, x0.001, a small or a large drop, an old value, a negative value |
| An hour | zero, x1000, x0.001, a level too low or too high that goes on counting, an old value, a stuck value, a stuck digit, another meter's values |
| From here on | the unit changes (x1000, x0.001), two meters are swapped |
| Around the meter | `last_reset` moves and the register does not, a declared replacement, the clock of the server jumps and comes back |
| Two of them | one after the other |

`tests/test_meter_oracle_2790.py` runs 1,560 of them from a fixed seed, electricity and water (5 s of processor time).

**Healthy meters: no failure is ever allowed.** For the other kinds `KNOWN` holds the exact number that fails today, with the reason. More fails
the test as a regression; fewer fails it too, and asks to lower the number. The list only gets shorter.

**A healthy meter whose limit is too low** has tests of its own: a steady load of 3, 12 and 50 times the limit, a new number every minute or every
five, a register that has just begun or an old one. All of it is counted, at most two readings late. When such a meter also restarts, on any of
ten following minutes, no more than four readings are lost.

One more test drives nine meters through the real `EnergyStore` and compares the totals, so the oracle hands the readings over as the store does.
