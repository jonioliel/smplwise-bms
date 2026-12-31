# METER-PAGE-SPECS-2871 - the test of the page of a meter presses the tab of the chart

A test only: no change of a screen, of the server or of a text. Base: `pilot/TRAIN-2871` at `fd0fc0e8af`. The file is `frontend/tests/unit-meter-control-pages-2780.spec.ts`.
It needs the invented building of a development server. Against a build it skips itself, so a gate does not show what it says.

Five tests failed on a tablet: "everything the card of a meter has is on its page". Nothing is missing on the screen. On a tablet the page of a meter has three tabs, and the chart of the consumption is in
the second, "גרפים וצריכה"; the test looked for it on the first. It now presses the tabs, as a person does, so it holds on a desktop, a tablet and a phone. "The actions work on the page" and "who may only look" do the same.

- On a phone the head of the page does not say that a meter is a main one, and the diagram does not say where its links come from, by the code. The test does not ask for these two on a phone.
- A test has three minutes in place of one: up to eight loads of the page from a development server took more than a minute on a busy PC.
