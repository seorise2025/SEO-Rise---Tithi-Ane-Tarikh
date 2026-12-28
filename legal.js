/* Privacy policy and terms. Text depends on where the app runs: inside Claude, on its own server, or on free static hosting (web), which has no AI. There, web is 'accounts' when people can sign in. */
(root => {
  const L = {
    date: ['28 December 2026', '28 ડિસેમ્બર 2026'],
    // Shown on both pages.
    owner: 'SEO Rise', email: 'nimitt@seorise.io'
  };
  L.privacy = (srv, web) => [
    [['The short version', 'ટૂંકમાં'], [
      ['We do not sell your data. We show no ads. We do not track you across other sites.', 'અમે તમારી માહિતી વેચતા નથી. જાહેરાત બતાવતા નથી. બીજી સાઇટ પર તમારો પીછો કરતા નથી.'],
      ['The panchang is worked out on your own device. Your city is not sent to us for that.', 'પંચાંગ તમારા ફોન કે કમ્પ્યૂટરમાં જ ગણાય છે. તે માટે તમારું શહેર અમને મોકલાતું નથી.']]],
    [['What stays on your device', 'તમારા ફોનમાં શું રહે છે'], [
      ['Your city, language and settings are kept in your browser. A copy of your family list is kept there too, so it opens fast. If other people use the same device and browser, they may see it.', 'તમારું શહેર, ભાષા અને સેટિંગ તમારા બ્રાઉઝરમાં રહે છે. પરિવારની યાદીની નકલ પણ ત્યાં રહે છે, જેથી ઝડપથી ખૂલે. એ જ ફોન અને બ્રાઉઝર બીજા વાપરે તો તેમને દેખાઈ શકે.']]],
    [['Your family list', 'પરિવારની યાદી'], [
      ['You choose what to add: a name, a type, a date and, if you like, a time. We use it only to find the tithi each year.', 'શું લખવું તે તમે નક્કી કરો છો: નામ, પ્રકાર, તારીખ અને ઇચ્છો તો સમય. દર વર્ષે તિથિ શોધવા માટે જ તે વપરાય છે.'],
      srv ? ['When you sign in, the list is saved in our database, held by Supabase. Other users cannot see it.', 'સાઇન ઇન કરો ત્યારે યાદી અમારા ડેટાબેઝમાં સચવાય છે, જે Supabase પાસે છે. બીજા વાપરનાર તેને જોઈ શકતા નથી.']
        : web === 'accounts' ? ['The list stays on your device. If you sign in, it is also saved in our database, held by Supabase, so you can open it on another device. Other users cannot see it.', 'યાદી તમારા ફોન કે કમ્પ્યૂટરમાં રહે છે. સાઇન ઇન કરો તો તે અમારા ડેટાબેઝમાં પણ સચવાય છે, જે Supabase પાસે છે, જેથી બીજા ફોન પર ખોલી શકાય. બીજા વાપરનાર તેને જોઈ શકતા નથી.']
        : web ? ['The list stays on your device only. We never receive it. If you clear your browser data, the list goes too, so keep a copy of important dates.', 'યાદી ફક્ત તમારા ફોન કે કમ્પ્યૂટરમાં રહે છે. તે અમને મળતી નથી. બ્રાઉઝરની માહિતી સાફ કરશો તો યાદી પણ જશે, એટલે મહત્ત્વની તારીખો અલગ લખી રાખો.']
        : ['Where Claude allows it, the list is also saved in a private space tied to your Claude account. Other visitors cannot see it, and neither can the app’s owner. If Claude does not allow it, the list stays on your device only. The Family page tells you which one applies.', 'Claude પરવાનગી આપે ત્યાં યાદી તમારા Claude એકાઉન્ટ સાથે જોડાયેલી ખાનગી જગ્યામાં પણ સચવાય છે. બીજા મુલાકાતી કે ઍપના માલિક તેને જોઈ શકતા નથી. પરવાનગી ન હોય તો યાદી ફક્ત તમારા ફોનમાં રહે છે. પરિવારના પેજ પર લખેલું હોય છે કે ક્યાં સચવાય છે.'],
      web ? ['Birth details typed on the Kundli and Matching pages are worked out on your device. They are not saved or sent. The name on a share card stays on your device.', 'કુંડળી અને મેળાપકના પેજ પર લખેલી જન્મની વિગત તમારા ફોનમાં જ ગણાય છે. તે સચવાતી કે મોકલાતી નથી. શેર કાર્ડ પરનું નામ તમારા ફોનમાં રહે છે.']
        : ['Birth details typed on the Kundli and Matching pages are worked out on your device. They are not saved or sent, unless you type them into a question for the AI. The name on a share card stays on your device.', 'કુંડળી અને મેળાપકના પેજ પર લખેલી જન્મની વિગત તમારા ફોનમાં જ ગણાય છે. તે સચવાતી કે મોકલાતી નથી, સિવાય કે તમે AIને પ્રશ્નમાં લખો. શેર કાર્ડ પરનું નામ તમારા ફોનમાં રહે છે.'],
      ['Add other people’s dates only if they would be fine with it.', 'બીજાની તારીખ તેમને વાંધો ન હોય તો જ ઉમેરો.']]],
    ...(web ? [[['When you write to us', 'તમે અમને લખો ત્યારે'], [
      ['The contact form saves your name, email, topic, language and message in our database, held by Supabase. We use them to reply to you. Ask us and we will delete them.', 'સંપર્ક ફોર્મ તમારું નામ, ઇમેઇલ, વિષય, ભાષા અને સંદેશ અમારા ડેટાબેઝમાં સાચવે છે, જે Supabase પાસે છે. તે ફક્ત જવાબ આપવા વપરાય છે. કહેશો તો કાઢી નાખીશું.']]]] : [[['When you ask a question', 'તમે પ્રશ્ન પૂછો ત્યારે'], [
      ['Your question, the earlier messages in that chat, your city name, your language and the panchang results are sent to Claude, an AI made by Anthropic. Your family list is not sent. Please do not type private details into a question.', 'તમારો પ્રશ્ન, એ વાતચીતના આગળના સંદેશા, શહેરનું નામ, ભાષા અને પંચાંગનું પરિણામ Anthropicના AI Claudeને મોકલાય છે. પરિવારની યાદી મોકલાતી નથી. પ્રશ્નમાં અંગત વિગતો ન લખશો.'],
      srv ? ['We save your questions and answers in our database so you can carry on the chat. Anthropic may keep them for up to 30 days.', 'વાતચીત આગળ ચાલે તે માટે તમારા પ્રશ્નો અને જવાબ અમારા ડેટાબેઝમાં સચવાય છે. Anthropic તેને 30 દિવસ સુધી રાખી શકે.']
        : ['The app does not save your questions, and the owner does not see them. They run through your own Claude account and count towards its limits. Anthropic’s own privacy policy covers what Anthropic keeps.', 'ઍપ તમારા પ્રશ્નો સાચવતી નથી અને માલિક તેને જોતા નથી. તે તમારા પોતાના Claude એકાઉન્ટથી ચાલે છે અને તેની મર્યાદામાં ગણાય છે. Anthropic શું રાખે છે તે તેની પોતાની ગોપનીયતા નીતિ પ્રમાણે છે.']]]]),
    [['Other companies involved', 'બીજી કંપનીઓ'], [
      srv ? ['Supabase holds accounts and saved lists. Anthropic answers questions. Google sends the letter styles (fonts), so it sees your internet address.', 'Supabase એકાઉન્ટ અને યાદી રાખે છે. Anthropic પ્રશ્નોના જવાબ આપે છે. Google અક્ષરોની શૈલી (ફોન્ટ) મોકલે છે, એટલે તેને તમારું ઇન્ટરનેટ સરનામું દેખાય છે.']
        : web ? ['GitHub hosts this site, Supabase holds our database, and Google sends the letter styles (fonts). Each of them sees your internet address when your browser connects to it.', 'આ સાઇટ GitHub પર ચાલે છે, ડેટાબેઝ Supabase પાસે છે અને Google અક્ષરોની શૈલી (ફોન્ટ) મોકલે છે. તમારું બ્રાઉઝર તેમની સાથે જોડાય ત્યારે તેમને તમારું ઇન્ટરનેટ સરનામું દેખાય છે.']
        : ['Anthropic runs Claude, where this app lives. Google sends the letter styles (fonts), so it sees your internet address. If you open the app with a work or team Claude account, its owner may be able to see that you opened it.', 'આ ઍપ જેના પર ચાલે છે તે Claude Anthropic ચલાવે છે. Google અક્ષરોની શૈલી (ફોન્ટ) મોકલે છે, એટલે તેને તમારું ઇન્ટરનેટ સરનામું દેખાય છે. ઑફિસ કે ટીમના Claude એકાઉન્ટથી ખોલો તો માલિકને દેખાઈ શકે કે તમે ઍપ ખોલી.']]],
    [['Children', 'બાળકો'], [
      web ? ['The app is made for adults who plan for their family. Parents may add a child’s birthday.', 'આ ઍપ પરિવાર માટે આયોજન કરતા પુખ્ત લોકો માટે છે. માતાપિતા બાળકનો જન્મદિવસ ઉમેરી શકે.']
        : ['The app is made for adults who plan for their family. Parents may add a child’s birthday. Children should not use the AI helper on their own.', 'આ ઍપ પરિવાર માટે આયોજન કરતા પુખ્ત લોકો માટે છે. માતાપિતા બાળકનો જન્મદિવસ ઉમેરી શકે. બાળકોએ AI સહાયક એકલા ન વાપરવો.']]],
    [['Your choices', 'તમારા હક'], [
      ['You can see and remove any family date on the Family page. You can also delete everything with the button below. Data stays until you delete it. You may have more rights under the law where you live, and you can write to us about them.', 'પરિવારના પેજ પર દરેક તારીખ જોઈ અને કાઢી શકો છો. નીચેના બટનથી બધું એકસાથે પણ કાઢી શકાય. તમે ન કાઢો ત્યાં સુધી માહિતી રહે છે. તમે રહો છો ત્યાંના કાયદા પ્રમાણે વધુ હક હોઈ શકે, તે માટે અમને લખો.']]],
    [['Changes', 'ફેરફાર'], [['If this policy changes, we will update this page and its date.', 'નીતિ બદલાશે તો આ પેજ અને તેની તારીખ બદલીશું.']]]
  ];
  L.terms = (srv, web) => [
    [['Using the app', 'ઍપનો ઉપયોગ'], [
      ['By using Tithi ane Tarikh you agree to these terms. If you do not agree, please do not use it.', 'તિથિ અને તારીખ વાપરો એટલે તમે આ શરતો સ્વીકારો છો. સંમત ન હો તો ઍપ ન વાપરશો.'],
      ...(web ? [['The app is free today.', 'ઍપ અત્યારે મફત છે.']] : srv ? [] : [['The app is free today. The AI helper needs your own Claude account, and Anthropic’s terms apply to it.', 'ઍપ અત્યારે મફત છે. AI સહાયક માટે તમારું પોતાનું Claude એકાઉન્ટ જોઈએ અને તેના પર Anthropicની શરતો લાગુ પડે છે.']])]],
    [['Dates can differ', 'તારીખમાં ફેર હોઈ શકે'], [
      ['We work out every date with care, but we cannot promise that all of them are free of mistakes. Panchangs, sampradays and family customs can differ by a day. Times depend on the city you pick.', 'દરેક તારીખ કાળજીથી ગણીએ છીએ, પણ એકેય ભૂલ નહીં હોય એવી ખાતરી આપી શકતા નથી. પંચાંગ, સંપ્રદાય અને કુટુંબના રિવાજ પ્રમાણે એક દિવસનો ફેર હોઈ શકે. સમય તમે પસંદ કરેલા શહેર પ્રમાણે છે.'],
      ['Before you book or pay for a wedding, vastu, janoi, mundan or Shradh, confirm the date with your own pandit. The muhurat dates do not check lagna or birth charts. A kundli score is a tradition, not advice on whom to marry.', 'લગ્ન, વાસ્તુ, જનોઈ, બાબરી કે શ્રાદ્ધ માટે બુકિંગ કે ખર્ચ કરતા પહેલાં તમારા ગોર મહારાજ પાસે તારીખ પાકી કરો. મુહૂર્તની તારીખમાં લગ્ન કે જન્મકુંડળી તપાસાતી નથી. કુંડળીના ગુણ પરંપરા છે, કોની સાથે લગ્ન કરવા તેની સલાહ નથી.']]],
    ...(web ? [] : [[['The AI helper', 'AI સહાયક'], [
      ['AI writes the answers and can make mistakes. Check the date on the app’s own pages. Its answers are not medical, legal or money advice.', 'જવાબ AI લખે છે અને તેમાં ભૂલ હોઈ શકે. તારીખ ઍપના પેજ પર જોઈ લો. તેના જવાબ તબીબી, કાનૂની કે નાણાકીય સલાહ નથી.']]]]),
    [['Faith and results', 'શ્રદ્ધા અને પરિણામ'], [
      ['Good and bad times come from tradition. We do not promise any result from following them.', 'શુભ અને અશુભ સમય પરંપરા પ્રમાણે છે. તે પાળવાથી કોઈ પરિણામ મળશે એવું વચન અમે આપતા નથી.']]],
    [['Fair use', 'યોગ્ય ઉપયોગ'], [
      ['Do not break or overload the app, look for other people’s data, use it to harm or frighten anyone, or present it as your own.', 'ઍપને નુકસાન ન કરો, બીજાની માહિતી ન શોધો, કોઈને હાનિ કે ડર પહોંચાડવા ન વાપરો અને તેને પોતાની ઍપ તરીકે ન બતાવો.'],
      ['You may copy or share dates for your family and community.', 'પરિવાર અને સમાજ માટે તારીખો કૉપી કે શેર કરી શકો છો.']]],
    [['Who owns what', 'માલિકી'], [
      ['The app’s name, design, text and code belong to SEO Rise. All rights reserved, except parts made by others, such as Astronomy Engine by Don Cross (MIT licence). What you type stays yours.', 'ઍપનું નામ, ડિઝાઇન, લખાણ અને કોડ SEO Riseના છે. બધા હક સુરક્ષિત, સિવાય કે બીજાએ બનાવેલા ભાગ, જેમ કે Don Crossનું Astronomy Engine (MIT licence). તમે જે લખો તે તમારું જ રહે છે.']]],
    [['Our responsibility', 'અમારી જવાબદારી'], [
      ['The app is given as it is. It may change, stop or lose data, so keep your own copy of important dates. As far as the law allows, we are not responsible for loss that comes from relying on it. Nothing here takes away rights that the law gives you.', 'ઍપ જેવી છે તેવી આપીએ છીએ. તે બદલાઈ, બંધ થઈ કે માહિતી ગુમાવી શકે, એટલે મહત્ત્વની તારીખો અલગ લખી રાખો. કાયદો પરવાનગી આપે ત્યાં સુધી, તેના પર આધાર રાખવાથી થતા નુકસાન માટે અમે જવાબદાર નથી. કાયદાએ આપેલા તમારા હક અહીં ઓછા થતા નથી.']]],
    [['Changes', 'ફેરફાર'], [['We may update these terms. The date on this page shows the latest version.', 'અમે આ શરતો બદલી શકીએ. પેજ પરની તારીખ છેલ્લો ફેરફાર બતાવે છે.']]]
  ];
  root.LEGAL = L; if (typeof module !== 'undefined' && module.exports) module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);
