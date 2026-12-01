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
* **activity**: For a mini game or a special card. Use one of these: `brain`, `stoplight alone`, `stoplight watched`, `stoplight compare`, `nowlater`, `anchor`, `memory show`, `memory ask`, `witness`, `witness reveal`, `expert`, `ruling`, `lawlink`, `timeline`, `nextcase`, `profile`, `passport`, `feedback`.
* **brain**: Which brain areas light up on this card. Use `pfc` (prefrontal cortex), `striatum` (ventral striatum), and `amygdala`, with a straight line between them, like `pfc|striatum`. Use `jury` on vote cards to show the Jury's Brain.
* **shift_from**: For a second vote only: the id of the first vote on the same question, like `vote2_before`. This turns on the Verdict Shift graph. Both votes must have the same options.
* **heat**: For votes only. `cold` (calm, private, no timer) or `hot` (countdown, heartbeat, everyone sees the votes come in).
* **timer**: For hot votes: the number of seconds, like `20`. When time runs out, voting closes by itself.
* **strikable**: Write `yes` on an evidence card to let players press Objection. The host can then strike it from the record.
* **range**: For the Anchor Trap: lowest, highest, and unit, like `0|250|hours`.
* **answer**: For `memory ask`: the correct choice, written exactly like one of the options.
* **ref**: For `witness reveal`: the id of the witness card.
* **predict**: Write `yes` on a vote to let the audience guess which answer will win.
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

## New features (all are off unless a card turns them on)

* **Hot and Cold rounds**: put `cold` or `hot` in the heat column of a vote. For the classic test, ask the same question twice: first cold, then hot, with shift_from pointing to the cold vote.
* **Strike From the Record**: write `yes` in the strikable column of an evidence card. To see if struck evidence still changed minds, put a vote before the card and the same vote after it (with shift_from).
* **Anchor Trap**: activity `anchor`. In options, write the high number, then the low number, like `200|20`. In the text, write `{anchor}` where the number goes, like `The prosecutor asks for {anchor} hours.` Half the players see each number.
* **Law Link card**: activity `lawlink`. In options, write three parts with straight lines between them: what happened in your brain, what the law does today, and what should change.
* **Ten Years Later**: activity `timeline`. In options, write each moment like `2012: Graham was given a new sentence.`
* **Next Case teaser and Join buttons**: activity `nextcase`. In options, write each button as its label, a space, and the web address, like `Join Mind on Trial https://mindontrial.org`.
* **Juror Type**: on the profile card, write `juror` in options. Players get The Changer, The Anchor, or The Rock.

* **Memory Trap**: a card with activity `memory show` flashes a picture for the seconds in the timer column (5 if empty). Put the picture's web address in options. Pictures can go in the `public/cases/images` folder. Later, a card with activity `memory ask` asks about a detail: choices in options, the correct one in the answer column.
* **Unreliable Witness**: a card with activity `witness`. In options, write each version of the statement, in order. Each time a player opens it again, they see the next version. Later, a card with activity `witness reveal` and the witness card's id in the ref column shows all versions.
* **Secret Brain Cards**: add a role with the id `accused` (max_players 1). Then add rows with type `secret`: a title and the text. Only the accused sees them, and chooses when to reveal each one. The host screen then shows it to everyone.
* **Question the Expert**: activity `expert`. In options, write each question, two colons, and the answer, like `Can a scan read minds? :: No. Scans show group averages.` Players vote for a question, and the host shows the answers. A live advisor can also answer out loud.
* **Write the Ruling**: activity `ruling`. Each player writes a short ruling. The host can show one on screen, star the best ones, and download all of them.
* **Predict the Jury**: write `yes` in the predict column of a vote. Audience members on the Watch screen type a nickname and guess the winner. The host screen shows how many guessed right.

To try them all, host the case called **Feature Demo (practice only)**.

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
