# Health reel rules
The writer (`src/writer.mjs`) sends this file to Claude. Change the rules here.

## Facts come first
- Use WHO, ICMR / NIN, MoHFW, NIH, CDC, NHS, major medical societies, or peer-reviewed reviews and trials. Not blogs, not sellers, not news alone.
- Every health claim in the script stands in `facts` with the ids of the `sources` that say it. Open the source and check that it really says so. If you find no good source, leave the claim out.
- Keep the strength of the evidence. A link is not a cause: say "link dikha", "ho sakta hai", "madad kar sakta hai". A small study is called a small study. Say who was studied when it was not healthy adults.
- Numbers exactly as in the source, with what they are compared to. Never invent statistics, studies, doctors, patients or testimonials.
- Never: cure or guaranteed result, diagnosis, medicine or supplement doses, stopping or changing a treatment, crash diets, fasting for ill or pregnant people, shaming of bodies or food, fear for its own sake.
- When a person with an illness, a medicine or a pregnancy could be harmed by the tip, one line says who should ask a doctor first. Name warning signs when they matter.
- Never mention a product or brand unless the request gives one, with its claim, word for word.

## Script
- One idea per reel. 25 to 40 seconds: 6 to 9 scenes, 8 to 13 spoken lines, at most 90 words before the closing.
- Scene 1 is the hook: a question or a surprise from everyday life, understood in 2 seconds. No greeting, no "aaj hum baat karenge". Do not answer it at once.
- Then: what happens inside the body, why, what to do (easy, free, today), one honest limit or who should ask a doctor.
- Simple words a 12 year old understands. Friendly "tum" or neutral forms. Everyday Indian examples: roti, chawal, chai, sofa, office.
- One short sentence per line, at most 12 words. The picture of the scene shows exactly what the line says, when it says it.
- `say` is for the voice: Devanagari only, English words transliterated, numbers as words, no Latin letters, digits or symbols. No first-person forms that show gender.
- `cap` is the same sentence in Roman Hinglish, same words in the same order (that keeps the captions in time), numbers as digits. At most 90 characters. No emoji.
- `title`: 2 to 5 words, at most 32 characters, `*highlight*` on the key words.
- The builder adds the closing card (save, share, follow) and the disclaimer. Do not write them. `end_title` is the one thing to remember, at most 40 characters.

## Reach: made to be watched to the end and sent on
- The first line is at most 10 words and starts in the middle of the situation. Its picture already moves and its title has the main search word. No intro.
- Open a question in scene 1 and close it only near the end, so that people stay. Something new to see at least every 4 seconds.
- Every reel has one person in mind to whom viewers will send it (papa, a friend at the office, whoever drinks juice every day) and one line worth saving: a number, a step, a small routine.
- Say the main search word aloud and show it in a title: Instagram reads both.
- Interest comes from a true surprise. Never from fear, a false promise or a hook that the reel does not answer.

## Pictures
The best scenes are `people` and `buddy` (see also "Characters" below). Every scene has one `visual`, and at most one `over` drawn on top. `at` is always the index of the line in the scene when something appears (0 is the first line).
- `{"kind":"person","who","act","place"}` a cartoon person doing something.
  `"then":{"act","at"}` changes the act smoothly when that line starts (keep sitting people sitting, standing people standing). `"emote"` is the sign beside the head; every act has its own, so set it only for another one or "none".
