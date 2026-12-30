// Every word Jarvis says is in this file, so a parent can read and change all of it.
// Each text is [English, Arabic].

export const UI = {
  title: ["What will you build today?", "ماذا ستبني اليوم؟"],
  intro: ["Jarvis has a mission for you. Answer the call to hear it.", "لدى جارفيس مهمة لك. أجب عن المكالمة لتسمعها."],
  call: ["Call Jarvis", "اتصل بجارفيس"],
  morningTitle: ["Good morning, sir!", "صباح الخير يا سيدي!"],
  morningIntro: ["Jarvis has your plan for today.", "لدى جارفيس خطتك لهذا اليوم."],
  morningCall: ["Morning call", "مكالمة الصباح"],
  nextStep: ["Your next step:", "خطوتك التالية:"],
  allDone: ["You finished every step. Time for a new idea!", "أنهيت كل الخطوات. حان وقت فكرة جديدة!"],
  challenge: ["Give me a small challenge", "أعطني تحديًا صغيرًا"],
  projects: ["Your projects", "مشاريعك"],
  notStarted: ["Not started", "لم يبدأ"],
  doing: ["Doing now", "قيد العمل"],
  finished: ["Finished", "مكتمل"],
  missions: ["Your missions", "مهامك"],
  noMissions: ["No missions yet. Call Jarvis to get the first one.", "لا توجد مهام بعد. اتصل بجارفيس لتحصل على الأولى."],
  mixer: ["Mix an app idea", "اخلط فكرة تطبيق"],
  mixerHelp: ["Tap any part to change it. Strange mixes are good.", "اضغط على أي جزء لتغييره. الأفكار الغريبة جيدة."],
  mixAll: ["Mix all three", "اخلط الثلاثة"],
  nexus: ["Ask about Project Nexus", "اسأل عن مشروع Nexus"],
  grown: ["For parents", "للوالدين"],
  parents: [
    ["This app has no AI. Jarvis only says sentences written in advance.", "لا يوجد ذكاء اصطناعي في هذا التطبيق. يقول جارفيس جملًا مكتوبة مسبقًا فقط."],
    ["There is no login, no typing, no camera and no microphone. The app does not send answers anywhere.", "لا يوجد تسجيل دخول ولا كتابة ولا كاميرا ولا ميكروفون. لا يرسل التطبيق الإجابات إلى أي مكان."],
    ["Missions and ticked steps are remembered only in this browser. The button below removes them.", "تُحفظ المهام والخطوات المكتملة في هذا المتصفح فقط. الزر أدناه يحذفها."],
    ["Jarvis can't ring while the app is closed. For a morning call, set the tablet's own alarm, then open the app.", "لا يستطيع جارفيس الرنين والتطبيق مغلق. لمكالمة الصباح، اضبط منبّه الجهاز ثم افتح التطبيق."],
    ["The Arabic has not been checked by a native speaker yet.", "لم يراجع متحدث أصلي النص العربي بعد."],
  ],
  clear: ["Start again", "ابدأ من جديد"],
  cleared: ["Missions and ticks removed.", "تم حذف المهام والعلامات."],
  ringing: ["Jarvis is calling", "جارفيس يتصل"],
  machine: ["Jarvis is a computer program, not a person.", "جارفيس برنامج حاسوب وليس إنسانًا."],
  answer: ["Answer", "أجب"],
  notNow: ["Not now", "ليس الآن"],
  accept: ["Take this mission", "اقبل هذه المهمة"],
  hangUp: ["Hang up", "أنهِ المكالمة"],
  soundOn: ["Sound is on", "الصوت مفعّل"],
  soundOff: ["Sound is off", "الصوت مغلق"],
};

