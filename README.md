# Mind on Trial: Verdict Lab

A free online neurolaw game. Players join with a room code and a nickname, get a role, and vote on a real case. The host screen is shared on Zoom.

This is **Phase 1, weeks of December 7, 14, and 21**: rooms, roles, the case player, votes, the brain map, the Stoplight Challenge, Now or Later, Verdict Shift, Decision Profile, Passport, feedback, and the backup script.

## What works now

1. **Rooms.** The host makes a room and gets a 5 letter code.
2. **Roles.** Players join with a nickname and get a role: judge, prosecution, defense, or juror. Roles are shared out fairly. The host can change any role with the "Players and roles" button.
3. **Case player.** The host moves through the case one card at a time. Every card comes from the Case File, not from the code.
4. **Votes.** Players vote on their phone. They can change their vote until the host closes voting. The host screen then shows the results.
5. **Three screens.** Host screen, player screen, and audience screen.
6. **Phone or laptop.** The first time someone opens the game, it asks: "Are you on a phone or a laptop?" The game then fits their screen. Every screen works on both, even the host screen. There is a small link at the bottom of each page to switch views.
7. **Brain map.** A drawing of the brain with three numbered areas: the prefrontal cortex (1), the ventral striatum (2), and the amygdala (3). The Case File says which areas light up on each card.
8. **The Jury's Brain (first version).** On vote cards, the brain on the host screen glows brighter as more players vote.
9. **Stoplight Challenge.** A driving game with 6 traffic lights. On yellow, players choose Stop (safe but slow) or Go (fast but they might crash). Played twice: first alone, then with everyone watching. In the watched round, the main screen shows each player's result. Then the host screen compares alone and watched.
10. **Now or Later.** Players choose between a small reward now and a bigger reward later. The host screen shows what the group chose for each choice.
11. **Verdict Shift.** Players vote, see new brain evidence, then vote again on the same question. The host screen shows the votes before and after, how many players changed their mind, and which way they moved. Each player sees if they changed their own mind.
12. **Decision Profile.** At the end, each player gets a short, fun result from their own choices: how they drove when watched, how they chose now or later, and if they changed their vote. The host screen shows only totals, never names. It always says it is for fun and learning, not a test or a diagnosis.
13. **Passport.** Each player gets a random Passport code and the Founding Player stamp. Returning players type their Passport code when they join to collect more stamps. The code has no name or email in it.
14. **Feedback.** Three quick questions at the end: two star ratings and one short answer. Answers are private: only the team can read them in Supabase.
15. **Backup script.** A printable script of the whole event, made from the Case File. See "Print the backup script" below.

16. **Stage 1 features, batch 1.** Hot and Cold rounds with a heartbeat, Strike From the Record, Anchor Trap, Law Link cards, Ten Years Later, the Next Case teaser with Join buttons, and Juror Types. They are off unless a Case File turns them on. Try them with the case **Feature Demo (practice only)**. See CASE_FILE_GUIDE.md.
17. **Stage 1 features, batch 2.** Memory Trap, Unreliable Witness, Secret Brain Cards, Question the Expert, Write the Ruling, and Predict the Jury. Also off unless a Case File turns them on. **Database update needed:** run the newest `supabase/schema.sql` once in the Supabase SQL Editor (it allows longer answers, for rulings).
18. **Sound.** Calm music and a heartbeat in Hot rounds, on the host screen. Turn it on or off with the **Sound** button. To let players hear it, tick **Share sound** when you share your screen in Zoom.

## Coming next

* Week of January 4: web address, test with 200 fake players, certificate drafts.

## Try it on your computer (Test mode)

Test mode needs no database. It works on **one computer only**. You open the host and the players in different browser tabs.

1. Install **Node.js** from https://nodejs.org (choose the LTS version). You only do this once.
2. Unzip the game folder.
3. Open the Terminal (Mac) or Command Prompt (Windows) inside the game folder.
4. Type this and press Enter. You only do this once:
   ```
   npm install
   ```
5. Type this and press Enter:
   ```
   npm run dev
   ```
6. The Terminal shows a web address, like `http://localhost:5173`. Open it in Chrome.
7. Click **Host a game**, then **Make a room**. You see a 5 letter code.
8. Open a **new tab** with the same address. Click **Join a game**, type the code and a nickname. Do this in 3 or 4 tabs to make several players.
9. Go back to the host tab. Click **Start the game**. Use **Next** (or the right arrow key) to move forward.
10. On a vote card, vote in each player tab. Then click **Close voting and show results** on the host tab.

To stop the game, press Control and C in the Terminal.

## Try it on a real phone

1. Your laptop and your phone must be on the **same WiFi**.
2. In the Terminal, inside the game folder, type this and press Enter:
   ```
   npm run phone
   ```
3. The Terminal shows two addresses. Look for the one next to **Network**, like `http://192.168.1.20:5173`.
4. On your phone, open Chrome or Safari and type that address exactly.
5. If your laptop asks "Allow incoming connections?", click **Allow**.

**Remember:** in Test mode, each device keeps its own games. A phone cannot join a room made on the laptop. To test on the phone alone, host in one phone tab and join from other phone tabs. When Supabase is set up, phones and laptops can all play together.

## Set up the real database (Supabase)

Do this when you are ready to play with people on different computers.

1. Go to https://supabase.com and make a free account.
2. Click **New project**. Give it a name, like "mind on trial game". Choose a strong database password and save it somewhere safe.
3. When the project is ready, click **SQL Editor** on the left.
4. Open the file `supabase/schema.sql` from the game folder. Copy everything in it. Paste it into the SQL Editor. Click **Run**. You should see "Success".
5. Click **Project Settings**, then **API**. You need two things:
   * **Project URL**
   * **anon public key** (this key is safe to put in a web page)
