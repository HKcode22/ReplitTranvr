# Other independent sources: what was read on 2026-12-29 (item 69)

Added beside `independent-source-terms.md`, which covers NOAA. Nothing here is legal advice.

## ADSB.lol: read, not turned on

Its API documentation gives the licence as ODbL 1.0. The Open Data Commons summary of that
licence, which is not the licence text: public use must be attributed, and an adapted database
that is used publicly, or that produces publicly used works, must itself be offered under ODbL.

**Decision for Cycle 2 (made under the owner's 2026-12-29 delegation): not turned on.** A
training set built with it and then used in a product could have to be published. That choice
belongs with the product-use decision (item 70). The full licence text has not been read.

## FAA airport status: turned on for Cycle 2

A United States government feed. Works of the United States government are generally not
protected by copyright inside the United States. The FAA web policies page read on this date
states no further condition for the status feed, and no feed-specific terms were found.

## BTS on-time data: not read, not turned on

The BTS policy page refused an automated request (HTTP 403), so its terms have not been read.
It is not used. As item 63 records, it could not label individual Cycle 2 records anyway.

## ADSB.lol: the licence text, read December 29, 2026 (later the same day)

From https://opendatacommons.org/licenses/odbl/1-0/ (an engineering reading, not legal advice):

- Commercial use is expressly included (section 3.1).
- Share-alike applies to a **Derivative Database that is used publicly** (4.4). A **Produced Work** does not
  create a derivative database (4.5b), and use inside an organisation is exempt (4.5c).
- A publicly used Produced Work needs a notice naming the database and the licence (4.3).
- The licence has no clause about model training. Treating a trained model as a Produced Work is an
  inference, not something the text says.

So private training is allowed with little duty; publishing or selling a dataset built with it would not
be. Not turned on in Cycle 2 either way: the collecting job for it does not exist (item 18).
