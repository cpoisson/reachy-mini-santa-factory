---
type: Specification
title: The Story
description: "The Story mode of Santa's Toy Factory beat by beat: the mystery letter that crosses every workshop, each host's worry, the four badges Micro Duck earns, and how the ending pays them off."
tags: [story, micro-duck, badges, letter, beats]
spec_status: draft
generated: { by: claude/fable-5.2, at: 2026-12-11T12:00:00Z }
---

# The Story

The Story (the first card of the menu) is one evening: it is Christmas Eve, the sleigh leaves at
midnight, and Micro Duck is an apprentice with no elf hat. This page is the beat sheet. The
interfaces are in [the contract](contract.md) ("The story"), the voice in
[the personality](personnalite.md) ("Le fil de l'histoire").

Everything here is played in the Story only. A workshop played alone has no thread: no worry, no
letter, no badge, no tray, and Micro Duck already wears his hat.

## What it is about

Three threads, tied together at the end.

1. **The mystery letter.** At the mail, Micro Duck comes out of a bag with a letter in his beak,
   sealed with a duck foot. He holds it in his beak all evening and every workshop tries
   something with it: the machine reads it and makes no toy, the penguins wrap it by mistake, Comète
   weighs it. Nobody guesses whose it is, and the foreman never says it. Santa opens it at the end:
   it is Micro Duck's own, in a child's words: « Cher Père Noël, je voudrais des copains ». He is the
   only duck at the factory.
2. **Micro Duck grows.** In each workshop he blunders first (the gags), then does one thing right
   with the letter, and the host gives him a badge for it. The badges add up on a tray on screen.
3. **The foreman's report.** The foreman wants "zero incidents tonight". Micro Duck gives him four.
   His report at the end: four incidents, one elf, ten more ducks, and not enough pages.

Each host has a worry that the children solve by playing, and one way of talking that the foreman
quotes (the hosts do not speak).

| Workshop | Host | Worry | The children solve it by | Voice trait, quoted by the foreman |
|---|---|---|---|---|
| mail | Madame Stamp | A letter is missing from her count | finding the letters in the sacks; the missing one is the mystery letter | ends her sentences with her stamp: « tchac » (thunk, zack, zas, zás) |
| machine | Boulon | His machine coughed; he doubts it tonight | making toys that work | « normalement » in every sentence (in theory, eigentlich, en teoría, em princípio) |
| wrap | the three penguins | They wrap so fast that they no longer look: everything gets wrapped, even the teapot | finding the odd parcels with their good eyes | all three talk at once: yes, no, maybe |
| sleigh | Comète | She fears the sleigh will leave late | loading the sleigh | says and counts everything twice |

| Badge | Given by | What Micro Duck learned | Seen in |
|---|---|---|---|
| stamp | Madame Stamp | keep your eyes open | he is the one who found the lost letter |
| golden bolt | Boulon | wait for the right moment | he waits by the machine for Boulon's signal |
| ribbon | the penguins | one thing at a time | he checks three parcels one by one, without rushing |
| bell | Comète | do it gently | he catches the falling letter in his beak, softly |

**The ending.** At the take-off the slingshot's elastic sticks short of full. The four badges light
up one after the other, each sending a spark into the elastic, while the foreman says the four lessons; then the
quack gives the last spark. In front of Santa the letter is read: Micro Duck wishes for friends. A
quiet beat shows why: he quacks, and nobody answers. Santa counts the four badges: a duck who helped
everyone all evening deserves his elf hat and his wish. The hat comes down, then Santa's sack lands
in the snow and ten Micro Ducks come out of it and in over the rink, each with its own paint, scarf,
hat and manner (a shy one, a tiny one, twins, a dancer, one who goes the wrong way, a very fast one,
a skater, one who falls over exactly like him, a big sleepy one). He quacks, ten quacks answer, they
hug him clumsily and dance in a line while the foreman gives his report. Last images: the group
picture, everyone squeezed in front of the door, a flash, the picture in its frame; then Merry
Christmas and the fireworks.