// Jarvis's five special lines, one for each moment.
export const LINES = {
  morning: ["All systems are ready, sir. Even the sleepy ones.", "كل الأنظمة جاهزة يا سيدي. حتى النعسانة منها."],
  mission: ["Mission accepted, sir. Pencils ready!", "قُبلت المهمة يا سيدي. جهّز الأقلام!"],
  step: ["Step complete, sir. My circuits are doing a happy dance.", "اكتملت الخطوة يا سيدي. دوائري ترقص فرحًا."],
  project: ["Project finished, sir! That deserves a robot high five.", "اكتمل المشروع يا سيدي! هذا يستحق تصفيقة كف من روبوت."],
  notNow: ["No problem, sir. I will guard your ideas from space pirates.", "لا مشكلة يا سيدي. سأحرس أفكارك من قراصنة الفضاء."],
};

// ask: what Jarvis says first. Each option is [button text, Jarvis's reply]. mission: what goes on the list.
export const CALLS = [
  { id: "hot-day",
    ask: ["Hello, sir! It is a very hot day in your pretend city. What should the screen show first?", "مرحبًا يا سيدي! اليوم شديد الحرارة في مدينتك الافتراضية. ماذا يجب أن تعرض الشاشة أولًا؟"],
    options: [
      [["Where to find shade and water", "أماكن الظل والماء"], ["Good thinking. You started with what people need.", "تفكير جيد. بدأت بما يحتاجه الناس."]],
      [["How much power is used", "كمية الكهرباء المستخدمة"], ["Interesting. Many air conditioners use a lot of power.", "مثير للاهتمام. كثرة المكيفات تستهلك كهرباء كثيرة."]]],
    mission: ["Draw the hot-day screen on paper. Make the most important thing the biggest.", "ارسم شاشة اليوم الحار على الورق. اجعل أهم شيء هو الأكبر."] },
  { id: "tester",
    ask: ["Hello, sir! Every app has a hidden problem. How shall we find one in yours?", "مرحبًا يا سيدي! في كل تطبيق مشكلة مخفية. كيف نجد واحدة في تطبيقك؟"],
    options: [
      [["Watch someone use it", "أراقب شخصًا يستخدمه"], ["That is what professional designers do.", "هذا ما يفعله المصممون المحترفون."]],
      [["Press every button", "أضغط كل الأزرار"], ["Testers do that too. Try pressing them in a strange order.", "المختبِرون يفعلون ذلك أيضًا. جرّب الضغط بترتيب غريب."]]],
    mission: ["Ask someone at home to try your app. Stay quiet, and write down where they get stuck.", "اطلب من شخص في البيت أن يجرّب تطبيقك. ابقَ صامتًا واكتب أين يتعثّر."] },
  { id: "weather",
    ask: ["Hello, sir! A forecast is a guess about tomorrow. How can we tell if it is a good guess?", "مرحبًا يا سيدي! توقعات الطقس تخمين عن الغد. كيف نعرف إن كان التخمين جيدًا؟"],
    options: [
      [["Check it the next day", "أتحقق في اليوم التالي"], ["Yes. That is how scientists test an idea.", "نعم. هكذا يختبر العلماء الأفكار."]],
      [["Compare two forecasts", "أقارن بين توقعين"], ["Clever. If they disagree, you have found a mystery.", "فكرة ذكية. إذا اختلفا فقد وجدت لغزًا."]]],
    mission: ["For 7 days, write tomorrow's forecast. Then write what really happened. Count how often it was right.", "لمدة 7 أيام، اكتب توقعات الغد ثم اكتب ما حدث فعلًا. احسب كم مرة كانت صحيحة."] },
  { id: "one-button",
    ask: ["Hello, sir! Imagine an app with only one button. Who is it for?", "مرحبًا يا سيدي! تخيّل تطبيقًا فيه زر واحد فقط. لمن هو؟"],
    options: [
      [["For grandparents", "للأجداد"], ["Lovely. Make the button big and the words clear.", "رائع. اجعل الزر كبيرًا والكلمات واضحة."]],
      [["For someone in a hurry", "لشخص مستعجل"], ["Then every second counts. What can you remove?", "إذن كل ثانية مهمة. ماذا يمكنك أن تحذف؟"]]],
    mission: ["Draw a one-button app. Write what happens before, during and after the tap.", "ارسم تطبيقًا بزر واحد. اكتب ماذا يحدث قبل الضغط وأثناءه وبعده."] },
  { id: "helper-rules",
    ask: ["Hello, sir! If Nexus had a real AI helper, what matters most?", "مرحبًا يا سيدي! لو كان لدى Nexus مساعد ذكاء اصطناعي حقيقي، فما الأهم؟"],
    options: [
      [["It tells the truth", "أن يقول الحقيقة"], ["Yes. A good helper can also say: I don't know.", "نعم. المساعد الجيد يستطيع أن يقول أيضًا: لا أعرف."]],
      [["It asks a person first", "أن يسأل إنسانًا أولًا"], ["Yes. People should make the important decisions.", "نعم. يجب أن يتخذ الناس القرارات المهمة."]]],
    mission: ["Write 10 questions a Nexus helper should answer, and 3 things it must always refuse.", "اكتب 10 أسئلة يجب أن يجيب عنها مساعد Nexus، و3 أشياء يجب أن يرفضها دائمًا."] },
  { id: "smaller",
    ask: ["Hello, sir! Your idea is big. How do we start small?", "مرحبًا يا سيدي! فكرتك كبيرة. كيف نبدأ بخطوة صغيرة؟"],
    options: [
      [["Build one screen", "أبني شاشة واحدة"], ["One finished screen beats ten unfinished ones.", "شاشة واحدة مكتملة أفضل من عشر غير مكتملة."]],
      [["Make a paper version", "أصنع نسخة ورقية"], ["Paper is fast, and mistakes are cheap.", "الورق سريع والأخطاء فيه سهلة الإصلاح."]]],
    mission: ["Pick one idea. Cross out everything it can live without. Build only what is left.", "اختر فكرة واحدة. اشطب كل ما يمكن الاستغناء عنه. ابنِ ما تبقى فقط."] },
];