6. In the game folder, make a copy of the file `.env.example` and name the copy `.env.local`. (The Mind on Trial project is already set up: the zip includes a ready `.env.local` file, so you can skip steps 6 and 7.)
7. Open `.env.local` and paste the two values after the equal signs. Save it.
8. Stop the game (Control and C) and start it again with `npm run dev`. The yellow "Test mode" label is now gone. The game uses the real database.

**Updating an old database:** if you set up Supabase before, run the newest `supabase/schema.sql` again in the SQL Editor. It is safe to run more than once.

**Important:** free Supabase projects go to sleep after about one week with no use. **The day before each event**, log in to Supabase and open the project to wake it up.

## Put the game online (GitHub Pages)

1. In GitHub, sign in to the **mindontrial** account.
2. Make a new repository (a project folder), for example `game`.
3. Upload all files from the game folder. **Do not** upload `node_modules`, `dist`, or `.env.local`.
4. The Supabase address and public key are in the file `.env.production`, so nothing more is needed in GitHub settings.
5. Go to **Settings**, then **Pages**. Under **Source**, choose **GitHub Actions**.
6. Go to the **Actions** tab. Click **Put the game online**, then **Run workflow**. Wait for the green check mark.

From now on, every time you save new code to GitHub, the game updates online by itself.

## Use the address play.mindontrial.org

1. Sign in to **GoDaddy**. Open **My Products**, then **DNS** for mindontrial.org.
2. Click **Add New Record**:
   * Type: **CNAME**
   * Name: **play**
   * Value: **mindontrial.github.io**
   * TTL: leave as it is
3. Save.
4. In GitHub, go to **Settings**, then **Pages**. Under **Custom domain**, type `play.mindontrial.org` and click **Save**.
5. Wait up to one day. Then tick **Enforce HTTPS**.

## Print the backup script

If the app stops working during an event, the host can keep going on paper.

1. Open the game and click **Host a game**.
2. Click **Print the backup script**. It opens in a new tab.
3. Click **Print or save as PDF**. To make a PDF file, choose "Save as PDF" in the print window.

The script always matches the Case File. If you change the Case File, print the script again. A copy for Graham is in this folder: **Backup_Script_Graham.pdf**.

## Test with 200 pretend players

Run this from the game folder on your laptop (it uses the real database):
```
npm run loadtest
```
It pretends to be 200 players: they join, listen for live updates, vote, and check the room, all at once. At the end it says "All good" or shows what had problems. Run it a week before a big event. Afterwards, delete the pretend games with Option A in `supabase/clear_test_data.sql`.

## Youth Verdict Report

1. In the game, click **Host a game**, then **Youth Verdict Report**.
2. It reads every game saved in the database and shows the totals: games played, students, how many changed their verdict after the brain evidence, how many took more risks when friends watched, and every vote.
3. Choose a case or dates to look at part of the data. Practice and test games are left out unless you tick the box.
4. Click **Download numbers (CSV)** for a spreadsheet, or **Print or save as PDF** for the news story.

Only totals are shown, never names, and any number based on fewer than 5 students is hidden. The report also explains how the numbers were made, including that it is not a scientific study.

## Make certificates

1. In the game, click **Host a game**, then **Make certificates**.
2. Step 1: in Supabase, run `supabase/export_stamps.sql` in the SQL Editor, click **Export**, and choose **CSV**. Choose that file in the game.
3. Step 2: export your registration form as CSV. It needs a column with the Passport code, a column with the name to print, and a permission column. Students without permission are left out.
4. Step 3: type who signs the certificates.
5. Step 4: look at every draft, fix anything wrong in your form file, and tick the ones that are correct.
6. Click **Print or save as PDF** and save. Then send each certificate yourself.

Names never go into the game's database, and nothing is sent automatically. A person always checks first.

## Read the feedback

In Supabase, click **Table Editor**, then **feedback**. Each row is one answer.

## Edit the Case File in Google Sheets

The Graham Case File is a Google Sheet called **Mind on Trial Case File: Graham v. Florida**, in the Google Drive of the account that made it.

To let the game read the Sheet directly:
1. In the Sheet, click **File**, then **Share**, then **Publish to web**.
2. Choose the first tab and **Comma separated values (.csv)**. Click **Publish**.
3. Copy the link and give it to Claude (or paste it as `"sheet"` in `public/cases/cases.json`).

After that, changes in the Sheet show up in the game the next time a host makes a room. If the Sheet cannot be reached, the game uses the copy saved inside it (`public/cases/graham.csv`), so it always works. Before each event, ask Claude to copy the newest Sheet into the game too.

Careful: anyone who can edit the Sheet can change what players see. Only share edit access with the team.

## Change the case text

All the case text is in `public/cases/graham.csv`. See **CASE_FILE_GUIDE.md** for how it works.

The current Graham text is a **draft**. The host screen shows a red "Draft case text" label until the facts are checked against real sources. When the text is checked, change `draft` to `checked` in the first data row of the Case File.

## Rules we follow

* **No personal data.** Nicknames only. No real names, no emails. The game blocks nicknames with an @ sign. Passport codes are random and are never shown to other players.
* **Stay inside the free plan.** Players only get an update when the host changes the card. Votes are saved in the database, and only the host screen counts them.
* **No dashes** in any text people see. Run `npm run check:text` to check.

## For helpers who code

* React with Vite, plain CSS. Pages: `#/host`, `#/join`, `#/play/CODE`, `#/watch`.
* `src/store/local.js` is Test mode. `src/store/supabase.js` is live mode. Both work the same way.
* All database changes go through safe functions in `supabase/schema.sql`. They check the host key or the player's Passport code.