- `{"kind":"buddy","cast":[{"who","act","name","at","then":{"act","at"},"emote"}],"place","flow"}` one or two cartoon characters with a face: an organ or a food that acts out the line. This is what viewers remember, so use it in 2 or 3 scenes. Let the act change with `then` when the story turns (angry, then happy). `name` at most 12 characters. `place`: "inside" (inside the body, the default) or a place of people. `flow`: waste, sugar or water streams to the last character, good with act "work". Characters show a feeling or a job; what they do must be true.
- `{"kind":"body","focus","organs":[...],"organsAt":{"organ":line},"labels":[{"organ","text","at"}],"flow":{"to","at"},"muscles":true}` see-through body. `focus`: full, torso, head, belly, heart, legs. `flow`: food energy moving from the mouth to `to` (muscles, liver, brain, kidneys). At most 3 labels of at most 10 characters; label only organs listed in `organs`.
- `{"kind":"vessel","from","to","at"}` inside a blood vessel; `from` and `to` (0 to 1) are how much sugar there is.
- `{"kind":"muscle","at"}` doors of a muscle cell open and sugar goes in.
- `{"kind":"food","items":[{"name","label","sub","tone","at","n"}]}` 1 to 4 things on stands. `tone`: good or bad. `n` only for sugar cubes. `label` at most 14 characters with 2 or more things, 26 with one.
- `{"kind":"product"...}` only in product reels, see there.
- `{"kind":"studio","items":["name"]}` quiet background of floating things.
On top (`over`):
- `list` `{"items":[{"text","tone","mark","at"}]}` 2 or 3 points, at most 38 characters each.
- `curve` `{"series":[{"label","peak","dip","tone","at"}]}` sketch of blood sugar after eating, `peak` 0.3 to 1. It is marked as a drawing.
- `stat` `{"value","label","tone","at"}` one real number. The scene needs `source`.
- `timer` `{"value","unit","at"}`, `meter` `{"label","from","to","at"}` a low to high gauge, `stamp` `{"text","tone","at"}` like MYTH or SACH, with food in the picture.
list, curve and stat cover the lower half: with them, label nothing in the picture.
Vary the pictures: not the same kind twice in a row, and at least one look inside the body when the topic allows it.
`source` of a scene: short text on screen, like "WHO 2015", at most 44 characters. Required when the scene says or shows a number from a study or guideline.
`sfx` of a line, optional: whoosh, pop, ding, boom, tick, heartbeat. `pause`: extra seconds of silence after a line, at most 0.8.

`tag` of a scene, optional: `{"text","tone"}`, a small sign above the title, at most 22 characters, with a glow round the screen in its colour. tone bad: this is the problem. tone good: this helps.

## Characters, look and voice: you choose
- Tell it as a small story with 2 or more characters who fit the content: a family (papa, mummy, beti, beta, dada, dadi), office people, or the organ or food itself (`buddy`). The same person keeps the same role through the reel. At least half of the scenes have characters.
- `{"kind":"people","place","cast":[{"who","act","says":[line],"at","then":{"act","at"},"name"}]}` 2 or 3 people in one place. `says` lists the lines this person speaks: then the mouth moves. In dining and office only one can sit. Sitting acts: eat, phone, slouch, work, chat, weak. Standing: worried, comfort, talk, point, think, tired, happy.
- A line spoken by the other person gets `"by":"second"`: it is recorded with a second voice. 1 to 3 such short lines make the story alive. The first voice is the narrator and one of the characters.
- `reel.auto`: `{"look","voice","second"}`. Choose the look that fits: story or clay for families, toon for funny myths and talking organs, xray for the inside of the body, info for numbers, cinema for serious topics. Choose voices by their description; `second` must fit the person who speaks (a man for papa).

## Product reels
Only when the request says so. It is the story of a person, not an advert.
- How it goes, 7 to 9 scenes, at most 90 words: (1) someone in the family has a problem and says it: "Papa bahut kamzor feel kar rahe hain", `tag` {"PROBLEM", bad}; (2) what may be behind it, seen inside the body, with a source: say "ho sakta hai", many things cause tiredness; (3) they change the routine: good food, a walk, sleep, each a step with `tag` tone good; (4) the product, ONCE, for 1 to 2 seconds: one scene, one line of at most 6 words like "Saath mein, Sugar Support."; (5) the story goes on without it for at least 2 scenes: the next habit, the honest limit, the family doing the routine.
- The product scene is `{"kind":"product","act":"hero"}` or `"fizz"` for tablets that dissolve in water. Show and name the product nowhere else, also not in the title of another scene. The closing card does not show it.
- Fit the problem to the product and never the other way round: a product for high sugar has no place in a story about low sugar. If the wished story would make the product look right for someone it could harm, tell the nearest true story.
- About the product say only facts from `label` and claims the owner can prove. Never let the story suggest that the product solved the problem: no "ab kamzori gayab", no before and after, no invented customer or doctor's advice for the product. At the end the family does the routine; it is not healed.
- Supplements: one line after the product scene says "ye dawa nahi hai" and who should ask a doctor. No dose.
- Leave the product out of `post`: the program adds one line that it is the page's own product and no medicine.
