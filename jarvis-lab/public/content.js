// Every word Jarvis says is in this file, so a parent can read and change all of it.
// Each text is [English, Arabic].

export const UI = {
  title: ["What will you build today?", "ماذا ستبني اليوم؟"],
  intro: ["Jarvis has a mission for you. Answer the call to hear it.", "لدى جارفيس مهمة لك. أجب عن المكالمة لتسمعها."],
  call: ["Call Jarvis", "اتصل بجارفيس"],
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
    ["Missions are remembered only in this browser. The button below removes them.", "تُحفظ المهام في هذا المتصفح فقط. الزر أدناه يحذفها."],
    ["The Arabic has not been checked by a native speaker yet.", "لم يراجع متحدث أصلي النص العربي بعد."],
  ],
  clear: ["Remove saved missions", "احذف المهام المحفوظة"],
  cleared: ["Missions removed.", "تم حذف المهام."],
  ringing: ["Jarvis is calling", "جارفيس يتصل"],
  machine: ["Jarvis is a computer program, not a person.", "جارفيس برنامج حاسوب وليس إنسانًا."],
  answer: ["Answer", "أجب"],
  notNow: ["Not now", "ليس الآن"],
  accept: ["Take this mission", "اقبل هذه المهمة"],
  hangUp: ["Hang up", "أنهِ المكالمة"],
  soundOn: ["Sound is on", "الصوت مفعّل"],
  soundOff: ["Sound is off", "الصوت مغلق"],
};

// ask: what Jarvis says first. Each option is [button text, Jarvis's reply]. mission: what goes on the list.
export const CALLS = [
  { id: "hot-day",
    ask: ["Hello, inventor! It is a very hot day in your pretend city. What should the screen show first?", "مرحبًا أيها المبتكر! اليوم شديد الحرارة في مدينتك الافتراضية. ماذا يجب أن تعرض الشاشة أولًا؟"],
    options: [
      [["Where to find shade and water", "أماكن الظل والماء"], ["Good thinking. You started with what people need.", "تفكير جيد. بدأت بما يحتاجه الناس."]],
      [["How much power is used", "كمية الكهرباء المستخدمة"], ["Interesting. Many air conditioners use a lot of power.", "مثير للاهتمام. كثرة المكيفات تستهلك كهرباء كثيرة."]]],
    mission: ["Draw the hot-day screen on paper. Make the most important thing the biggest.", "ارسم شاشة اليوم الحار على الورق. اجعل أهم شيء هو الأكبر."] },
  { id: "tester",
    ask: ["Hello, inventor! Every app has a hidden problem. How shall we find one in yours?", "مرحبًا أيها المبتكر! في كل تطبيق مشكلة مخفية. كيف نجد واحدة في تطبيقك؟"],
    options: [
      [["Watch someone use it", "أراقب شخصًا يستخدمه"], ["That is what professional designers do.", "هذا ما يفعله المصممون المحترفون."]],
      [["Press every button", "أضغط كل الأزرار"], ["Testers do that too. Try pressing them in a strange order.", "المختبِرون يفعلون ذلك أيضًا. جرّب الضغط بترتيب غريب."]]],
    mission: ["Ask someone at home to try your app. Stay quiet, and write down where they get stuck.", "اطلب من شخص في البيت أن يجرّب تطبيقك. ابقَ صامتًا واكتب أين يتعثّر."] },
  { id: "weather",
    ask: ["Hello, inventor! A forecast is a guess about tomorrow. How can we tell if it is a good guess?", "مرحبًا أيها المبتكر! توقعات الطقس تخمين عن الغد. كيف نعرف إن كان التخمين جيدًا؟"],
    options: [
      [["Check it the next day", "أتحقق في اليوم التالي"], ["Yes. That is how scientists test an idea.", "نعم. هكذا يختبر العلماء الأفكار."]],
      [["Compare two forecasts", "أقارن بين توقعين"], ["Clever. If they disagree, you have found a mystery.", "فكرة ذكية. إذا اختلفا فقد وجدت لغزًا."]]],
    mission: ["For 7 days, write tomorrow's forecast. Then write what really happened. Count how often it was right.", "لمدة 7 أيام، اكتب توقعات الغد ثم اكتب ما حدث فعلًا. احسب كم مرة كانت صحيحة."] },
  { id: "one-button",
    ask: ["Hello, inventor! Imagine an app with only one button. Who is it for?", "مرحبًا أيها المبتكر! تخيّل تطبيقًا فيه زر واحد فقط. لمن هو؟"],
    options: [
      [["For grandparents", "للأجداد"], ["Lovely. Make the button big and the words clear.", "رائع. اجعل الزر كبيرًا والكلمات واضحة."]],
      [["For someone in a hurry", "لشخص مستعجل"], ["Then every second counts. What can you remove?", "إذن كل ثانية مهمة. ماذا يمكنك أن تحذف؟"]]],
    mission: ["Draw a one-button app. Write what happens before, during and after the tap.", "ارسم تطبيقًا بزر واحد. اكتب ماذا يحدث قبل الضغط وأثناءه وبعده."] },
  { id: "helper-rules",
    ask: ["Hello, inventor! If Nexus had a real AI helper, what matters most?", "مرحبًا أيها المبتكر! لو كان لدى Nexus مساعد ذكاء اصطناعي حقيقي، فما الأهم؟"],
    options: [
      [["It tells the truth", "أن يقول الحقيقة"], ["Yes. A good helper can also say: I don't know.", "نعم. المساعد الجيد يستطيع أن يقول أيضًا: لا أعرف."]],
      [["It asks a person first", "أن يسأل إنسانًا أولًا"], ["Yes. People should make the important decisions.", "نعم. يجب أن يتخذ الناس القرارات المهمة."]]],
    mission: ["Write 10 questions a Nexus helper should answer, and 3 things it must always refuse.", "اكتب 10 أسئلة يجب أن يجيب عنها مساعد Nexus، و3 أشياء يجب أن يرفضها دائمًا."] },
  { id: "smaller",
    ask: ["Hello, inventor! Your idea is big. How do we start small?", "مرحبًا أيها المبتكر! فكرتك كبيرة. كيف نبدأ بخطوة صغيرة؟"],
    options: [
      [["Build one screen", "أبني شاشة واحدة"], ["One finished screen beats ten unfinished ones.", "شاشة واحدة مكتملة أفضل من عشر غير مكتملة."]],
      [["Make a paper version", "أصنع نسخة ورقية"], ["Paper is fast, and mistakes are cheap.", "الورق سريع والأخطاء فيه سهلة الإصلاح."]]],
    mission: ["Pick one idea. Cross out everything it can live without. Build only what is left.", "اختر فكرة واحدة. اشطب كل ما يمكن الاستغناء عنه. ابنِ ما تبقى فقط."] },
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
