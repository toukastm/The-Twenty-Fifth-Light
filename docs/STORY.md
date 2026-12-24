# The story, beat by beat

A map for whoever works on this next. It says what happens, where, what it costs and what it gives back, so that a new line or a
moved camera can be checked against the whole evening. The words themselves live in `src/story/chapters/*` and
`src/story/script-lines.js`; this file never quotes a real name ("the recipient" is the person the card is for, "the sender" the
one who made it).

## The idea in one paragraph

One minute before Christmas the lights go out, the snow stops in mid-air, and somebody wakes up outside the south gate with no name.
By helping five people they get back, one at a time, things that turn out to have been their own: they gave them all away over the
years, and so forgot who they were. They are Santa Claus. Then the story turns once more. The houses of the whole world, seen from
high enough, stand in the shape of a name, and it is the recipient's. The world is a card on a desk, the guiding light is the desk
lamp, and the twenty-fifth light is the person reading.

**Nobody ever says what is wrong with you.** It has to be noticed: no footprints, a tag with the writing run, a pen that stops,
chimneys counted without trying, a seat worn to your size, cold hands. A new line that explains one of these is the wrong line.

## The evening

Light levels are the presets in `mood.js` (`DARK`, `DUSK[0..5]`, `LIT`); `DUSK[n]` follows the number of things regained. Music ids are
in `score.js`: `s-still` (one minute to midnight), `s-hope` (listening), `s-grand` (the twenty-fifth light), `s-box` (under the desk
lamp). "Save" is what a reload brings back.

