# Health Reels

Health topic do, 1080x1920 reel lo: script, animation, ElevenLabs voice aur word-by-word captions. Hinglish mein.

## Shuru kaise karein
Chahiye: [Node.js 22.21+](https://nodejs.org), Google Chrome aur [ffmpeg](https://ffmpeg.org).

```bash
npm install
cp .env.example .env     # phir .env mein apni keys daalo
npm start                # http://localhost:4600 kholo
```

- **Claude key** (`ANTHROPIC_API_KEY`): nayi script, fact check aur ideas ke liye. Apne computer par key ki jagah `ant auth login` bhi chalega ([ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)).
- **ElevenLabs key** (`ELEVENLABS_API_KEY`): voice ke liye. Ek reel mein lagbhag 700 se 900 letters lagte hain. Wahi script dobara, ya doosre look mein, banane par voice ka paisa dobara nahi lagta.
- Keys kabhi chat ya GitHub mein mat daalo.

## Ek reel kaise banti hai
1. Claude web par WHO, ICMR, NIH, journals jaise sources dhoondta aur padhta hai, phir script aur scenes likhta hai.
2. Program check karta hai: har fact ka source, ilaaj ke jhoothe vaade, dawa ki dose, doctor wali line, lambai.
3. Reel charon looks mein draw hoti hai. Text kate, ek doosre par chadhe, ya picture khaali ho to Claude ko wapas jaata hai.
4. Doosra Claude, jisne pehle wale ka kaam nahi dekha, har fact dobara web par check karta hai. Jo shak bachta hai woh reel ke upar dikhta hai.
5. Tum script dekho, badlo, look aur voice chuno, video banao.

**Post karne se pehle facts khud bhi padho.** Dono checks AI ke hain, doctor ke nahi.

## Product reel
**Product reel** tab mein product ka link paste karo. Model page aur photos padhta hai, photo ka background hatata hai, phir poochta hai: kaunsi photo, kis problem se shuru karein, kis daave ka proof hai, aur jo page par nahi mila.

Reel ka order: problem (laal tag aur glow) → body mein kya hota hai → muft aadatein jo madad karti hain → product usi routine ka hissa → isme kya hai → "ye dawa nahi hai" → link bio mein.

- Bimari theek karne ke daave kabhi nahi aate. Baaki daave tabhi, jab tum tick karo ki proof hai.
- Amazon, Flipkart jaisi sites program ko rok sakti hain. Tab details paste karo aur photo daalo.
- Sabse achhi photo: poora pack, saamne se, safed ya transparent background.
- Closing card aur disclaimer: `config.json` mein `productEnd` aur `productDisclaimer`.

## Looks
`story` 3D cartoon · `xray` body x-ray · `info` infographic · `cinema` cinematic. Ek hi script charon mein chalti hai.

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
| Page ka naam, closing card, disclaimer, voices, ideas | `config.json` |
| Script likhne ke rules | `RULES.md` |
| Characters, khaana, organs, jagah | `engine/things.js` |
| Animation ke scenes | `engine/world.js` |
| Captions, cards, graph | `engine/overlay.js` |
| Looks ke rang aur light | `engine/look.js` |
| Safety checks | `src/check.mjs` |

## Bina key ke test
Voice `silent` sirf music deti hai. Muft test voice (Kokoro, Hindi, robot jaisi): ek folder mein [kokoro-multi-lang-v1_0](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) kholo, usi mein `python3 -m venv venv && venv/bin/pip install "sherpa-onnx<2" numpy` chalao, aur `LOCAL_VOICE_DIR` mein us folder ka path do.

## Tez banana
Graphics card wale computer par `.env` mein `GPU=1` likho.

## Server par
Page sirf isi computer par khulta hai. Bahar kholne ke liye `HOST` aur `APP_PASSWORD` dono chahiye, aur aage HTTPS.
`Dockerfile` taiyaar hai (Railway jaisi jagah ke liye): variables `APP_PASSWORD`, `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY` set karo aur `/data` par ek disk (volume) lagao, warna restart par reels chali jaayengi. Kam se kam 4 GB memory do.
