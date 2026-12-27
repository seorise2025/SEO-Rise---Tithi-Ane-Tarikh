/* Where the numbers and rules come from. Shown in the app, stored in the database, and read by the AI. */
(root => {
  const S = {};
  S.version = '2027.2';
  // role: calc = the numbers are computed with it. text = a book or office to check rules against.
  S.list = [
    { id: 'astronomy-engine', role: 'calc', n: ['Astronomy Engine', 'એસ્ટ્રોનોમી એન્જિન'], by: 'Don Cross', url: 'https://github.com/cosinekitty/astronomy', licence: 'MIT, free for commercial use',
      d: ['Gives the place of the Sun, Moon and planets, plus rise, set and eclipse times. It is built on VSOP87 and NOVAS, and its author tests it against NASA JPL Horizons to about 1 arcminute.', 'સૂર્ય, ચંદ્ર અને ગ્રહોનું સ્થાન તથા ઉદય, અસ્ત અને ગ્રહણનો સમય આપે છે. VSOP87 અને NOVAS પર આધારિત. તેના લેખક NASA JPL Horizons સાથે લગભગ 1 કળા સુધી ચકાસે છે.'] },
    { id: 'crc-1955', role: 'calc', n: ['Calendar Reform Committee, 1955', 'કૅલેન્ડર રિફૉર્મ કમિટી, 1955'], by: 'Government of India (CSIR)', url: 'https://resolve.cambridge.org/core/journals/symposium-international-astronomical-union/article/effect-of-the-new-equinox-definition-on-the-zeropoint-of-longitude-of-the-indian-calendar/93E5CF48518F9C350FB67FFC82E27187', licence: 'Cited as a fact',
      d: ['Fixed the zero point of the Indian zodiac, known as Lahiri ayanamsha: 23°15′ on 21 March 1956. Every rashi and nakshatra here starts from it.', 'ભારતીય રાશિચક્રનું શૂન્ય બિંદુ (લાહિરી અયનાંશ) નક્કી કર્યું: 21 માર્ચ 1956ના રોજ 23°15′. અહીં દરેક રાશિ અને નક્ષત્ર ત્યાંથી ગણાય છે.'] },
    { id: 'pac', role: 'text', n: ['Rashtriya Panchang', 'રાષ્ટ્રીય પંચાંગ'], by: 'Positional Astronomy Centre, India Meteorological Department', url: 'https://packolkata.imd.gov.in/history.php', licence: 'Government book. Ask before copying tables.',
      d: ['The official yearly panchang of the Government of India. The right book for a yearly check of tithi and festival dates.', 'ભારત સરકારનું વાર્ષિક પંચાંગ. તિથિ અને તહેવાર ચકાસવા માટે યોગ્ય પુસ્તક.'] },
    { id: 'dharmasindhu', role: 'text', n: ['Dharmasindhu', 'ધર્મસિન્ધુ'], by: 'Kashinath Upadhyaya', url: 'https://www.kamakoti.org/kamakoti/dharmasindhu/bookview.php?chapnum=5', licence: 'Old text. This English version belongs to its publisher.',
      d: ['Classic book on which day a tithi, vrat or festival is kept when it touches two days.', 'તિથિ બે દિવસ હોય ત્યારે વ્રત કે તહેવાર કયા દિવસે કરવો તે સમજાવતો ગ્રંથ.'] },
    { id: 'nirnayasindhu', role: 'text', n: ['Nirnaya Sindhu', 'નિર્ણયસિન્ધુ'], by: 'Kamalakara Bhatta', url: 'https://archive.org/download/in.ernet.dli.2015.395105/2015.395105.Nirnaya-Sindhuvu-Part_text.pdf', licence: 'Old text. This edition is a Telugu translation.',
      d: ['Another classic on tithi, sankranti, vrat and Shradh rules.', 'તિથિ, સંક્રાંતિ, વ્રત અને શ્રાદ્ધના નિયમોનો બીજો ગ્રંથ.'] },
    { id: 'muhurta-chintamani', role: 'text', n: ['Muhurta Chintamani', 'મુહૂર્ત ચિંતામણિ'], by: 'Rama Daivajna', url: 'https://openn.library.upenn.edu/Data/0002/html/mscoll390_item693.html', licence: 'Old manuscript held by the University of Pennsylvania',
      d: ['The main classic on muhurat for weddings, homes, janoi and more.', 'લગ્ન, વાસ્તુ, જનોઈ વગેરે મુહૂર્તનો મુખ્ય ગ્રંથ.'] }
  ];
  S.how = [
    { id: 'tithi', n: ['Tithi', 'તિથિ'], d: ['One tithi is each 12° the Moon moves ahead of the Sun. The tithi at sunrise names the day.', 'ચંદ્ર સૂર્યથી 12° આગળ વધે એટલે એક તિથિ. સૂર્યોદયે જે તિથિ હોય તે દિવસની તિથિ.'], src: ['astronomy-engine'] },
    { id: 'nakshatra', n: ['Nakshatra and rashi', 'નક્ષત્ર અને રાશિ'], d: ['The sky is cut into 27 nakshatras of 13°20′ and 12 rashis of 30°, counted from the Lahiri zero point.', 'આકાશના 27 નક્ષત્ર (13°20′) અને 12 રાશિ (30°), લાહિરી શૂન્ય બિંદુથી ગણાય છે.'], src: ['astronomy-engine', 'crc-1955'] },
    { id: 'yogakaran', n: ['Yog and karan', 'યોગ અને કરણ'], d: ['Yog is the Sun and Moon positions added together, in steps of 13°20′. A karan is half a tithi.', 'યોગ એટલે સૂર્ય અને ચંદ્રના સ્થાનનો સરવાળો, 13°20′ના ભાગમાં. કરણ એટલે અડધી તિથિ.'], src: ['astronomy-engine', 'crc-1955'] },
    { id: 'choghadiya', n: ['Choghadiya, Rahu Kaal and hora', 'ચોઘડિયાં, રાહુ કાળ અને હોરા'], d: ['Day and night are each cut into 8 choghadiya and 12 hora from your own sunrise and sunset. Rahu Kaal is one of the 8 day parts, set by the weekday.', 'તમારા શહેરના સૂર્યોદય અને સૂર્યાસ્ત પરથી દિવસ અને રાતના 8 ચોઘડિયાં અને 12 હોરા. રાહુ કાળ વાર પ્રમાણે દિવસના 8 ભાગમાંનો એક.'], src: ['astronomy-engine'] },
    { id: 'month', n: ['Months and years', 'મહિના અને વર્ષ'], d: ['Gujarati months end on Amas and the year starts on Kartak Sud Padvo. A month with no sankranti is Adhik.', 'ગુજરાતી મહિનો અમાસે પૂરો થાય અને વર્ષ કારતક સુદ પડવે શરૂ થાય. જે મહિનામાં સંક્રાંતિ ન હોય તે અધિક.'], src: ['astronomy-engine', 'crc-1955'] },
    { id: 'festival', n: ['Festival dates', 'તહેવારની તારીખ'], d: ['Each festival has a tithi and a part of the day when that tithi must be running, such as sunrise, midday, pradosh or midnight.', 'દરેક તહેવારની તિથિ અને તે તિથિ દિવસના કયા ભાગમાં હોવી જોઈએ તે નક્કી છે, જેમ કે સૂર્યોદય, મધ્યાહ્ન, પ્રદોષ કે મધરાત.'], src: ['dharmasindhu', 'nirnayasindhu', 'pac'] },
    { id: 'muhurat', n: ['Muhurat dates', 'મુહૂર્તની તારીખ'], d: ['A date passes only if its weekday, tithi, nakshatra, yog and karan fit the occasion, and no blocked period such as Kamurta covers it. Lagna and the couple’s own charts are not checked.', 'વાર, તિથિ, નક્ષત્ર, યોગ અને કરણ પ્રસંગને અનુકૂળ હોય અને કમુરતાં જેવો સમય ન હોય તો જ તારીખ લેવાય. લગ્નકુંડળી અને લગ્ન (ઉદિત રાશિ) તપાસાતાં નથી.'], src: ['muhurta-chintamani'] },
    { id: 'kundli', n: ['Kundli and matching', 'કુંડળી અને મેળાપક'], d: ['The lagna is the point of the zodiac rising in the east at the birth time and place. Matching gives 36 points from the two Moon positions. Mahadasha is Vimshottari.', 'જન્મના સમયે અને સ્થળે પૂર્વમાં ઊગતું રાશિચક્રનું બિંદુ એટલે લગ્ન. બંનેના ચંદ્ર પરથી 36 ગુણ ગણાય છે. મહાદશા વિંશોત્તરી છે.'], src: ['astronomy-engine', 'crc-1955'] },
    { id: 'ast', n: ['Guru and Shukra ast', 'ગુરુ અને શુક્રનો અસ્ત'], d: ['A planet is ast when the sky is still too bright to see it as it rises or sets. The app works this out for your city.', 'ગ્રહ ઊગે કે આથમે ત્યારે આકાશ એટલું ઉજ્જ્વળ હોય કે દેખાય નહીં ત્યારે અસ્ત ગણાય. તમારા શહેર પ્રમાણે ગણાય છે.'], src: ['astronomy-engine'] }
  ];
  // Set a name and date here only after a real pandit has signed off the rules.
  S.review = { by: null, on: null };
  root.SOURCES = S; if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof globalThis !== 'undefined' ? globalThis : this);