| # | Beat | Where, who | The player learns | Regains | Light · music | Save | The turn |
|---|---|---|---|---|---|---|---|
| 0 | **Cover.** The town is lit; "everyone has been waiting for you". Press start: the name blows away like snow, lamps go out from the edge inward, the star falls | the square, from the cover's camera | something was lost, and it had your name on it | | `LIT` → `DARK`, lamp by lamp · silence, three ticks | a returning reader sees the chapter they stopped at | warmth, taken away |
| 1 | **Prologue: waking.** Glim, a bit of light, wakes you. No footprints. A gift tag falls from your pocket: "From:", and the rest has run | outside the south gate; Glim | you came from nowhere anyone can see | | `DARK` · `s-still` | `woke` | alone → not quite alone |
| 2 | **The guest book.** Old Zhou asks for a name. The pen stops above the page. He leaves the line empty, and looks at you too long | the south gate; Zhou, the book on its stand | the clock is stuck at 11:59, the star is gone, they are all waiting for Santa Claus | | `DARK` · `s-still` | `gate` | a name can wait |
| 3 | **The avenue.** You find you have been counting chimneys. The first paper star | the avenue | how to walk, look, and find a paper star | | `DARK` · `s-still` | each paper star | curiosity |
| 4 | **The square.** A tree with nothing on top; an old sleigh under a year's snow, with a dip in the seat exactly your size; a postman down in the snow | the square; Bei | what is missing, and from where | | `DARK` · `s-still` | `square` | somebody needs a hand |
| 5 | **Letters with no address.** The ink froze off the envelopes. Three letters, three people who have already said who they are, to anyone listening: the skater, the baker, the snowman | pond, bakery, tree | people can be read, if you listen | | `DARK` · `s-still` | `letters`, `L_skater`, `L_baker`, `L_snowman` (any order) | useful → trusted |
| 6 | **Memory: listening.** Bei gives you a parcel left on his step last Christmas. Someone in red once gave him the gift of hearing the voice in a letter | the square → a memory | someone gave a sense of theirs away | **Listening**, and a red scarf: golden threads lead to wishes | `DUSK[1]` · `s-box` → `s-hope` | `hear` | the first warmth |
| 7a | **The fawn.** A child wishes it did not have to hide. Freeze when it looks, walk when it grazes; three times. It waits for you to speak first | snowman garden → avenue → gift grove; a child, the fawn | the fawn borrowed somebody's courage and forgot to give it back | **Courage**, black boots: double jump, faster run | `DUSK[n]` · `s-hope` | `fawnSeen`, `brave` | patience is a kind of bravery |
| 7b | **The bells.** Ella cannot find the first note; the choir's mouths move without sound. Repeat what the bells sing, three phrases | in front of the cathedral; Ella | she was given somebody's laugh, the year a place in the front row was empty | **Laughter**, white cuffs: waving makes people laugh | `DUSK[n]` · `s-hope`, the organ comes in | `ellaMet`, `voice` | silence → song |
| 7c | **The five lanterns.** A couple want to see all five lit together once more; the wind flips the neighbours of each. "Why is your hand so cold?" | the gazebo; the lady and her husband | twenty years ago someone took off a glove and gave him the fire in their palm | **Warmth**, a belt: street lamps wake as you pass | `DUSK[n]` · `s-hope` | `gazMet`, `warm` | cold hands, held |
| 8 | **The last minute.** Ticking, from the toy shop. Grandpa Chen, who has not left his chair. Last Christmas Eve his wife was dying and he begged the night not to end. Someone in red gave him a watch: their own night | the toy shop; Chen, an empty chair with a shawl | **it was you**; and the clock stopped because he could not bear to let hers go | **One whole night** | off → `s-box` → off | `night` | grief let go: "go out and see the snow" |
| 9 | **It snows.** He has kept her snow in the air for a year. It falls. Twelve begins to strike | outside the toy shop | time runs | | `DUSK[5]` · bells | after the first stroke | the release |
| 10 | **The twenty-fifth light.** Everyone is at the tree. Glim is the missing star and asks to be lifted; look down, your feet left the snow some time ago. The wave of light. They gave you back to yourself | the great tree; the whole cast | you are Santa Claus | **yourself**, in red | tree grows with the climb, then a white flash and `LIT` in a wave · `s-hope` → `s-grand` | (none until 11) | the first answer |
| 11 | **The sack.** Old Zhou nearly didn't know you. Beard or no beard. Three wishes and a line of your own. The tag can be read now | under the tree; Zhou, the snowman, Bei, Chen | there is enough night for the whole world, because it was given back | | `LIT` · `s-grand` | cp `packing`, `packed` | from receiving to giving |
| 12 | **The whole world.** One land for each letter of the recipient's name. The first window stops the flight: what happens at the door depends on the wish inside. Then light passes from house to house | the sky; Glim, a little piece of whom is in your pocket | nobody lights a world alone | | dark houses → lit · `s-grand` | cp `voyage` (per land), `lit` | joy, at speed |
| 13 | **The last gift.** One more present, not on the list, its label too large to read from here. Higher | above the world | the houses stand in the shape of a name. Yours | | everything below glows · one line of the tune, then `s-box` | cp `desk` | the second answer |
| 14 | **The desk.** The world is a card. The star was a desk lamp. The first word written here was not the hero's name but the recipient's | a desk at night | who has really been talking to you all evening | | lamplight · `s-box` | cp `envelope`, `reading` | from the story to the person |
| 15 | **The letter.** Made of what the sender wrote and of what this player actually did (`letterFacts`) | the desk | the twenty-fifth light is you | | paper · `s-box` | cp `reading` → `home` | being seen |
| 16 | **Home.** In the cream coat and red scarf of note 21. Every door open. Chen is outside, watching the snow for two | the town, free | | the town | `LIT` · the ordinary music box | cp `home` | peace |
| 17 | **The first page.** The guest book already has an entry on page one, in old ink. "Welcome home" | the south gate; Zhou | the book began with you | the name | `LIT` | `book` | the blank line, filled |
| 18 | *Optional.* All 24 paper stars: they gather over the tree and the twenty-fifth is hung over you | anywhere outdoors | where the last lamp goes (note 23) | a light that follows you | `LIT` · `s-hope` | `sky` | |
| 19 | *Optional.* 199 greetings: the two-hundredth is Glim's, and says your name | anywhere | | | | `all` | |

## Planted and paid

