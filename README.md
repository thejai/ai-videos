# Health Reels

Health topic do, 1080x1920 reel lo: script, animation, ElevenLabs voice aur word-by-word captions. Hinglish mein.

## Shuru kaise karein
Chahiye: [Node.js 22.21+](https://nodejs.org), Google Chrome aur [ffmpeg](https://ffmpeg.org).

```bash
npm install
npm start                # http://localhost:4600 kholo, phir Settings mein keys daalo
```

- **Claude key** (`ANTHROPIC_API_KEY`): nayi script, fact check aur ideas ke liye. Apne computer par key ki jagah `ant auth login` bhi chalega ([ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)). Sonnet script likhta aur jaanchta hai, sasta Haiku pages padhta hai. Badalna ho to `CLAUDE_MODEL` aur `CLAUDE_READ_MODEL`.
- **ElevenLabs key** (`ELEVENLABS_API_KEY`): voice ke liye. Ek reel mein lagbhag 700 se 900 letters lagte hain. Wahi script dobara, ya doosre look mein, banane par voice ka paisa dobara nahi lagta.
- Keys kabhi chat ya GitHub mein mat daalo.

## Website mein kya hai
- **Today**: aaj ki reels aur har series ka haal
- **Generator / Product reel**: nayi reel banao
- **Daily posting**: bani hui reels ko din aur time do, download karo, "Mark posted" karo ya delete karo. Instagram Settings mein juda ho to "Post now", aur tick karne par apne aap post. Sirf wahi reel post hoti hai jo plan mein ho.
- **Series**: ek vishay, roz ek reel. "Make next day" naya topic khud chunta hai aur reel par "Day N" lagta hai. Yeh button dabane par hi chalta hai, apne aap nahi.
- **Topics**: ideas ki list, jo ban chuke unpar "Used"
- **Products**: ek baar padha hua product, dobara link ke bina
- **Library**: saari reels, Draft / Ready / Posted, script badlo, video banao, download ya delete karo
- **Calendar / Activity**: kis din kya bana aur post hua, kya fail hua
- **Settings**: Claude aur ElevenLabs keys, page ka naam, disclaimer, voices, ek reel ka maximum kharcha

## Ek reel kaise banti hai
1. Claude web par WHO, ICMR, NIH, journals jaise sources dhoondta aur padhta hai aur har fact ke saath source ka asli sentence copy karta hai. Program check karta hai ki woh sentence page par sach mein hai. Phir script aur scenes sirf inhi facts se likhe jaate hain.
2. Program check karta hai: har fact ka source, ilaaj ke jhoothe vaade, dawa ki dose, doctor wali line, lambai.
3. Reel sab looks mein draw hoti hai. Text kate, ek doosre par chadhe, ya picture khaali ho to Claude ko wapas jaata hai.
4. Alag Claude call, jisne likhne ka kaam nahi dekha, har line ko source ke sentence se milata hai. Jo shak bachta hai woh reel ke upar dikhta hai.
5. Tum script dekho, badlo, look aur voice chuno, video banao.

**Post karne se pehle facts khud bhi padho.** Dono checks AI ke hain, doctor ke nahi.

## Product reel
**Product reel** tab mein product ka link paste karo. Model page aur photos padhta hai, photo ka background hatata hai, phir poochta hai: kaunsi photo, kis problem se shuru karein, kis daave ka proof hai, aur jo page par nahi mila.

**Make the whole reel** kuch nahi poochta: product padho, kahani, characters, look aur awaazein khud chuno, video banao. "Let me choose first" se photo, problem aur daave khud chun sakte ho.

Reel ek kahani hai: ghar mein kisi ki problem (jaise papa ki thakaan) → body mein kya ho sakta hai → routine (khaana, walk) → product **ek baar, 1-2 second** → kahani aage chalti hai → "ye dawa nahi hai". Namoona: `reels/papa-ki-thakaan.json`, niyam: `RULES.md`.

- Bimari theek karne ke daave kabhi nahi aate. Baaki daave tabhi, jab tum tick karo ki proof hai.
- Amazon, Flipkart jaisi sites program ko rok sakti hain. Tab details paste karo aur photo daalo.
- Sabse achhi photo: poora pack, saamne se, safed ya transparent background.
- Closing card: `config.json` mein `productEnd`.

## Looks
`story` 3D cartoon · `toon` comic cartoon · `clay` clay · `xray` body x-ray · `info` infographic · `cinema` cinematic. Ek hi script sab mein chalti hai.

**Shuffle version** usi script ka naya roop banata hai: kapde, rang, camera aur scene badalne ka tareeka. **Extra smooth** 60 fps video banata hai, usme lagbhag dugna time lagta hai.

Cartoon characters (liver, kidney, dil, sugar, juice...) `engine/buddy.js` mein hain, sir ke paas ke nishaan `engine/emote.js` mein.

## Command line
```bash
npm run reel -- list
npm run reel -- write "Raat ko phone aur neend"
npm run reel -- preview fruit-ya-juice
npm run reel -- make fruit-ya-juice info Monika
npm test
```
Sab kuch `out/<reel>/` mein aata hai: video, `script.txt` (sources ke saath) aur `post.txt` (Instagram caption).

## Kya kahan badlein
| Kya | Kahan |
|---|---|
| Page ka naam, disclaimer, voices | website ki Settings |
| Closing card ke buttons, ideas | `config.json` |
| Script likhne ke rules | `RULES.md` |
| Characters, khaana, organs, jagah | `engine/things.js` |
| Animation ke scenes | `engine/world.js` |
| Captions, cards, graph | `engine/overlay.js` |
| Looks ke rang aur light | `engine/look.js` |
| Safety checks | `src/check.mjs` |

## Kharcha: ek reel par limit

Har reel par ₹30 ki limit hai (Settings mein badlo; dollar rate aur voice ka daam `config.json` mein). Program har paid step se pehle hisaab karta hai aur limit paar karne wala step nahi chalata. Script ke waqt voice ke paise alag rakhe jaate hain; kam bache to ElevenLabs ka aadhe daam wala model lagta hai. Hisaab list price se hai, tax ke bina, isliye bill thoda alag ho sakta hai.

## Bina key ke test
Voice `silent` sirf music deti hai. Muft test voice (Kokoro, Hindi, robot jaisi): ek folder mein [kokoro-multi-lang-v1_0](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) kholo, usi mein `python3 -m venv venv && venv/bin/pip install "sherpa-onnx<2" numpy` chalao, aur `LOCAL_VOICE_DIR` mein us folder ka path do.

## Tez banana
Graphics card wale computer par `.env` mein `GPU=1` likho.

## Server par
`Dockerfile` se chalta hai (Railway jaisi jagah). Chahiye:
- `APP_PASSWORD`: website ka login. Iske bina server shuru nahi hota.
- `/data` par ek disk (volume). Reels, products, settings aur keys yahin rehte hain. Iske bina restart par sab chala jaata hai.
- Kam se kam 4 GB memory. Kam ho to `RENDER_TABS=1`.
- Health check: `/health`

Keys do tarah se: server ke variables `ANTHROPIC_API_KEY` aur `ELEVENLABS_API_KEY`, ya website ki Settings se. Dono ho to server wali chalegi.