// The project list. The first unfinished step is what Jarvis says in the morning.
export const PROJECTS = [
  { id: "nexus", name: ["Bring back Nexus", "إعادة Nexus"], steps: [
    ["Look for the Nexus file with a grown-up.", "ابحث عن ملف Nexus مع شخص كبير."],
    ["Draw the main Nexus screen from memory.", "ارسم شاشة Nexus الرئيسية من الذاكرة."],
    ["List the pages Nexus had. Circle the three most important.", "اكتب قائمة بصفحات Nexus، وضع دائرة حول أهم ثلاث."],
    ["Choose one thing to make even better this time.", "اختر شيئًا واحدًا لتجعله أفضل هذه المرة."]] },
  { id: "jarvis", name: ["Design Jarvis", "تصميم جارفيس"], steps: [
    ["Draw how Jarvis should look.", "ارسم كيف يجب أن يبدو جارفيس."],
    ["Choose your favourite Jarvis line. Then invent a funnier one.", "اختر جملة جارفيس المفضلة لديك، ثم ابتكر جملة أطرف."],
    ["Write three things Jarvis must never do.", "اكتب ثلاثة أشياء يجب ألا يفعلها جارفيس أبدًا."]] },
  { id: "new-app", name: ["A brand new app", "تطبيق جديد تمامًا"], steps: [
    ["Mix ideas below until one makes you smile.", "اخلط الأفكار في الأسفل حتى تجد فكرة تجعلك تبتسم."],
    ["Draw its first screen on paper.", "ارسم شاشته الأولى على الورق."],
    ["Show the drawing to someone and ask what they would tap.", "اعرض الرسم على شخص واسأله أين سيضغط."]] },
];