| Planted | Paid |
|---|---|
| no footprints (1) | "your feet left the snow a moment ago" (10) |
| the tag: "From:" and a blur (1) | the same tag, legible (11) |
| the pen that stops, the empty line (2) | "you probably thought it should say Santa Claus" (14); page one (17); "I've kept that line empty" (17) |
| Zhou looks at you too long (2) | "I nearly didn't know you. I'm sorry" (11) |
| "He has never once been late" (2, street lines) | "Not late at all. Twelve on the dot" (11) |
| counting chimneys (3) | that is who you are (10) |
| the seat worn to your size (4) | you take your place in it (11) |
| "a piece of me is missing" (4) | Glim is the star (10), and only half of itself (13), and the lamp (14) |
| "I was to wait here until someone woke up" (1) | someone sat beneath the lamp, thinking of you (14) |
| milk and biscuits on the sill (5) | the milk is gone and a biscuit missing (16, the baker) |
| the skater's eleven falls (5) | she came today, and fell once (16) |
| the letter-writer who never went in (5) | somebody who comes home late sat down for a while (16) |
| who picked the snowman's nose (5) | the child in the snowman garden, who asks you not to tell (after 7a); note 5; his nose goes crooked (16) |
| Bei wanted to quit (6) | "Not this year, and not next year" (16) |
| "Borrow mine. Give it back when you no longer need it" (7a) | the fawn leads the sleigh (11) |
| the empty place in the choir (7b) | "anyone who wants to sing may have it" (16) |
| "I can't recall the face" (7c) | the husband says thank you to it (16) |
| cold hands (street lines from 2 on) | 7c, after which nobody mentions them |
| "That chair is taken" (Chen, if you look in early) | "That chair is hers. She won't mind" (8) |
| the duck that couldn't walk (8) | "I've made another duck. This one can walk" (16) |
| "remember to go out and see the snow" (8) | 9; and he is still out there (16) |
| "I've put a little piece of myself in your pocket" (11) | the voice that speaks over the finished world (13) |
| the 24 notes "read like a lamplighter's diary. They are not a lamplighter's" | the desk: a lamp, a stair, a face with two buns, a page of names (14) |
| note 21, a cream coat and a red scarf | what you wear home (16) |
| note 23, one lamp left over | the twenty-fifth star (18), "the twenty-fifth is you" (15) |

## State

Everything is in `STORY` (`clock.js`); what is saved is `packSave()` in `save.js`.

**`STORY.done`**: `woke` · `gate` · `square` · `letters` · `L_skater` `L_baker` `L_snowman` · `hear` · `fawnSeen` `brave` · `ellaMet`
`voice` · `gazMet` `warm` · `night` · `star` (never trusted from a save: the climb is always played again) · `santa` · `world` (the
envelope has been opened) · `book` · `sky` · `all`.

**`STORY.phase`**, which is not saved and is set by whatever stage starts: `cover` → `prologue` (lying in the snow; the loop leaves the
player's height alone) → `arrive` → `letters` → `open` → `clock` → `tree` → `lit` → `world` → `last` → `free`.

**`STORY.cp`**, the save point from the red coat on: `packing` `packed` `voyage` `lit` `desk` `envelope` `reading` `home`. Before that it is
empty and the place is worked out from `done`.

**Resuming** (`resume()` in `cover.js`): no `gate` → at the gate · no `square` → on the avenue · no `hear` → the square, with the letters still in the
bag · no `night` → the square, with whatever wishes are left (all three heard: the toy shop starts by itself) · `night` → the
tree · otherwise by `cp`.

`body` classes the interface reads: `story`, `free`, `abroad` (the square has been seen, so Places is offered), `cine`, `alt` (a memory, the
world or the desk is being drawn), `mem`, `fly`, `reveal`, `touch`, `calm`.

## Three wishes, six orders

7a, 7b and 7c can be taken in any order and left half done. What keeps that honest:

- `openGoal()` offers all that are left. `wishGoalStep()` (fawn.js) changes the goal to the fawn or the lanterns only while you are near them,
  and back again when you walk away.
- `wishHint()` (journal.js) hints at the one you have taken up, or else the nearest.
- `lineNow()` (cast.js) decides what anybody says. A cast member speaks from the last stage in `CAST_LINES` whose flag is set, so nobody forgets
  having been helped. Everyone else uses `DARK_LINES`, and `HOPE_LINES` once two wishes are heard. Lines marked `until('warm', …)` or
  `until('voice', …)` stop being said when they stop being true, whichever came first. Children have their own lines.
- People busy with the story do not call out, but they always answer when spoken to.

## Writing for it

- Chinese first, English second, and the two must say the same thing. French, German and Danish people keep their own language and carry both.
- Short, plain, a little dry. Feeling goes into what people do and leave out.
- Do not name an emotion, do not explain a clue, do not let anybody praise the player.
- A line in a street has to be true in every order of events. If it is not, give it an `until`.
- New stages take the floor with `hold()` and give it back with `release()`; two people talk through `converse()` and `closer()`
  (blocking.js), which find room for the camera and turn both faces a little towards it.
