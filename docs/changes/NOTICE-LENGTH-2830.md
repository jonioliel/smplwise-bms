# NOTICE-LENGTH-2830 - a notice whose end was cut

The body of a notice holds 180 characters (`notify_policy.render`); a longer one is cut at the end.

- The English notice about a block on a place was longer than that. It says the same in fewer words. The Hebrew one was short enough.
- `tests/test_notice_length_2830.py` checks every notice whose text is fixed (nothing in it, or numbers only), in Hebrew and in English, with large numbers.
- An older notice, about the reset of the two-step verification, was longer in both languages. It is shorter, and what to do comes before the details.
- Not here: a notice with a name, a place or a reason in it. There the long value should be cut, and not the end of the notice.