// One of these each morning.
export const SMALL = [
  { id: "small-button", mission: ["Find a button in your home. What could make it easier to use?", "ابحث عن زر في بيتك. ما الذي يجعل استخدامه أسهل؟"] },
  { id: "small-icon", mission: ["Draw an icon for rain without using a cloud.", "ارسم أيقونة للمطر من دون غيمة."] },
  { id: "small-ask", mission: ["Ask someone at home: what wastes your time every day?", "اسأل شخصًا في البيت: ما الذي يضيّع وقتك كل يوم؟"] },
  { id: "small-remove", mission: ["Think of an app you know. Which button would you remove, and why?", "فكّر في تطبيق تعرفه. أي زر ستحذف، ولماذا؟"] },
  { id: "small-name", mission: ["Invent three names for an app that helps people drink more water.", "ابتكر ثلاثة أسماء لتطبيق يساعد الناس على شرب المزيد من الماء."] },
  { id: "small-sign", mission: ["Find a confusing sign or label. Draw a clearer one.", "ابحث عن لافتة أو ملصق غير واضح، وارسم واحدًا أوضح."] },
  { id: "small-steps", mission: ["Write the steps for making a sandwich so a robot could follow them.", "اكتب خطوات إعداد شطيرة بحيث يستطيع روبوت اتباعها."] },
];

export const MIX = [
  [["An app for a whole city", "تطبيق لمدينة كاملة"], ["An app for grandparents", "تطبيق للأجداد"], ["An app for football players", "تطبيق للاعبي كرة القدم"], ["An app for new students", "تطبيق للطلاب الجدد"], ["An app for astronauts", "تطبيق لروّاد الفضاء"], ["An app for cats", "تطبيق للقطط"]],
  [["that saves water", "يوفّر الماء"], ["that finds lost things", "يعثر على الأشياء الضائعة"], ["that warns about very hot days", "ينبّه إلى الأيام الشديدة الحرارة"], ["that makes tidying up a contest", "يحوّل الترتيب إلى مسابقة"], ["that teaches a new word every day", "يعلّم كلمة جديدة كل يوم"], ["that remembers happy moments", "يحفظ اللحظات السعيدة"]],
  [["using only one big button", "بزر واحد كبير فقط"], ["without any words on the screen", "من دون أي كلمات على الشاشة"], ["in less than ten seconds", "في أقل من عشر ثوانٍ"], ["with a character that grows", "مع شخصية تكبر"], ["that two people use together", "ويستخدمه شخصان معًا"], ["using only sounds and colours", "بالأصوات والألوان فقط"]],
];

export const NEXUS = [
  [["What is Nexus?", "ما هو Nexus؟"], ["An idea for one screen that shows how a city is doing: traffic, water, power, weather and more.", "فكرة لشاشة واحدة تعرض حال المدينة: المرور والماء والكهرباء والطقس وغيرها."]],
  [["Can Nexus switch off a city's power?", "هل يستطيع Nexus إطفاء كهرباء مدينة؟"], ["No. It only shows information and advice. People make every decision.", "لا. يعرض المعلومات والنصائح فقط. الناس يتخذون كل القرارات."]],
  [["Is the data real?", "هل البيانات حقيقية؟"], ["The weather and air quality are real. The demo city is pretend. The strain forecast is a model that nobody has checked against real life yet.", "الطقس وجودة الهواء بيانات حقيقية. المدينة التجريبية افتراضية. أما توقع الضغط على الخدمات فهو نموذج لم يُقارن بالواقع بعد."]],
  [["What does the emergency button do?", "ماذا يفعل زر الطوارئ؟"], ["It pauses the demo, or Nexus itself. It never touches a real city.", "يوقف العرض التجريبي أو Nexus نفسه مؤقتًا. ولا يؤثر أبدًا في مدينة حقيقية."]],
  [["Is it ready for a real city?", "هل هو جاهز لمدينة حقيقية؟"], ["Not yet. It still needs an independent security test, a city's permission and more testing.", "ليس بعد. ما زال يحتاج إلى اختبار أمني مستقل وإذن من المدينة ومزيد من التجارب."]],
];
