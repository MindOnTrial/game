# How a Case File works

Each case is one table. You can make it in Google Sheets. Each row is one thing in the game. The first column, **type**, says what kind of row it is.

## The columns

* **type**: `case`, `role`, or `step`
* **id**: A short name with no spaces, like `vote1`. Each id must be different.
* **act**: The part of the game, like `Act 1: Friends`
* **lens**: For steps: `facts`, `neuro`, `law`, or `vote`. Leave empty for welcome and closing cards.
* **title**: The big heading on the card
* **text**: The words on the card
* **options**: For votes: the choices, with a straight line between them, like `Yes|Partly|No`. For Now or Later: each choice written as "20 points now or 30 points in 1 month", with a straight line between choices.
* **activity**: For a mini game or a special card. Use one of these: `brain`, `stoplight alone`, `stoplight watched`, `stoplight compare`, `nowlater`, `profile`, `passport`, `feedback`.
* **brain**: Which brain areas light up on this card. Use `pfc` (prefrontal cortex), `striatum` (ventral striatum), and `amygdala`, with a straight line between them, like `pfc|striatum`. Use `jury` on vote cards to show the Jury's Brain.
* **shift_from**: For a second vote only: the id of the first vote on the same question, like `vote2_before`. This turns on the Verdict Shift graph. Both votes must have the same options.
* **backup**: The paper version of this card, for the backup script, in case the app stops working.
* **max_players**: For roles only: the most players with this role. `0` means no limit.
* **status**: For the case row only: `draft` (not checked), `review` (sources added, waiting for the team), or `checked` (the team approved it)
* **prompt_judge, prompt_prosecution, prompt_defense, prompt_juror**: What each role sees as "Your job now" on this card. Leave empty if nothing.
* **sources**: Source numbers and full web addresses

## The rows

1. **One `case` row.** The title and a short summary of the case.
2. **One `role` row for each role.** The text is the instructions that player sees when they join.
3. **One `step` row for each card,** in the order they are shown.
4. **One `source` row for each source.** The id is the source number, the title is the full citation, and the text is the full web address. On a card, the **sources** column lists the numbers it uses, like `1|6`. Cards show them as [1] [6], and the backup script lists every source in full.

## Mini games

* **Stoplight Challenge**: add a step with activity `stoplight alone`, then a step with `stoplight watched`. A step with `stoplight compare` shows the two side by side.
* **Now or Later**: add a step with activity `nowlater` and put the choices in options.
* When players finish, the host clicks **Close the game and show results**.

## Closing cards

* **Decision Profile**: a step with activity `profile`. Each player sees their own result.
* **Passport stamp**: a step with activity `passport`. Put the stamp name in options, like `Founding Player`.
* **Feedback**: a step with activity `feedback`. Put the questions in options, with a straight line between them. Start each question with `stars:` for a star rating or `text:` for a typed answer, like `stars:How much fun was tonight?|text:What should we change?`

## Rules for the text

* Use simple English.
* **Never use a dash of any kind.** Use a comma, a colon, or "to" instead. For example, write "18 to 21 year olds".
* Check every fact against a real source before an event.

## Add a new case

1. Make a copy of `public/cases/graham.csv` and give it a new name, like `public/cases/newcase.csv`.
2. Change the rows.
3. Add the case to `public/cases/cases.json`.

Later we will let the game read a Google Sheet directly.
