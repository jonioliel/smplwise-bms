# FLAKY-HOUSE-OFF-2880 - the spec of "turn everything off" in a building presses the button when it is on the screen

Seen in the full gate of 2.87.0 (31.12.2026): `evidence-mb-home-2500.spec.ts`, line 117, "Q66: 'כבה הכל' of a building sends that building only". It fell once and passed when the gate ran it again alone,
so the gate counts it as FLAKY and not as a failure. It also fell once on a workstation. No product code changes here.

- The cause, from reading the test: `openHome` waits for the frame of the page (`.hs.v2`), and the test then takes `[data-act="houseOff"]` out of the page at once and presses it. Nothing waits for the button itself.
- To do: wait until the button is there, visible and enabled, and only then press it. Look at the other places in the file that press through `page.evaluate` right after `openHome` in the same way.
- Not to do: a longer fixed wait, or a second try inside the test.

Accepted when the test passes 30 times in a row, also with the reading of the devices held back for two seconds, and when it still fails if the press sends another building or no building.
