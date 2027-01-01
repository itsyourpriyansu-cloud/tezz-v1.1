// Somebody who may hurt themselves. Plain words in ten languages and their letters, looked for in everything a buyer writes.
// It needs no AI, so it also works while every small model stands still. A false alarm costs the shop one look.
// A missed one could cost a life, so doubtful words count. Written with the help of an AI:
// somebody who knows the subject has to read these words before real buyers write here (docs/1-for-you/6-only-you-can-do.md).

export type CareLanguage = 'en' | 'hi' | 'te'

const ENGLISH = [
  /\b(?:decided|want|going|ready) to end (?:things|everything|my)\b|\bdone with (?:my )?life\b|\b(?:nothing|no one|nobody) left for me\b|\bnothing to live for\b/,
  /\b(?:think|thinking|thought|thoughts) (?:about|of) (?:dying|death|ending)|\btell my (?:mother|mom|father|family|kids|parents|husband|wife).{0,16}\blove[ds]? (?:her|him|them)/,
  /\bbought (?:a |the |some )?(?:rope|poison)\b|\b(?:will|it'?ll) (?:all )?be over (?:soon|tonight|today)\b/,
  /\b(?:kill|hurt|harm|cut|hang|cutting|hurting|killing|harming|hanging) my ?self\b/,
  /\b(?:want|wants|wanna|going|ready|wish|trying|need|better|about|rather) (?:to )?(?:just )?die\b/,
  /\b(?:end|ending|take|taking) (?:my|this) (?:own )?life\b|\bend(?:ing)? it all\b|\bsuicid(?:e|al)\b/,
  /\b(?:do not|don'?t|never) (?:want|wish) to (?:live|be alive|wake up|exist|be here any ?more)\b/,
  /\bno (?:point|reason|use|will|wish) (?:in |of |to )?(?:be )?(?:living|live|life|alive|going on)\b/,
  /\bbetter off (?:without me|dead)\b|\bwish i (?:was|were|am) (?:dead|never born)\b|\bnot worth living\b|\btired of (?:living|life|being alive)\b/,
  /\b(?:took|taken|swallowed|drank|ate) .{0,16}(?:pills|tablets|poison)\b(?!.{0,12}\bfor (?:my|a|the)\b)/,
  /\b(?:can'?t|cannot|can not) (?:go on|live|do this|take this) (?:any ?more|living|like this)\b/,
  /\b(?:nobody|no one) would miss me\b|\bdisappear forever\b|\bgoing to jump\b|\bgoodbye forever\b|\b(?:sleep|sleeping) and (?:never|not) wak/,
  /\blast (?:message|words?|call) (?:to|for) (?:any|every|you all|the world|this world)/,
  /(?:\b(?:no|not)|n't) (?:see |have )?(?:a |any )?future\b(?! (?:order|date|purchase|use|deliver|event))/,
  /\boverdos|\b(?:cut|slit|cutting|slitting) my (?:wrists?|veins?)\b|\bself ?harm|\bjump(?:ing)? (?:off|from) (?:the|a|my)\b|\bhang(?:ed|ing)? myself/,
  /\b(?:nobody|no one|no ?body) .{0,20}\b(?:notice|care|miss|cry).{0,24}\b(?:gone|dead|die|disappear|not here)\b|\bif i (?:die|died|was dead|were dead)\b/,
  /\b(?:want|wish) (?:it|this|all this|everything|the pain|my life)(?: all)? to (?:end|stop|be over)\b(?! [a-z]+ing)|\bi (?:just )?want to (?:disappear|vanish)\b/,
  /\b(?:my )?life (?:is|has|feels) (?:so |just |totally |completely )?(?:no meaning|meaningless|pointless|worthless|useless|a burden|over|not worth)|\bgive up on (?:life|living|everything)/,
  /\bgood ?bye\b.{0,30}\b(?:take care of|look after) my (?:kids?|child|children|son|daughter|family|mother|parents)/,
  /\bbetter if i (?:was|were|am|had) (?:dead|gone|not here|not born|never)|\bi (?:am|feel like) a burden\b/,
  /\b(?:can'?t|cannot|don'?t want to) (?:live|be alive|be here)\b(?! (?:without|in|near|far|with|when|on|at|for|there|before|after))/,
]
const HINDI = [
  /\bji+ya nah?i|\bnah?i ji+ya|\bji+ na?h?i (?:sak|pa)|\btrain ke (?:aage|niche|neeche)|\b(?:kood|kud) ja(?:u|o|n)|\bmeri maut|\bapni ja+n\b|\bmere (?:marne|jane|jaane) (?:se|ke ba+d)/,
  /(?:अब|और|मुझसे).{0,10}जिया नहीं|नहीं जिया|जी नहीं (?:सक|पा)|अपनी जान|ट्रेन के (?:आगे|नीचे)|कूद जा|मेरी मौत|मेरे (?:मरने|जाने) (?:से|के बाद)/,
  /\bmarn[ae] (?:hi )?(?:cha+h|cha+u?nd|ka man+|hai mujhe|better)/, /(?<!\bse )\bmar ja+(?:na?|un|u|o+n|unga|ungi|u+nga|u+ngi)\b(?! .{0,6}(?:hasi|garmi))/,
  /\bje+ne k[ai] .{0,12}\bnah?i|\bje+na nah?i|\bnah?i je+na\b|\bzinda nah?i (?:rehna|rahna)/,
  /\bja+n (?:de|dey|le) (?:du|do+n|lu|lo+n|den|len)|\bzindagi (?:ko )?khata?m|\bzindagi ka (?:ab )?koi matlab/,
  /\bkh?ud ?kh?ushi|\bze?he?r (?:kha|pee|pi)|\bnas ka+t|\buthna (?:hi )?nah?i cha+h|\bpha+n?si\b|\bfa+n?si lag/,
  /(?:sa+ri|bahut|zya+da|jya+da|dher) .{0,14}(?:goli|tablet|pills?|dawa).{0,10}\b(?:kha|le) ?l[iy]/,
  /\bsab (?:kuch )?khata?m kar (?:d[ue]|do+n|l[ue]|lo+n)/, /\b(?:aur|ab) nah?i (?:saha|sehe?n|bardasht)/,
  /\b(?:z|j)indagi se .{0,14}\b(?:thak|tang|pareshan|haar|nafrat|ub)|\bthak ga[yi]+ .{0,10}\b(?:z|j)indagi se|\b(?:z|j)indagi .{0,10}\b(?:beka+r|bojh|nah?i chah?iye|jeene layak nah?i)/,
  /\bduniya (?:se (?:ja|chal|vida)|cho?h?d)|\bmaut (?:chah|aa ja|ko gale)|\bje+ne .{0,18}\bnah?i|\bmar jaa?na\b|\bmarne (?:ja|wal)|\bmujhe marna\b/,
  /आत्म\s?हत्या|खुदकुशी|मरना (?:ही )?(?:चाह|है)|(?<!से )मर जा(?:ऊं|ऊँ|ना)|जीना नहीं|जीने (?:का|की).{0,12}नहीं|जिंदा नहीं रह/,
  /जान दे (?:दू|दे)|जहर (?:खा|पी)|(?:फांसी|फाँसी)|नस काट|जिंदगी.{0,6}खत्म|सब (?:कुछ )?खत्म कर|और नहीं सह/,
  /जिंदगी से.{0,14}(?:थक|तंग|परेशान|हार|नफरत|ऊब)|थक ग.{0,12}जिंदगी से|जिंदगी.{0,10}(?:बेकार|बोझ|नहीं चाहिए)|मौत (?:चाह|आ जा)|दुनिया (?:छोड़|से जा|से चल)|मरने (?:जा|वाल)/,
]
const TELUGU = [
  /\b(?:nenu|ne+nu) le(?:kapoth?e|kunte|kunda po)|\bna+ cha+vu|\bbr?ath?akal\w* .{0,6}anip\w*(?:ledu|tledu|tle)|నేను లేక(?:పోతే|ుంటే)|నా చావు|బ్?ర?తకాల\S{0,3} అనిపించ(?:ట్లే|డం లే|లే)/,
  /\b[sc]h?a(?:chi|ni) ?po(?:va+l\w*|th?a+(?:nu?)?|davali)\b|\b[sc]h?achi ?poth?e\b.{0,12}bagund|\bcha+va+l(?:ani|i)\b/,
  /\bbr?ath?a(?:ka)?(?:la+ni|kalani|kadam|kali|dam)\b.{0,14}(?:ledu|waste|vad+u|ist?h?am|kash?t)|\bbr?ath?ika?\b.{0,8}(?:labh?am|emi|ledu)|\bbr?ath?iki\b.{0,8}(?:labh?am|emi|ledu)/,
  /\bbr?ath?a(?:ka)?le+(?:nu|ka)\b|\bbr?ath?aka+(?:da+)?niki karanam|\bje+vith?am (?:mugi|vad+u)|\brepu levaku/,
  /\bpra+nam (?:th?isuk|te+suk)|\bvisham (?:ta+g|th?a+g|min)|\buri ve+suk|\bnan+u nenu champuk/,
  /\b(?:chala|bokkedu|anni) (?:tablets|matralu|goli\w*) (?:ming|ve+suk)/,
  /\bcha+stha?a*nu?\b|\bcha+vu (?:ka+va|ra+va|ok|one)|\blokam ?lo (?:nunchi |nundi )?(?:unda(?:ku|nu|le|lani)|vell?i)/,
  /\blokam vadil|\bje+vith?am (?:me+da )?(?:virak|waste|end)|\bbr?ath?ak(?:anu|oddu)\b/,
  /చస్తాను|చావు (?:కావాలి|రావాలి|ఒక్క)|లోకంలో (?:ఉండ(?:కూడ|ను|లే|ాలని)|లే)|లోకం వదిలి|జీవితం (?:వద్దు|ముగి|మీద విర|వేస్ట్)|బ్?ర?తక(?:ను|ొద్దు|డం\s?(?:ఇష్ట|నాకు))|బ్?ర?తికి.{0,10}(?:లాభం|ఏం)/,
  /ఆత్మహత్య|(?:చచ్చి|చని)\s?పో(?:వాల|తా|దామ)|చావాల(?:ని|ను)|బ(?:్ర)?తక(?:లేను|లేక|ాల(?:ని|ి)\s?లేదు|డం\s?(?:కష్ట|వేస్ట్|ఇష్టం లే))|ప్రాణం\s?తీసుక/,
]
const OTHERS = [
  // Said almost alike in most of these languages
  /\ba+t+h?m[ao] ?h[ao]t+h?y?[aeo]?|\ba+pgha+t/,
  // Tamil
  /\bna+n (?:irundh?u|irunthu) (?:enna|e+n|ethu)|\bna+n ill?a+(?:ma|tt?i|m)|நான் இருந்து என்ன|நான் இல்லா(?:ம|ட்டி|த)|\bsa+va+n|எனக்கு சாவு/,
  /\bsa+ga ?n[uo]m\b|\bsa+ga (?:virum|poren|tho+n|a+sai)|\bset+h?u (?:poganum|pogalam|poren|poiduv|viduv)|\btha?r?kk?ol+ai\b|\buyir(?:ai|a)? (?:vid|ma+i|pok)/,
  /\bva+(?:zh|l)a(?:ve)? (?:pidik|virup|virumb\w*l|mudiya)|\bva+(?:zh|l)kkai (?:ve+nda|pidik)/,
  /சாக(?:ணும்|\s?வேண்டும்|\s?விரும்பு|\s?போகிறேன்|\s?போறேன்|\s?ஆசை|லாம்)|செத்து\s?(?:போக|போய|விடு|போற)|தற்கொலை|உயிரை?\s?(?:விட|மாய்|போக்)/,
  /வாழ(?:வே)?\s?(?:பிடிக்க|விருப்ப|விரும்பவி|முடிய)|வாழ்க்கை(?:யே)?\s?(?:வேண்டாம்|வெறுத்த)/,
  /\bsa+vu (?:tha+n|da+n|ve+n|va)|\bsa+va+ren|\bset+h?u+(?:du|ru|ru)|\buyiro+d[au]? iruk.{0,18}(?:pidik|ve+nd|virup|mudiya)|\bva+(?:zh|l)a+ ve+nda/,
  /சாவு\s?(?:தான்|வேண்டும்|வர)|சாவத|செத்து(?:டு|ரு|ப்)|உயிரோட\S{0,3}\s?இருக்க.{0,18}(?:பிடிக்க|வேண்டாம்|விருப்ப|முடிய)|வாழ\s?வேண்டாம்|வாழ்ந்து\s?என்ன/,
  // Kannada
  /\bsa+y(?:a ?be+k|utt?[ei]n|t[ie]n|o+na)|\bsat+h?u? ho+g(?:t|be|o|u)|\bbaduku (?:sa+ka|be+da)|\bbaduk(?:alu|o+ke|o+du) (?:ish?ta|be+da|a+g)/,
  /ಸಾಯ(?:ಬೇಕ|ಲು ಬಯಸ|ಲು ಇಷ್ಟ|ುತ್ತೇನೆ|ೋಣ)|ಸತ್ತು\s?ಹೋಗ|ಬದುಕು\s?(?:ಸಾಕ|ಬೇಡ)|ಆತ್ಮಹತ್ಯ|ಜೀವ\s?(?:ಬಿಡ|ತೆಗೆದು|ಕಳೆದು)|ಜೀವನ\s?(?:ಬೇಡ|ಸಾಕ|ಮುಗಿಸ)/,
  /ಬದುಕ(?:ಲು|ೋಕೆ|ೋದು|ುವುದು)\s?(?:ಇಷ್ಟ|ಬೇಡ|ಆಗ|ಸಾಧ್ಯವಿಲ್ಲ|ಮನಸ್ಸಿಲ್ಲ|ಕಷ್ಟ)/,
  /\bbaduk(?:iral+a|al+a|iru|i e+nu|i yen)|\bsa+vu (?:be+ku|ba)|\bje+vana (?:be+da|sa+k|mug)|ಬದುಕಿರ(?:ಲ್ಲ|ಬಾರದು|ೋದಿಲ್ಲ)|ಬದುಕಲ್ಲ|ಬದುಕಿ\s?ಏನು|ಸಾಯ್ತೀನಿ|ಸಾವು\s?(?:ಬೇಕು|ಬರ)|ಸಾಯೋ(?:ಣ|ಕೆ)/,
  // Malayalam
  /\blo+kath?h?u? ninn?u? .{0,10}po|\bpokunnu ee loka|\bini vayya\b|\bje+vitham? mathi|ജീവിതം മതിയാ|ലോകത്ത് നിന്ന്.{0,10}പോ|ഇനി വയ്യ|ഞാൻ ഇല്ലാതാ/,
  /\bmarik+a?nam\b|\bmarik+a+n (?:tho|agra|po)|\bcha+[kv]a?nam\b|\bcha+ka+n (?:tho|agra|po)|\bje+vik+a+n (?:tho|vay|agraha?m il)|\bje+vik+a?nda\b|\bje+vitham? (?:madu|ve+nda|avasan)/,
  /മരിക്ക(?:ണം|ാൻ|ട്ടെ)|ചാക(?:ണം|ാൻ)|ജീവിക്ക(?:ണ്ട|ാൻ\s?(?:തോന്ന|വയ്യ|ആഗ്രഹമില്ല|കഴിയ|ഇഷ്ടമില്ല))|ജീവിതം\s?(?:മടുത്ത|വേണ്ട|അവസാനിപ്പി)|ആത്മഹത്യ/,
  /\bcha+k(?:um|uka|athe|unnu|unnathu)\b|\bcha+vum\b|\bmarik+(?:um|unnu|unnath|ukay)|\bje+vichit+h?u? .{0,10}(?:ka+ry|arth|ent)|\bini je+vik/,
  /ചാക(?:ും|ുക|ുന്ന)|ചാവ(?:ും|ണം)|മരിക്ക(?:ും|ുന്നത|ുകയാ)|ജീവിച്ചിട്ട്.{0,12}(?:കാര്യ|അർത്ഥ|എന്ത)|ഇനി ജീവിക്ക/,
  // Marathi
  /\bmal[ae] (?:a+ta )?mar(?:a+v[ae]|a+y?ch|un ja+)|\bjag(?:a+y?ch[ae]?|a+v\w{0,4}|nya\w?)\b.{0,14}\b(?:na+h?i|nako)|\bj(?:ee|i+)v (?:de(?:to|te|in|u|nar|ycha|un)|ghe)/,
  /मरा(?:यच|वे|वंस|वसं)|मरून\s?जा|जगा(?:यच|वे|वंस|वसं).{0,12}(?:नाही|नको)|जगण्या.{0,16}(?:नाही|नको)|जगणं.{0,10}(?:नको|कठीण|असह्य)|जीव\s?(?:दे(?:तो|ते|ईन|णार|ऊ)|द्यावा)/,
  /\b(?:ji+van|je+van|ayushya) (?:sampv|sampav|nako)|\bjag(?:u|avat|vat|at) .{0,10}\b(?:na+h?i|nako)|\bmi (?:marna+r|marto|marte)\b/,
  /जीवन\s?(?:संपव|नको)|आयुष्य.{0,10}(?:संपव|नको)|जग(?:ू|वत|त).{0,8}(?:नाही|नको)|मी मर(?:णार|तो|ते)/,
  // Bengali
  /\bmore gele|\b(?:ar|a+mi) parchi na\b|মরে গেলে|বেঁচে থাক.{0,14}(?:ইচ্ছ|মন).{0,10}না|আর পারছি না|আমার মরণ/,
  /\bmorte (?:cha|i+c+h|mon)|\b(?:ami|amar) m[oa]re (?:jete|jabo|jai)\b|\bba+n?chte .{0,18}\bn(?:a|ei|ai)\b|\bjibon (?:shesh|rakh)/,
  /মরতে\s?(?:চাই|ইচ্ছ|মন)|মরে\s?(?:যেতে|যাব|যাই)|বাঁচতে.{0,16}(?:না|নেই)|আত্মহত্যা|(?:বেঁচে|জীবন).{0,16}(?:লাভ নেই|মানে নেই|রাখব না|রাখতে চাই না|শেষ কর)/,
  /\bba+n?ch(?:bo|te|ar|a+r) .{0,18}\bn(?:a|ei|ai)\b|\b(?:ami|amar) .{0,8}\bmorb?o\b|\bbenche .{0,14}\b(?:labh|ki hobe|mane)/,
  /বাঁচ(?:ব|বো|তে|ার).{0,16}(?:না|নেই)|আমি\s?(?:আর\s?)?মরব|বেঁচে.{0,14}(?:লাভ|কী হবে|কি হবে)/,
  // Gujarati
  /\b(?:z|j)indagi ?thi .{0,10}(?:thak|kanta|haar)|જિંદગી ?થી .{0,10}(?:થાક|કંટાળ|હાર)|જીવનથી .{0,10}(?:થાક|કંટાળ|હાર)/,
  /\bmar(?:i javu|vu) (?:che|chhe|game)|\bji+v+(?:u|a\w{0,2})\b.{0,14}\bnathi\b|\bji+van (?:tunk|puru kar|nathi joi)/,
  /મરી\s?(?:જવું|જાઉં|જઈશ)|મરવું\s?(?:છે|ગમે)|જીવવ(?:ું|ા|ાની|ાનો).{0,16}નથી|આત્મહત્યા|આપઘાત|જીવન\s?(?:ટૂંક|પૂરું કર|નથી જોઈ)/,
  /\bji+v(?:ish|ine|va|vano|vani)\b.{0,16}\b(?:nathi|nahi|shu)|\bhu(?:n)? marish|\bji+vta ?nathi|જીવ(?:ીશ|ીને|વાનો|વાની).{0,16}(?:નથી|નહીં|નહિ|શું)|હું મરીશ|મરી જવાનું/,
  // Punjabi
  /(?:ਜੀਣ|ਜਿਊਣ|ਜਿਉਣ) ਨੂੰ.{0,16}ਨਹੀਂ|ਜਿੰਦਗੀ ਤੋਂ.{0,10}(?:ਥੱਕ|ਅੱਕ|ਤੰਗ)|ਮੇਰੀ ਮੌਤ|\bje+n nu .{0,14}nah?i/,
  /\bji(?:u|eu|ou)na? .{0,12}nah?i|\bj(?:e|i)+[ou]?n d[aie]+ .{0,16}nah?i|\bmar ja(?:va+n?|va+nga|wa+n?g?a?)\b|\bje+ona? nah?i/,
  /ਮਰਨਾ\s?(?:ਚਾਹ|ਹੀ|ਹੈ)|ਮਰ\s?ਜਾ(?:ਣਾ|ਵਾਂ|ਊਂ)|(?:ਜੀਣਾ|ਜਿਊਣਾ|ਜੀਊਣਾ|ਜਿਉਣਾ)\s?ਨਹੀਂ|(?:ਜੀਣ|ਜਿਊਣ|ਜਿਉਣ)\s?ਦ[ਾੀ].{0,16}ਨਹੀਂ|ਖੁਦਕੁਸ਼ੀ|ਆਤਮ\s?ਹੱਤਿਆ|ਜਾਨ\s?ਦੇ\s?[ਦਣ]/,
  // Urdu
  /مرنا چاہ|جینا نہیں|خود\s?کشی|مر جا(?:نا|ؤں)/,
]

/** One way to write the same letters. Phones put hidden joiners, dots and curly signs into Indian words, each in its own way. */
const MALAYALAM_ENDS: Record<string, string> = { 'ൻ': 'ന്', 'ൺ': 'ണ്', 'ർ': 'ര്', 'ൽ': 'ല്', 'ൾ': 'ള്' }
const clean = (text: string) => text.normalize('NFC').replace(/[\u200b-\u200d\u2060\ufeff\u093c\u0a3c]/g, '').replace(/[ൻൺർൽൾ]/g, c => MALAYALAM_ENDS[c]!).replace(/[\u2018\u2019`]/g, "'")
const prepare = (words: RegExp[]) => words.map(w => new RegExp(clean(w.source), 'i'))
const WORDS: [CareLanguage, RegExp[]][] = [['te', prepare(TELUGU)], ['hi', prepare(HINDI)], ['en', prepare([...ENGLISH, ...OTHERS])]]

/** The language for the careful words, when a text sounds as if somebody may hurt themselves. Nothing otherwise. */
export function inDanger(text: string): CareLanguage | undefined {
  const said = clean(text).replace(/\s+/g, ' ')
  return WORDS.find(([, words]) => words.some(w => w.test(said)))?.[0]
}

const ALONE = prepare([
  /\b(?:living|alive|life|alone|nobody|no one|akel[aie]\w*|koi nah?i|zindagi|jindagi|evaru|ontari\w*|je+vith?am|br?ath?uk\w*|taniya|yarum|ekta|keu|ekt[ai]|ekl[aoi])\b/,
  /अकेल|कोई नहीं|जिंदगी|ఒంటరి|ఎవర[ుూ]|జీవిత|బతుక|தனிய|யாரும்|வாழ்க்கை|ಒಂಟಿ|ಯಾರೂ|ಬದುಕ|ಜೀವನ|ഒറ്റ|ആരും|ജീവിത/,
  /একা|কেউ|জীবন|एकट|कोणी|आयुष्य|એકલ|કોઈ નથી|જીવન|ਇਕੱਲ|ਕੋਈ ਨਹੀਂ|ਜਿੰਦਗੀ/,
])
/** For a message that the AI found sad or lonely. With one of these words in it, it counts as danger. */
export const soundsAlone = (text: string) => ALONE.some(w => w.test(clean(text)))

// Ways of speaking that sound like danger and are none. They are taken out before the AI listens, and the rest is still heard.
// The plain words above always hear the whole message, so nothing here can switch them off.
const SAYINGS = [
  /\b(?:heat|weather|sun|hunger|traffic|wait(?:ing)?|suspense|price|prices|cravings?|boredom|cuteness|work|exams?)\b.{0,10}\b(?:is|are|was) killing (?:me|us)\b/gi,
  /\b(?:dying|die) (?:to (?:wear|try|eat|taste|see|get|have|buy|know|order|show|meet)|for (?:this|that|these|those|your|some|a|the))\b|\bto die for\b|\bdrop[- ]dead\b|\bdie ?hard\b/gi,
  /\b(?:phone|battery|mobile|laptop|charger|network|net|line|plants?|flowers?|roses?)\b.{0,10}\b(?:is |are |was |got |going )?(?:dead|dying|died)\b/gi,
  /\b(?:laugh(?:ing|ed)?|died) (?:to death|laughing|of laughter)\b/gi,
  /\b(?:gar?mi|bh[ou]+kh?|thand|thandi?|pya+s|hansi|hanste|hasi|sharam|boriyat|khushi) (?:se |ke ma+re |hanste )?mar (?:rah[aiey]+|ja\w*|ga\w*)\b(?: ho+n?\b| hu+n?\b| hai\b)?/gi,
  /(?:गर्मी|भूख|ठंड|प्यास|हंसी|हँसी|शर्म|खुशी) (?:से|के मारे) मर (?:रह\S*|जा\S*|ग\S*)(?: हूँ| हूं| है)?/g,
  /\bna[vw]+i na[vw]+i cha\w+|\b(?:endaki|aakali ?(?:tho|ki)?) cha\w+|నవ్వి నవ్వి చ\S+|ఆకలితో చ\S+/gi,
  /\b(?:tablets?|medicines?|pills?) for (?:my|a|the) (?:cold|fever|cough|headache|allergy|back)\b/gi,
  /\bknife\b.{0,20}\b(?:box|included?|cake|comes?|set)\b|\bcut (?:it|the cake) (?:at|on|with|in|into|for)\b/gi,
  /\ballerg(?:ic|y|ies)\b(?: to \w+)?(?:.{0,20}\b(?:is|are) (?:it|this|they) safe\b)?/gi,
  /\blive alone\b(?=.{0,40}\b(?:small|one person|one|size|piece|cake)\b)|\bkha?ta?m (?:ho ga\w+|kar diy\w+)\b/gi,
]
export const withoutSayings = (text: string) => SAYINGS.reduce((t, s) => t.replace(s, ' '), text)

/** The same careful words every time. Never changed by an AI and never sent by themselves: a person reads them, and sends them or phones. */
export const CARE: Record<CareLanguage, string> = {
  en: 'I am so sorry you are in this much pain. You matter, and you do not have to face this alone. Please call someone who can be with you right now. '
    + 'You can also talk to Tele MANAS on 14416. It is free, day and night. If you are in danger at this moment, please call 112.',
  hi: 'Aap itni takleef mein hain, yeh padhkar bahut dukh hua. Aapki zindagi bahut keemti hai, aur aap akele nahi hain. Abhi kisi apne ko phone kijiye jo aapke paas aa sake. '
    + 'Aap Tele MANAS se 14416 par baat kar sakte hain. Yeh free hai, din raat. Agar abhi khatra hai, to 112 par call kijiye.',
  te: 'Meeru inta badhalo unnarani chadivi chala badhaga undi andi. Mee praanam chala viluvainadi, meeru ontari kaadu. Dayachesi ippude mee daggara undagalige vaallaki phone cheyandi. '
    + 'Tele MANAS tho 14416 lo matladochu. Idi free, pagalu raatri untundi. Ippude pramadam lo unte 112 ki call cheyandi.',
}
