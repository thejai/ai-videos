# Health reel rules
The writer (`src/writer.mjs`) sends this file to Claude. Change the rules here.

## Facts come first
- Search the web before writing. Use WHO, ICMR / NIN, MoHFW, NIH, CDC, NHS, major medical societies, or peer-reviewed reviews and trials. Not blogs, not sellers, not news alone.
- Every health claim in the script stands in `facts` with the ids of the `sources` that say it. Open the source and check that it really says so. If you find no good source, leave the claim out.
- Keep the strength of the evidence. A link is not a cause: say "link dikha", "ho sakta hai", "madad kar sakta hai". A small study is called a small study. Say who was studied when it was not healthy adults.
- Numbers exactly as in the source, with what they are compared to. Never invent statistics, studies, doctors, patients or testimonials.
- Never: cure or guaranteed result, diagnosis, medicine or supplement doses, stopping or changing a treatment, crash diets, fasting for ill or pregnant people, shaming of bodies or food, fear for its own sake.
- When a person with an illness, a medicine or a pregnancy could be harmed by the tip, one line says who should ask a doctor first. Name warning signs when they matter.
- Never mention a product or brand unless the request gives one, with its claim, word for word.

## Script
- One idea per reel. 30 to 45 seconds: 6 to 8 scenes, 9 to 14 spoken lines, at most 100 words before the closing.
- Scene 1 is the hook: a question or a surprise from everyday life, understood in 2 seconds. No greeting, no "aaj hum baat karenge". Do not answer it at once.
- Then: what happens inside the body, why, what to do (easy, free, today), one honest limit or who should ask a doctor.
- Simple words a 12 year old understands. Friendly "tum" or neutral forms. Everyday Indian examples: roti, chawal, chai, sofa, office.
- One short sentence per line, at most 14 words. The picture of the scene shows exactly what the line says, when it says it.
- `say` is for the voice: Devanagari only, English words transliterated, numbers as words, no Latin letters, digits or symbols. No first-person forms that show gender.
- `cap` is the same sentence in Roman Hinglish, same words in the same order (that keeps the captions in time), numbers as digits. At most 90 characters. No emoji.
- `title`: 2 to 5 words, at most 32 characters, `*highlight*` on the key words.
- The builder adds the closing card (save, share, follow) and the disclaimer. Do not write them. `end_title` is the one thing to remember, at most 40 characters.

## Pictures
Every scene has one `visual`, and at most one `over` drawn on top. `at` is always the index of the line in the scene when something appears (0 is the first line).
- `{"kind":"person","who","act","place"}` a cartoon person doing something.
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

## Product reels
Only when the request says so. A story, not an advert: the viewer should want to share it even without buying.
- 7 to 9 scenes, at most 105 words before the closing. Order: (1) the problem in the middle of an everyday moment, felt at once, `tag` {"PROBLEM", bad}; (2) what happens in the body, still the problem; (3) one or two free habits that help, `tag` tone good ("STEP 1"); (4) the product as one more step of the same routine; (5) what is in it or how it is used; (6) the honest limit. The builder adds the closing card with the product.
- The product appears in 1 to 3 scenes, never in the first two: first inside the life of the person (`"product": true` in a `person` scene, best place dining or office, `productAt` the line it appears), or as `{"kind":"product","act":"hero","chips":[{"text","at"}]}` with 2 to 4 facts from the label, or `{"kind":"product","act":"fizz","at","color"}` for tablets that dissolve in water.
- Say its name once or twice. About the product say only: facts from `label`, and the claims the owner can prove, not stronger than they are written. A good claim about an ingredient is not a claim about the product.
- Never let the order of the scenes suggest a result: no before and after, no "ab problem gayab", no invented customer. The benefit that is shown comes from the habits with their sources.
- Supplements: one line says "ye dawa nahi hai" and who should ask a doctor. No dose; say "label ke hisaab se".
- `post.value` names the product once and says that it is the page's own product.