The foreman is the robot on the desk: he is never drawn on the screen, in the finale or anywhere
else.

## Beat sheet

The beats added by this page are marked **new**; the others were there before. Lines are the first
French variant of each category. Durations are the longer of the line and what the screen plays.

| # | Scene | Beat | What is seen | Line (fr) | Time |
|---|---|---|---|---|---|
| 1 | outside | Christmas Eve | The clock shows seven; Micro Duck slides in on the ice, no hat | `story_eve` | |
| 2 | outside | **new** The foreman's goal | (the slide has just happened) | `story_goal` « Mon objectif ce soir : zéro incident. Enfin, à partir de maintenant. » | 5 s |
| 3 | mail | **new** Madame Stamp's worry | Thought bubble over her: a letter and a question mark. The tray appears: an empty envelope, four empty places | `story_mail_worry` « Madame Stamp a perdu une lettre. Elle dit : cherchez dans les sacs, tchac. » | 5 s |
| 4 | mail | The game (three letters), then the bag gag (incident one) | Micro Duck climbs out of a bag, the letter in his beak | `duck_bag`, `story_letter` | |
| 5 | mail | **new** First badge | The envelope of the tray lights. Her bubble comes back ticked; a stamp pops over her, hops to Micro Duck, lands on the tray | `story_mail_badge` « C'était la lettre perdue, tchac. Un timbre pour Micro Duck : il a ouvert l'œil. » | 6 s |
| 6 | machine | **new** Boulon's worry | Bubble: a cog that coughs, a question mark | `story_machine_worry` « Boulon doute de sa machine ce soir. Il répète : normalement, elle marche. » | 5 s |
| 7 | machine | The gear puzzle, Micro Duck brings one gear (incident two) | | `duck_gear` | |
| 8 | machine | **new** The machine reads the letter | The letter flies from his beak into the machine. Micro Duck walks up to the machine and waits; Boulon waves; the machine puffs and sparkles; no toy: a heart of smoke rises from the hatch; the letter pops back into his beak | `story_machine_letter` « La machine lit la lettre mystère. Rien : ce vœu n'est pas un jouet. » | 9 s |
| 9 | machine | **new** Second badge | Ticked bubble; the golden bolt goes to the tray | `story_machine_badge` « La machine marche, Boulon respire. Un boulon doré pour Micro Duck, qui a attendu. » | 6 s |
| 10 | wrap | **new** The penguins' worry | Bubble: a wrapped parcel with a teapot's spout and handle sticking out, steam, a question mark | `story_wrap_worry` « Les pingouins emballent trop vite. Tout y passe, même la théière. » | 5 s |
| 11 | wrap | The game, with one gag of the wheel (incident three): over the top, the paper mummy or the runaway wheel | | `duck_wheel_loop`, `duck_wheel_mummy` or `duck_wheel_away` | |
| 12 | wrap | **new** The letter is wrapped | The letter flies to the penguins, sparkles, and three parcels land on the three places, one of them flat. Micro Duck hops on them one by one and checks each; the third one pops in confetti: the letter, back in his beak | `story_wrap_letter` « Oups, la lettre mystère est emballée. Micro Duck vérifie les paquets, un par un. » | 10 s |
| 13 | wrap | **new** Third badge | Ticked bubble; the ribbon goes to the tray | `story_wrap_badge` « Les pingouins respirent. Un ruban pour Micro Duck, qui a pris son temps. » | 6 s |
| 14 | sleigh | **new** Comète's worry | Bubble: a clock at five to midnight, an exclamation mark | `story_sleigh_worry` « Comète a peur d'être en retard. Elle compte tout deux fois, deux fois. » | 5 s |
| 15 | sleigh | The game, with the parcel gag (incident four) | The crane takes Micro Duck for a present and lifts him; Comète finds no duck on her list | `duck_parcel` | |
| 16 | sleigh | **new** The letter is weighed | A golden balance with a feather. The letter lands on the other pan and goes up, lighter than the feather; then the pan slams down, the feather flies. The letter is tossed high; Micro Duck runs under it and catches it softly in his beak | `story_sleigh_letter` « Comète pèse la lettre. Légère comme une plume, lourde comme un grand vœu. » | 10 s |
| 17 | sleigh | **new** Fourth badge | Ticked bubble; the bell goes to the tray: four badges | `story_sleigh_badge` « À l'heure, à l'heure, dit Comète. Un grelot pour Micro Duck, tout en douceur. » | 6 s |
| 18 | flight | The elastic sticks | The children pull the sleigh back; the elastic stops short of full, whatever they do: a spark is missing, not their fault | `story_stuck` | |
| 19 | flight | **new** The four lessons | The stamp, then the bolt, light up on the tray; each sends a spark into the elastic. Then the ribbon and the bell | `story_recall_a` « Micro Duck ouvre l'œil et voit où ça coince. Il attend le bon moment. » then `story_recall_b` « Une chose à la fois, comme chez les pingouins. Et tout doux, comme Comète. » | 10 s |
| 20 | flight | The quack | The last spark; the elastic stretches all the way by itself; midnight strikes; the children let go (or it goes by itself) | `story_spark`, `takeoff` | |
| 21 | finale | Santa reads the letter | The letter leaves Micro Duck's beak and the tray, and opens big on screen; it stays while both lines are said | `story_reveal`, then `story_wish` « Il a écrit : Cher Père Noël, je voudrais des copains. » | |
| 21b | finale | **new** The only duck (the tender moment) | Close on Micro Duck: he quacks, looks left, looks right, nobody answers; his head goes down | `story_alone` « C'est vrai. Micro Duck est le seul canard de toute la fabrique. » | 6 s |
| 22 | finale | **new** The hat is earned | The four badges light one by one and send a spark to Micro Duck; Santa cheers | `story_earned` « Le Père Noël compte quatre insignes. Micro Duck a aidé tout le monde. » | 5 s |
| 23 | finale | The hat | The hat comes down on his head | `story_hat` « Un canard qui aide comme ça mérite son bonnet. Micro Duck est lutin ! » | |
| 23b | finale | **new** The wish too | Santa's red sack lands in the snow and wriggles, quacks inside; Micro Duck walks up to it | `story_sack` « Et son vœu, dit le Père Noël. Il ouvre son grand sac. » | 5 s |
| 23c | finale | **new** The friends arrive | Ten ducks of ten colours, one after the other: out of the sack, sliding on the rink, the wrong way, too fast, on skates, flat on the belly | `story_friends` « Des canards. Plein de canards, de toutes les couleurs. Je n'ai rien commandé. » | 11 s |
| 23d | finale | **new** The quack answered | He quacks; ten quacks answer, each at its own pitch, then all at once; a clumsy group hug, hearts | `story_quack` « Micro Duck fait coin. Dix copains répondent coin. Il n'en revient pas. » | 9 s |
| 24 | finale | The foreman's report | The ducks dance in a line, Micro Duck in the middle; one is always a beat late | `story_report` « Rapport : quatre incidents, un lutin, dix canards de plus. Je vais manquer de pages. » | 7 s |
| 24b | finale | **new** The group picture | Everyone squeezes in front of the door, the camera pulls back, a flash, the picture freezes in a frame | `photo` « Photo de famille. Serrez-vous bien. Même les canards, oui. », then `photo_smile` « Un, deux, trois, souriez. » and the flash right after | 7 s |
| 25 | finale | Merry Christmas | Fireworks; everyone dances, the ducks too | `merry_christmas` | 12 s |

The new beats add about ninety-five seconds to a Story of about fifteen minutes.

## Rules

- A child of four follows it from the picture alone: a bubble shows the worry and the same bubble
  comes back ticked; a badge is a big object that travels from the host to Micro Duck to the tray.
- No beat listens to the children and none can be failed. Nothing is anyone's fault.
- The foreman never guesses, hints or says who wrote the letter before Santa opens it.
- The beats run after the games, never during a pick: the tray is a narrow column under the clock,
  on the right edge, away from the pick buttons.
- A factory without `storyBeat` or `setStory` still plays the Story: the lines are said, the game
  goes on.
