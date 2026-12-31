import{bn as ve,rC as A,E as $,o as p,a as R,rD as $e,z as m,c as H,rE as ye,fn as r,rF as be,rG as _e,A as c,aU as ke,b as o,et as C,ap as L,q as M,a$ as xe,rH as Ee,b2 as Oe,rI as De,dQ as se,n as re,rJ as ne,rK as Ce,rL as Se,rM as _,rN as oe,rO as ie,rP as Te,rQ as I,rR as de,rS as Ne,fm as ze,rT as Ae,bw as Re,N as Q,rU as Me,rV as Pe,rW as He,rX as Le,rY as We,rZ as Ie,r_ as V,r$ as je,s0 as Be,s1 as Ge,eb as Fe,s2 as J,b8 as qe}from"./index-Ih1h_j1B.js";import"./sw-chip-choice-BBpxyNbC.js";import{l as z}from"./live-B1oFNbKi.js";import{T as Ue}from"./toast-controller-BPX0Tkjm.js";import"./sw-logo-art-PLtEZJxU.js";function Ke(e){return!!e&&e.can.grant===!0}const P=e=>String(e).padStart(2,"0");function Ye(e){return`${e.getFullYear()}-${P(e.getMonth()+1)}-${P(e.getDate())}T${P(e.getHours())}:${P(e.getMinutes())}`}function Qe(e,t){return t>0?Ye(new Date(e.getTime()+t*36e5)):""}function le(e){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e))return null;const t=new Date(e);return Number.isNaN(t.getTime())?null:ve(t)}function Ve(e,t,a,n,s){if(!t)return"person";if(n)return e.can_no_expiry?null:"expiry_required";const i=le(a);if(!i)return"expiry_required";const d=new Date(i).getTime();return d<=s.getTime()?"expiry_past":!e.can_no_expiry&&d>s.getTime()+e.max_hours*36e5?"expiry_too_long":null}var Je=Object.defineProperty,Ze=Object.getOwnPropertyDescriptor,E=(e,t,a,n)=>{for(var s=n>1?void 0:n?Ze(t,a):t,i=e.length-1,d;i>=0;i--)(d=e[i])&&(s=(n?d(t,a,s):d(s))||s);return n&&s&&Je(t,a,s),s};let v=class extends R{constructor(){super(...arguments),this.open=!1,this.view=null,this.person="",this.place="installation:*",this.expiry="",this.noExpiry=!1,this.revoking="",this.busy=!1,this.error=""}willUpdate(e){e.has("open")&&this.open&&this.load()}async load(e=!1){this.error="";try{this.view=await $e(),this.expiry=Qe(new Date,this.view.default_hours),this.noExpiry=this.view.default_hours===0&&this.view.can_no_expiry;const t=this.view.scopes[0];(!e||!this.view.scopes.some(a=>`${a.scope_type}:${a.scope_id}`===this.place))&&(this.place=t?`${t.scope_type}:${t.scope_id}`:"")}catch(t){this.error=m(t)}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}fail(e){const t=e instanceof H?`grErr_${e.code}`:"";this.error=ye.includes(t)?r(t):m(e)}async give(){if(!this.view)return;const e=this.place.indexOf(":");this.busy=!0,this.error="";try{await be(this.person,{scope_type:this.place.slice(0,e),scope_id:this.place.slice(e+1)},le(this.expiry),this.noExpiry),this.person="",this.dispatchEvent(new CustomEvent("notice",{detail:r("grGranted"),bubbles:!0,composed:!0})),await this.load(!0)}catch(t){this.fail(t)}finally{this.busy=!1}}async take(e){this.busy=!0,this.error="";try{await _e(e),this.revoking="",this.dispatchEvent(new CustomEvent("notice",{detail:r("grRevoked"),bubbles:!0,composed:!0})),await this.load(!0)}catch(t){this.fail(t)}finally{this.busy=!1}}render(){if(!this.open)return c;const e=this.view,t=e?Ve(e,this.person,this.expiry,this.noExpiry,new Date):"person";return o`<sw-drawer open modal heading=${r("grTitle")} @close=${()=>this.close()} data-dw-grants>
      ${e?o`<div class="form">
        <section>
          <ul class="lines" data-dw-grants-list>
            ${e.holders.length?e.holders.map(a=>o`<li data-dw-grant=${a.id}>
              <span><b>${a.name}</b> · ${a.scope_name}</span>
              <span>${a.expires_at?r("grUntil",{when:ke(a.expires_at)}):r("grNoExpiry")}</span>
              ${this.revoking===a.id?o`<sw-button size="sm" variant="danger" data-dw-grant-revoke-confirm ?disabled=${this.busy} @click=${()=>void this.take(a.id)}>${r("grRevokeConfirm")}</sw-button>`:o`<sw-button size="sm" variant="ghost" data-dw-grant-revoke @click=${()=>this.revoking=a.id}>${r("grRevoke")}</sw-button>`}
            </li>`):o`<li data-dw-grants-none><span>${r("grNone")}</span></li>`}
          </ul>
        </section>
        <section>
          <div class="field"><label for="dwg-person">${r("grPerson")}</label>
            <select id="dwg-person" data-dw-grant-person @change=${a=>this.person=a.target.value}>
              <option value="" .selected=${z(this.person==="")}>${r("grChoose")}</option>
              ${e.candidates.map(a=>o`<option value=${a.id} .selected=${z(a.id===this.person)}>${a.name}</option>`)}</select></div>
          ${e.scopes.length>1?o`<div class="field"><label for="dwg-place">${r("grPlace")}</label>
            <select id="dwg-place" data-dw-grant-place @change=${a=>this.place=a.target.value}>
              ${e.scopes.map(a=>o`<option value=${`${a.scope_type}:${a.scope_id}`} .selected=${z(`${a.scope_type}:${a.scope_id}`===this.place)}>${a.name}</option>`)}</select></div>`:c}
          <div class="field"><label for="dwg-expiry">${r("grExpiry")}</label>
            <input id="dwg-expiry" type="datetime-local" lang=${C()} data-dw-grant-expiry .value=${this.expiry} ?disabled=${this.noExpiry}
              @input=${a=>this.expiry=a.target.value}></div>
          ${e.can_no_expiry?o`<label class="occ"><sw-toggle size="sm" labelHidden in-label label=${r("grNoExpiry")} data-dw-grant-noexpiry .checked=${this.noExpiry}
            @change=${a=>this.noExpiry=L(a)}></sw-toggle> ${r("grNoExpiry")}</label>`:c}
        </section>
      </div>`:c}
      ${this.error?o`<div class="err" role="alert" data-dw-grants-error>${this.error}</div>`:c}
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.close()}>${r("cancel")}</sw-button>
        <sw-button variant="primary" data-dw-grant-add ?disabled=${this.busy||!e||t!==null} @click=${()=>void this.give()}>${r("grAdd")}</sw-button>
      </div>
    </sw-drawer>`}};v.styles=[A];E([$({type:Boolean})],v.prototype,"open",2);E([p()],v.prototype,"view",2);E([p()],v.prototype,"person",2);E([p()],v.prototype,"place",2);E([p()],v.prototype,"expiry",2);E([p()],v.prototype,"noExpiry",2);E([p()],v.prototype,"revoking",2);E([p()],v.prototype,"busy",2);E([p()],v.prototype,"error",2);v=E([M("door-emergency-grants")],v);const K={kind_event:["לפי אירוע","By event","حسب حدث","По событию"],evSection:["חלונות לפי אירוע","Event windows","نوافذ حسب الحدث","Окна по событию"],evNew:["כלל אירוע חדש","New event rule","قاعدة حدث جديدة","Новое правило по событию"],evEditorNew:["כלל אירוע חדש","New event rule","قاعدة حدث جديدة","Новое правило по событию"],evEditorEdit:["עריכת כלל אירוע","Edit event rule","تعديل قاعدة الحدث","Правка правила по событию"],evEmpty:["עוד לא הוגדרו כללי אירוע.","No event rules yet.","لم تُحدَّد قواعد حدث بعد.","Правил по событию пока нет."],src_label:["מקור האירוע","Event source","مصدر الحدث","Источник события"],src_ha_event:["אירוע חיצוני","External event","حدث خارجي","Внешнее событие"],src_arx_automation:["אוטומציה","Automation","أتمتة","Автоматизация"],src_arx_button:["כפתור במסך","Button on screen","زر على الشاشة","Кнопка на экране"],fAutomation:["מזהה האוטומציה","Automation id","معرّف الأتمتة","Идентификатор автоматизации"],fAutomationPh:["automation.entrance_button","automation.entrance_button","automation.entrance_button","automation.entrance_button"],fDurationMin:["משך החלון (דקות)","Window length (minutes)","مدة النافذة (دقائق)","Длительность окна (мин)"],fAllowedFrom:["מותר משעה","Allowed from","مسموح من","Разрешено с"],fAllowedTo:["עד שעה","Until","حتى","До"],fAllowedAll:["בכל שעה","Any hour","في أي ساعة","В любое время"],fAllowedLimit:["הגבלת שעות","Limit the hours","تحديد الساعات","Ограничить часы"],fMaxPerDay:["הפעלות ביום לדלת","Starts per door per day","مرات التشغيل لكل باب يوميًا","Запусков на дверь в день"],fCooldownMin:["המתנה בין הפעלות (דקות)","Wait between starts (minutes)","الانتظار بين مرات التشغيل (دقائق)","Пауза между запусками (мин)"],fRegenerate:["קוד חדש בשמירה","New code on save","رمز جديد عند الحفظ","Новый код при сохранении"],capDay:["תקרה ליום: {n}","Day cap: {n}","الحد اليومي: {n}","Лимит в день: {n}"],capStorm:["תקרת סערה: {n} בשעה","Storm cap: {n} per hour","حد العاصفة: {n} في الساعة","Лимит всплеска: {n} в час"],capQuiet:["שעות שקטות {from}–{to}","Quiet hours {from}–{to}","ساعات الهدوء {from}–{to}","Тихие часы {from}–{to}"],capCooldown:["המתנה {n} דק׳","Wait {n} min","انتظار {n} د","Пауза {n} мин"],capLength:["משך {n} דק׳","Length {n} min","المدة {n} د","Длина {n} мин"],capHours:["{from}–{to}","{from}–{to}","{from}–{to}","{from}–{to}"],errSource:["בחרו מקור לאירוע.","Choose an event source.","اختر مصدر الحدث.","Выберите источник события."],errAutomation:["הזינו מזהה אוטומציה בצורה automation.name","Enter an automation id like automation.name","أدخل معرّف أتمتة بالشكل automation.name","Введите идентификатор вида automation.name"],errDuration:["משך החלון חייב להיות בין דקה ל־{h} שעות.","The length must be between one minute and {h} h.","يجب أن تكون المدة بين دقيقة و{h} ساعات.","Длительность — от минуты до {h} ч."],errAllowed:["שעת הסיום חייבת להיות אחרי שעת ההתחלה.","The end must be after the start.","يجب أن تكون النهاية بعد البداية.","Конец должен быть позже начала."],errQuiet:["הטווח נוגע בשעות השקטות.","The range touches the quiet hours.","النطاق يلامس ساعات الهدوء.","Диапазон задевает тихие часы."],errCap:["מספר ההפעלות ליום: 1 עד {n}.","Starts per day: 1 to {n}.","مرات التشغيل يوميًا: من 1 إلى {n}.","Запусков в день: от 1 до {n}."],errCooldown:["ההמתנה: 0 עד 1440 דקות.","The wait: 0 to 1440 minutes.","الانتظار: من 0 إلى 1440 دقيقة.","Пауза: от 0 до 1440 мин."],arm_simulate:["מדומה","Simulated","محاكاة","Имитация"],arm_armed:["פעיל","Armed","مفعّل","Включено"],arm_unavailable:["הפעלה אמיתית אינה זמינה","Arming is not available","التفعيل الفعلي غير متاح","Боевой режим недоступен"],armBtn:["הפעלה אמיתית","Arm","تفعيل فعلي","Включить"],disarmBtn:["חזרה לסימולציה","Back to simulation","العودة إلى المحاكاة","Назад к имитации"],confirmArm:["הכלל יפתח דלתות באמת כשהאירוע יגיע. הפעולה נרשמת על שמך.","The rule will really open doors when the event arrives. This is recorded in your name.","ستفتح القاعدة الأبواب فعلًا عند وصول الحدث. يُسجَّل ذلك باسمك.","Правило будет реально открывать двери при событии. Запись — на ваше имя."],confirmDisarm:["הכלל יחזור לסימולציה: אירוע יירשם אבל דלת לא תיפתח.","The rule returns to simulation: events are logged, no door opens.","تعود القاعدة إلى المحاكاة: يُسجَّل الحدث ولا يُفتح باب.","Правило вернётся к имитации: события пишутся, двери не открываются."],armRefused:["ההפעלה האמיתית נדחתה: אין עדיין זהות אוטומציה מאומתת.","Arming was refused: there is no verified automation identity yet.","رُفض التفعيل: لا توجد هوية أتمتة موثّقة بعد.","Включение отклонено: проверенной учётной записи автоматизации пока нет."],tokenTitle:["קוד האירוע מוצג פעם אחת","The event code is shown once","يُعرض رمز الحدث مرة واحدة","Код события показывается один раз"],tokenCopy:["העתקה","Copy","نسخ","Копировать"],tokenCopied:["הועתק","Copied","تم النسخ","Скопировано"],tokenNew:["קוד חדש","New code","رمز جديد","Новый код"],tokenHas:["קיים קוד","Code set","الرمز موجود","Код задан"],confirmToken:["הקוד הקודם יפסיק לעבוד מיד והכלל יחזור לסימולציה.","The old code stops working at once and the rule returns to simulation.","يتوقف الرمز القديم فورًا وتعود القاعدة إلى المحاكاة.","Старый код перестанет работать сразу, правило вернётся к имитации."],logTitle:["הפעלות אחרונות","Recent starts","آخر مرات التشغيل","Последние запуски"],logEmpty:["עוד לא היו הפעלות.","No starts yet.","لا توجد تشغيلات بعد.","Запусков пока не было."],dec_started:["נפתח","Started","بدأ","Запущено"],dec_extended:["הוארך","Extended","مُدِّد","Продлено"],dec_simulated:["סימולציה","Simulated","محاكاة","Имитация"],dec_refused:["נדחה","Refused","مرفوض","Отклонено"],reason_storm:["יותר מדי הפעלות בשעה","Too many starts in an hour","تشغيلات كثيرة في الساعة","Слишком много запусков в час"],reason_exterior_not_allowed:["דלת חיצונית","Exterior door","باب خارجي","Наружная дверь"],reason_closed_day:["יום סגור","Closed day","يوم مغلق","Закрытый день"],reason_outside_hours:["מחוץ לשעות המותרות","Outside the allowed hours","خارج الساعات المسموحة","Вне разрешённых часов"],reason_too_long:["ארוך מהמותר","Longer than allowed","أطول من المسموح","Дольше разрешённого"],reason_crosses_midnight:["חוצה חצות","Crosses midnight","يتجاوز منتصف الليل","Пересекает полночь"],reason_ambiguous_time:["שעה לא חד־משמעית","Ambiguous time","وقت غير واضح","Неоднозначное время"],reason_quiet_hours:["שעות שקטות","Quiet hours","ساعات الهدوء","Тихие часы"],reason_relock_unconfirmed:["חזרה לרגיל טרם אושרה","Return to normal not confirmed","العودة إلى الوضع العادي لم تُؤكَّد","Возврат в обычный режим не подтверждён"],reason_emergency:["מצב חירום","Emergency","حالة طوارئ","Аварийный режим"],reason_paused:["הופסק ידנית","Paused by a person","أُوقف يدويًا","Остановлено вручную"],reason_inside_window:["כבר בחלון","Already in a window","داخل نافذة بالفعل","Уже в окне"],reason_overlaps_window:["חופף חלון","Overlaps a window","يتداخل مع نافذة","Пересекается с окном"],reason_already_covered:["כבר פתוח עד אז","Already open until then","مفتوح بالفعل حتى ذلك الحين","Уже открыто до этого времени"],reason_would_extend_running:["הארכת חלון שרץ כבויה","Extending a running window is off","تمديد نافذة جارية متوقف","Продление идущего окна выключено"],reason_extended_already:["כבר הוארך פעם","Already extended once","مُدِّد مرة بالفعل","Уже продлено один раз"],reason_would_extend:["היה מאריך","Would extend","كان سيمدّد","Продлило бы"],reason_daily_cap:["תקרה יומית","Day cap","الحد اليومي","Дневной лимит"],reason_rule_daily_cap:["תקרה יומית של הכלל","Rule day cap","الحد اليومي للقاعدة","Дневной лимит правила"],reason_cooldown:["בהמתנה","Cooling down","قيد الانتظار","Пауза"],reason_unknown_rule:["כלל לא מוכר","Unknown rule","قاعدة غير معروفة","Неизвестное правило"],reason_bad_token:["קוד שגוי","Wrong code","رمز خاطئ","Неверный код"],reason_item_changed:["האוטומציה השתנתה","The automation changed","تغيّرت الأتمتة","Автоматизация изменилась"],reason_authorising_actor_lost:["המאשר איבד הרשאה","The approver lost access","فقد المُعتمِد صلاحيته","У утвердившего пропал доступ"],reason_already_handled:["כבר טופל","Already handled","تمت معالجته","Уже обработано"],reason_other:["נדחה","Refused","مرفوض","Отклонено"],hlBtn:["חגים","Holidays","العطل","Праздники"],hlTitle:["חגים וימים מיוחדים","Holidays and special days","العطل والأيام الخاصة","Праздники и особые дни"],hlEmpty:["אין ימים מיוחדים ברשימה.","No special days in the list.","لا أيام خاصة في القائمة.","В списке нет особых дней."],hlGenerator:["רשימת החגים","Holiday list","قائمة العطل","Список праздников"],gen_israel:["חגי ישראל","Israeli holidays","الأعياد الإسرائيلية","Праздники Израиля"],gen_none:["ללא רשימה","No list","بلا قائمة","Без списка"],hlColDate:["תאריך","Date","التاريخ","Дата"],hlColName:["שם","Name","الاسم","Название"],hlColKind:["סוג היום","Day type","نوع اليوم","Тип дня"],hlColSource:["מקור","Source","المصدر","Источник"],dk_holiday:["חג","Holiday","عيد","Праздник"],dk_holiday_eve:["ערב חג","Holiday eve","ليلة العيد","Канун праздника"],dk_regular:["יום רגיל","Regular day","يوم عادي","Обычный день"],dk_closed:["סגור","Closed","مغلق","Закрыто"],hlSrcGenerated:["מהרשימה","From the list","من القائمة","Из списка"],hlSrcManual:["שונה ידנית","Changed by hand","عُدِّل يدويًا","Изменено вручную"],hlWas:["ברירת מחדל: {kind}","Default: {kind}","الافتراضي: {kind}","По умолчанию: {kind}"],hlReset:["שחזור ברירת מחדל","Restore default","استعادة الافتراضي","Вернуть по умолчанию"],hlRemove:["הסרה","Remove","إزالة","Убрать"],hlAdd:["הוספת יום","Add a day","إضافة يوم","Добавить день"],hlLabel:["שם היום","Day name","اسم اليوم","Название дня"],hlSave:["שמירה","Save","حفظ","Сохранить"],hlLoading:["טוען את רשימת החגים…","Loading the holiday list…","جارٍ تحميل قائمة العطل…","Загрузка списка праздников…"],hlLoadError:["לא ניתן לטעון את רשימת החגים","The holiday list could not be loaded","تعذّر تحميل قائمة العطل","Не удалось загрузить список праздников"],hlConfirm:["{date}: {kind}. השינוי משפיע על פתיחת דלתות בתאריך הזה.","{date}: {kind}. This changes when doors open on that date.","{date}: {kind}. هذا يغيّر موعد فتح الأبواب في هذا التاريخ.","{date}: {kind}. Это меняет открытие дверей в эту дату."],hlConfirmReset:["{date} יחזור לברירת המחדל של הרשימה.","{date} returns to the list default.","يعود {date} إلى الافتراضي في القائمة.","{date} вернётся к значению списка."],hlConfirmGenerator:["רשימת החגים תשתנה: {name}. זה משפיע על כל החלונות.","The holiday list changes: {name}. This affects every window.","ستتغير قائمة العطل: {name}. هذا يؤثر على كل النوافذ.","Список праздников изменится: {name}. Это влияет на все окна."],errHlDate:["בחרו תאריך.","Choose a date.","اختر تاريخًا.","Выберите дату."],ofBtn:["פתיחה לזמן קצוב","Open for hours","فتح لعدة ساعات","Открыть на часы"],ofTitle:["פתיחת דלת לזמן קצוב","Open a door for a set time","فتح باب لمدة محددة","Открыть дверь на заданное время"],ofDoor:["דלת","Door","الباب","Дверь"],ofHours:["שעות","Hours","ساعات","Часы"],ofHoursN:["{n} ש׳","{n} h","{n} س","{n} ч"],ofConfirm:["פתיחה ל־{n} שעות","Open for {n} h","فتح لمدة {n} ساعات","Открыть на {n} ч"],ofConfirmText:["{door} תוחזק פתוחה עד {end}, ואז תחזור למצב רגיל. הפעולה נרשמת על שמך.","{door} stays open until {end}, then returns to normal. This is recorded in your name.","يبقى {door} مفتوحًا حتى {end} ثم يعود إلى الوضع العادي. يُسجَّل ذلك باسمك.","{door} останется открытой до {end}, затем вернётся в обычный режим. Запись — на ваше имя."],ofStarted:["החלון נפתח עד {end}","Window open until {end}","النافذة مفتوحة حتى {end}","Окно открыто до {end}"],ofExtended:["החלון הוארך עד {end}","Window extended to {end}","مُدِّدت النافذة حتى {end}","Окно продлено до {end}"],ofNoDoors:["אין דלתות שמותר לך לנהל.","No doors you may manage.","لا أبواب يمكنك إدارتها.","Нет дверей, которыми вы можете управлять."]},Xe=Object.keys(K),et={he:0,en:1,ar:2,ru:3},F=["he","en","ar","ru"].reduce((e,t)=>(e[t]=Object.fromEntries(Xe.map(a=>[a,K[a][et[t]]])),e),{});function l(e,t,a=Ee()){const n=F[a][e]??F.he[e]??e;return xe(n,t)}function ce(e,t,a){return e in K?l(e,a):l(t,a)}Oe("i18n/door-windows-events",F,["ar","ru"]);function N(e,t){const a=De(e,t);return`${a.year}-${a.month}-${a.day}`}function q(e){const[t,a,n]=e.split("-").map(Number);return new Date(Date.UTC(t,a-1,n)).getUTCDay()}const W=/^([01]\d|2[0-3]):[0-5]\d$/;function k(e){return e==="24:00"?1440:Number(e.slice(0,2))*60+Number(e.slice(3,5))}const tt={prepared:"off",planned:"off",armed:"acc",starting:"acc",active:"ok",not_started:"warn",ending:"acc",relock_unconfirmed:"err",closed_confirmed:"off",cancelled:"off",superseded:"err",elapsed:"off"},pe={draft:"off",enabled:"ok",paused:"warn",retired:"off"},ue=["starting","active","not_started","ending"];function at(e){return e.filter(t=>t.state==="relock_unconfirmed").sort((t,a)=>t.end_at<a.end_at?-1:1)}function st(e,t){return!!t?.cancel&&ue.includes(e.state)&&e.state!=="ending"}function rt(e,t,a){const n=e.filter(d=>d.state!=="cancelled"&&(d.end_at>=a||d.state==="relock_unconfirmed"||ue.includes(d.state))),s=new Map;for(const d of n)s.set(d.door,[...s.get(d.door)??[],d]);const i=new Map(t.map(d=>[d.key,d]));return[...s.entries()].map(([d,u])=>({door:i.get(d)??{key:d,label:u[0]?.label??d},items:u.sort((T,S)=>T.start_at<S.start_at?-1:1)})).sort((d,u)=>d.door.label.localeCompare(u.door.label,"he"))}function nt(e){if(e.kind==="once"){const a=new Map;for(const n of e.periods)a.set(n.on_date??"",[...a.get(n.on_date??"")??[],`${n.start}–${n.end}`]);return[...a.entries()].sort().map(([n,s])=>({days:[],date:n,hours:s.sort().join(", ")}))}const t=new Map;for(const a of e.periods){const n=`${a.start}–${a.end}`;t.set(n,[...t.get(n)??[],a.weekday??0])}return[...t.entries()].map(([a,n])=>({days:[...new Set(n)].sort(),date:null,hours:a})).sort((a,n)=>a.hours<n.hours?-1:1)}function ot(e){const t=[];for(const a of[...e].sort((n,s)=>n-s)){const n=t[t.length-1];n&&a===n[1]+1?n[1]=a:t.push([a,a])}return t}function he(e){return{id:null,revision:null,name:"",kind:"weekly",calendar:"skip_holidays",notes:"",doors:new Set,days:new Set([0,1,2,3,4]),ranges:[{start:"08:00",end:"11:00"}],perDay:null,date:e}}function it(e,t){const a=he(t);if(a.id=e.id,a.revision=e.revision,a.name=e.name,a.kind=e.kind,a.calendar=e.calendar_policy,a.notes=e.notes,a.doors=new Set(e.doors.map(d=>d.key)),e.kind==="once")return a.date=e.periods[0]?.on_date??t,a.ranges=e.periods.map(d=>({start:d.start,end:d.end})),a;const n=new Map;for(const d of e.periods)n.set(d.weekday??0,[...n.get(d.weekday??0)??[],{start:d.start,end:d.end}]);const s=d=>d.map(u=>`${u.start}-${u.end}`).sort().join("|"),i=new Set([...n.values()].map(s));return a.days=new Set(n.keys()),i.size<=1?(a.ranges=[...n.values()][0]?.map(d=>({...d}))??[],a.perDay=null):(a.perDay=n,a.ranges=[]),a}function dt(e,t){if(!e.name.trim())return{key:"errName"};if(!e.doors.size)return{key:"errDoors"};if(e.kind==="weekly"&&!e.perDay&&!e.days.size)return{key:"errDays"};if(e.kind==="once"&&!/^\d{4}-\d{2}-\d{2}$/.test(e.date))return{key:"errDate"};const a=e.perDay?[...e.perDay.values()].flat():e.ranges;if(!a.length)return{key:"errPeriods"};for(const n of a){if(!W.test(n.start)||!(W.test(n.end)||n.end==="24:00")||k(n.end)<=k(n.start))return{key:"errOrder"};if(k(n.end)-k(n.start)>t*60)return{key:"errLong",vars:{h:t}}}return null}function Z(e,t){const a=[...e.doors].map(s=>{const i=s.lastIndexOf(":");return{station_id:s.slice(0,i),relay:Number(s.slice(i+1))}});let n;return e.kind==="once"?n=e.ranges.map(s=>({on_date:e.date,start:s.start,end:s.end})):e.perDay?n=[...e.perDay.entries()].sort((s,i)=>s[0]-i[0]).flatMap(([s,i])=>i.map(d=>({weekday:s,start:d.start,end:d.end}))):n=[...e.days].sort((s,i)=>s-i).flatMap(s=>e.ranges.map(i=>({weekday:s,start:i.start,end:i.end}))),{name:e.name.trim(),kind:e.kind,calendar_policy:e.calendar,notes:e.notes.trim(),doors:a,periods:n,...e.revision!==null?{revision:e.revision}:{},enable:t}}function j(e){return!!e&&(e.state==="applying"||e.state==="in_effect"||e.state==="in_effect_partial"||e.state==="releasing")}function lt(e,t){return t===403||t===404?null:e}const ct=20,pt=1,fe=["ha_event","arx_automation"],ut=/^automation\.[a-z0-9_]{1,80}$/;function U(e){const t=(a,n)=>/^\d+$/.test(e[a]??"")?Number(e[a]):n;return{maxHours:t("max_hours",4),maxPerDay:t("max_per_day_per_door",3),quiet:[e.quiet_from??"22:00",e.quiet_to??"06:00"]}}function me(){return{id:null,revision:null,name:"",source:"ha_event",doors:new Set,durationMin:"60",limitHours:!1,from:"08:00",to:"18:00",maxPerDay:"1",cooldownMin:"15",automationId:"",regenerate:!1,calendar:"skip_holidays"}}function ht(e){const t=me(),a=e.trigger;return t.id=e.id,t.revision=e.revision,t.name=e.name,t.doors=new Set(e.doors.map(n=>n.key)),t.calendar=e.calendar_policy,a&&(t.source=a.source,t.durationMin=String(Math.round(a.duration_s/60)),t.limitHours=!!(a.allowed_from&&a.allowed_to),t.from=a.allowed_from??t.from,t.to=a.allowed_to??t.to,t.maxPerDay=String(a.max_per_day),t.cooldownMin=String(Math.round(a.cooldown_s/60)),t.automationId=a.automation_id??""),t}const ft=(e,t,a)=>{const n=k(a[0]),s=k(a[1]);return n===s?!1:(n<s?[[n,s]]:[[n,1440],[0,s]]).some(([d,u])=>k(e)<u&&d<k(t))},B=e=>/^\d+$/.test(e.trim())?Number(e.trim()):null;function mt(e,t){if(!e.name.trim())return{scope:"dwt",key:"errName"};if(!e.doors.size)return{scope:"dwt",key:"errDoors"};if(!fe.includes(e.source))return{scope:"dwe",key:"errSource"};if(e.source==="arx_automation"&&!ut.test(e.automationId.trim()))return{scope:"dwe",key:"errAutomation"};const a=B(e.durationMin);if(a===null||a<pt||a>t.maxHours*60)return{scope:"dwe",key:"errDuration",vars:{h:t.maxHours}};if(e.limitHours){if(!W.test(e.from)||!(W.test(e.to)||e.to==="24:00")||k(e.to)<=k(e.from))return{scope:"dwe",key:"errAllowed"};if(ft(e.from,e.to,t.quiet))return{scope:"dwe",key:"errQuiet"}}const n=B(e.maxPerDay);if(n===null||n<1||n>t.maxPerDay)return{scope:"dwe",key:"errCap",vars:{n:t.maxPerDay}};const s=B(e.cooldownMin);return s===null||s>1440?{scope:"dwe",key:"errCooldown"}:null}function wt(e,t){const a=[...e.doors].map(n=>{const s=n.lastIndexOf(":");return{station_id:n.slice(0,s),relay:Number(n.slice(s+1))}});return{name:e.name.trim(),kind:"event",calendar_policy:e.calendar,notes:"",doors:a,periods:[],trigger:{source:e.source,duration_s:Number(e.durationMin.trim())*60,allowed_from:e.limitHours?e.from:null,allowed_to:e.limitHours?e.to:null,max_per_day:Number(e.maxPerDay.trim()),cooldown_s:Number(e.cooldownMin.trim())*60,automation_id:e.source==="arx_automation"?e.automationId.trim():null,...e.id&&e.source==="ha_event"&&e.regenerate?{regenerate_token:!0}:{}},...e.revision!==null?{revision:e.revision}:{},enable:t}}function gt(e,t,a){const n=e.arm_state==="armed",s=e.can_arm&&a!==!1;return{state:n?"arm_armed":"arm_simulate",tone:n?"ok":"warn",unavailable:!n&&!s,action:t?n?"disarm":s?"arm":null:null}}function X(e){return e.filter(t=>t.kind==="event"&&!!t.trigger)}function vt(e){return[{key:"capLength",vars:{n:Math.round(e.duration_s/60)}},...e.allowed_from&&e.allowed_to?[{key:"capHours",vars:{from:e.allowed_from,to:e.allowed_to}}]:[],{key:"capDay",vars:{n:e.max_per_day}},{key:"capCooldown",vars:{n:Math.round(e.cooldown_s/60)}}]}const $t={started:"ok",extended:"ok",simulated:"warn",refused:"err"},we=e=>`reason_${e??"other"}`,ee=["holiday","holiday_eve","regular","closed"],yt={holiday:"acc",holiday_eve:"acc",regular:"off",closed:"warn"};function bt(e,t){const a=new Map;for(const n of[...e].filter(s=>s.date>=t).sort((s,i)=>s.date<i.date?-1:1))a.set(n.date.slice(0,7),[...a.get(n.date.slice(0,7))??[],n]);return[...a.entries()].map(([n,s])=>({month:n,rows:s}))}const _t=e=>e.source==="manual";function te(e){return e?.generated_kind||e?.source==="generated"?[...ee]:ee.filter(t=>t!=="regular")}const kt=e=>/^\d{4}-\d{2}-\d{2}$/.test(e)&&new Date(`${e}T00:00:00Z`).toISOString().slice(0,10)===e;function xt(e){return Array.from({length:Math.max(1,Math.min(12,e))},(t,a)=>a+1)}function G(e){const t=e.settings.exterior_allowed==="true";return e.enabled?e.doors.filter(a=>a.manage&&(t||!a.exterior)):[]}function ae(e,t){return new Date(Math.ceil(Date.parse(e)/6e4)*6e4+t*36e5).toISOString()}function Et(e){const a=e?.body?.details?.reason;return typeof a=="string"?a:null}const Y=re`
  :host { display: block; }
  section { display: grid; gap: 10px; }
  p { overflow-wrap: anywhere; }
  h2 { margin: 0; font-size: var(--sw-fs-lg); font-weight: 700; color: var(--sw-text); }
  .head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
  .card { display: grid; gap: 10px; padding: 14px; border-radius: var(--sw-r-lg); background: var(--sw-surface); border: 1px solid var(--sw-border); min-inline-size: 0; }
  .card .top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
  .card .top b { font-size: var(--sw-fs-md); overflow-wrap: anywhere; }
  .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  .acts { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .form { display: grid; gap: 14px; }
  .field { display: grid; gap: 6px; }
  .field > label, .field > .lbl { font-size: var(--sw-fs-sm); font-weight: 600; color: var(--sw-text-2); }
  .row2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(9em, 1fr)); gap: 10px; }
  input[type='text'], input[type='date'], input[type='time'], select {
    font: inherit; padding: 8px 10px; border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text);
    min-inline-size: 0; inline-size: 100%; box-sizing: border-box;
  }
  input[inputmode='numeric'], input.code, input[type='time'], input[type='date'] { direction: ltr; text-align: start; }
  /* CR-CMP2-SEGMENTED-C-2450: the single choices (rule source, generator, hours) are sw-chip-choice - the chip look lives there */
  .doors { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; max-block-size: 260px; overflow: auto; padding: 4px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); }
  .doors label, label.chk { display: flex; gap: 8px; align-items: center; padding: 4px 6px; border-radius: var(--sw-r-sm); }
  .doors label, .doors .st, label.chk { min-inline-size: 0; overflow-wrap: anywhere; }
  .doors .st { font-size: var(--sw-fs-xs); color: var(--sw-text-3); padding: 6px 6px 0; }
  ${se}
  .footer { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
  pre.snippet {
    margin: 0; padding: 10px 12px; border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text); direction: ltr; text-align: start;
    font-family: var(--sw-font-mono, ui-monospace, monospace); font-size: var(--sw-fs-sm); white-space: pre-wrap; overflow-wrap: anywhere; user-select: all;
  }
  .num { direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
  @media (max-width: 767px) and (pointer: coarse) {
    input[type='text'], input[type='date'], input[type='time'], select { min-block-size: 44px; }
    .doors label, label.chk { min-block-size: 44px; }
    input[type='checkbox'], input[type='radio'] { inline-size: 22px; block-size: 22px; }
  }
`;var Ot=Object.defineProperty,Dt=Object.getOwnPropertyDescriptor,O=(e,t,a,n)=>{for(var s=n>1?void 0:n?Dt(t,a):t,i=e.length-1,d;i>=0;i--)(d=e[i])&&(s=(n?d(t,a,s):d(s))||s);return n&&s&&Ot(t,a,s),s};let x=class extends R{constructor(){super(...arguments),this.data=null,this.draft=null,this.draftError="",this.busy=!1,this.confirm=null,this.secret=null,this.copied=!1}tell(e){this.dispatchEvent(new CustomEvent("notice",{detail:e,bubbles:!0,composed:!0}))}changed(){this.dispatchEvent(new CustomEvent("changed",{bubbles:!0,composed:!0}))}async run(e){this.busy=!0;try{await e.run(),this.confirm=null,this.tell(r("done")),this.changed()}catch(t){this.confirm=null,this.tell(t instanceof H&&t.code==="automation_actor_unavailable"?l("armRefused"):`${r("failed")}: ${m(t)}`)}finally{this.busy=!1}}ask(e){this.confirm={title:r("confirmTitle"),...e}}askRule(e,t){const a={enable:"confirmEnable",pause:"confirmPause",retire:"confirmRetire"};this.ask({text:r(a[t]),btn:r(t),danger:t==="retire",run:()=>ne(e.id,t)})}askArm(e,t){this.ask({text:l(t?"confirmArm":"confirmDisarm"),btn:l(t?"armBtn":"disarmBtn"),danger:t,run:()=>Ce(e.id,t)})}askToken(e){this.ask({text:l("confirmToken"),btn:l("tokenNew"),run:async()=>{const t=await Se(e.id);this.secret={name:e.name,token:t.token,snippet:t.snippet}}})}openEditor(e){this.draft=e?ht(e):me(),this.draftError=""}patch(e){if(!this.draft)return;const t={...this.draft,doors:new Set(this.draft.doors)};e(t),this.draft=t,this.draftError=""}problem(){if(!this.draft||!this.data)return"";const e=mt(this.draft,U(this.data.settings));return e?e.scope==="dwe"?l(e.key,e.vars):r(e.key,e.vars):""}save(e){const t=this.problem();if(t||!this.draft){this.draftError=t;return}const a=this.draft,n=async()=>{const s=wt(a,e),i=a.id?await oe(a.id,s):await ie(s);this.draft=null,i.token&&(this.secret={name:a.name.trim(),token:i.token,snippet:i.snippet??""})};e?this.ask({text:r("confirmEnable"),btn:r("saveEnable"),run:n}):this.run({title:"",text:"",btn:"",run:n})}async copy(e){try{await navigator.clipboard.writeText(e),this.copied=!0,window.setTimeout(()=>this.copied=!1,2e3)}catch{this.copied=!1}}logWhen(e){const t=this.data?.doors.find(n=>n.key===e.door)?.zone??"Asia/Jerusalem",a=N(e.at,t);return`${a.slice(8,10)}.${a.slice(5,7)} ${_(e.at,t)}`}render(){const e=this.data;if(!e)return c;const t=X(e.rules);return!t.length&&!e.can.manage&&!(e.triggers??[]).length?c:o`<section data-dw-events>
      <div class="head"><h2>${l("evSection")}</h2>
        <div class="acts">
          <span class="chip num" data-dw-storm>${l("capStorm",{n:ct})}</span>
          ${e.settings.max_per_day_per_door?o`<span class="chip num">${l("capDay",{n:e.settings.max_per_day_per_door})}</span>`:c}
          ${e.settings.quiet_from?o`<span class="chip num">${l("capQuiet",{from:e.settings.quiet_from,to:e.settings.quiet_to})}</span>`:c}
          ${e.can.manage?o`<sw-button size="sm" variant="secondary" icon="plus" data-dw-new-event @click=${()=>this.openEditor()}>${l("evNew")}</sw-button>`:c}
        </div></div>
      ${t.length?t.map(a=>this.renderCard(a)):o`<div class="muted" data-dw-events-empty>${l("evEmpty")}</div>`}
      ${this.renderLog()}
      ${this.renderEditor()}
      ${this.draft?c:this.renderConfirm()}
      ${this.renderSecret()}
    </section>`}renderCard(e){const t=e.trigger,a=gt(t,!!e.manageable,this.data.automation_actor);return o`<div class="card" data-dw-event-rule=${e.id} data-dw-rule-state=${e.state} data-dw-arm=${t.arm_state} data-dw-source=${t.source}>
      <div class="top"><b>${e.name}</b>
        <div class="chips">
          <span class="chip" data-tone=${pe[e.state]}>${r(`rs_${e.state}`)}</span>
          <span class="chip" data-tone=${a.tone} data-dw-arm-chip>${l(a.state)}</span>
          ${a.unavailable?o`<span class="chip" data-tone="off" data-dw-arm-unavailable>${l("arm_unavailable")}</span>`:c}
        </div></div>
      <div class="chips"><span class="chip" data-tone="acc">${l(`src_${t.source}`)}</span>
        ${t.source==="arx_automation"&&t.automation_id?o`<span class="chip num">${t.automation_id}</span>`:c}
        ${t.source==="ha_event"&&t.has_token?o`<span class="chip">${l("tokenHas")}</span>`:c}
        ${e.doors.filter(n=>n.visible).map(n=>o`<span class="chip">${n.label}</span>`)}</div>
      <div class="chips">${vt(t).map(n=>o`<span class="chip num">${l(n.key,n.vars)}</span>`)}</div>
      ${e.manageable?o`<div class="acts">
        <sw-button size="sm" variant="ghost" icon="edit" data-dw-edit @click=${()=>this.openEditor(e)}>${r("edit")}</sw-button>
        ${e.state==="enabled"?o`<sw-button size="sm" variant="ghost" icon="pause" data-dw-pause @click=${()=>this.askRule(e,"pause")}>${r("pause")}</sw-button>`:o`<sw-button size="sm" variant="secondary" icon="play" data-dw-enable @click=${()=>this.askRule(e,"enable")}>${r("enable")}</sw-button>`}
        ${a.action==="arm"?o`<sw-button size="sm" variant="secondary" icon="bolt" data-dw-arm @click=${()=>this.askArm(e,!0)}>${l("armBtn")}</sw-button>`:c}
        ${a.action==="disarm"?o`<sw-button size="sm" variant="secondary" data-dw-disarm @click=${()=>this.askArm(e,!1)}>${l("disarmBtn")}</sw-button>`:c}
        ${t.source==="ha_event"?o`<sw-button size="sm" variant="ghost" icon="link" data-dw-token @click=${()=>this.askToken(e)}>${l("tokenNew")}</sw-button>`:c}
        <sw-button size="sm" variant="ghost" icon="trash" data-dw-retire @click=${()=>this.askRule(e,"retire")}>${r("retire")}</sw-button>
      </div>`:c}
    </div>`}renderLog(){const e=this.data.triggers??[];if(!e.length&&!X(this.data.rules).length)return c;const t=a=>this.data.doors.find(n=>n.key===a)?.label??a;return o`<div class="card" data-dw-trigger-log><b>${l("logTitle")}</b>
      ${e.length?o`<ul class="lines">${e.map(a=>o`<li data-dw-log=${a.decision}>
        <span>${t(a.door)} <span class="muted num">${this.logWhen(a)}</span></span>
        <span class="chips"><span class="chip">${l(`src_${a.source}`)}</span>
          <span class="chip" data-tone=${$t[a.decision]}>${l(`dec_${a.decision}`)}</span>
          ${a.reason?o`<span class="chip" data-tone="off">${ce(we(a.reason),"reason_other")}</span>`:c}</span>
      </li>`)}</ul>`:o`<div class="muted">${l("logEmpty")}</div>`}
    </div>`}renderEditor(){const e=this.draft;if(!e||!this.data)return c;const t=U(this.data.settings),a=this.data.settings.exterior_allowed==="true",n=this.data.doors.filter(d=>d.manage&&(a||!d.exterior)),s=[...new Set(n.map(d=>d.station_name))],i=(d,u,T)=>o`<input id=${d} type="text" inputmode="numeric"
      data-dw-field=${d} .value=${u} @input=${S=>this.patch(ge=>T(ge,S.target.value))}>`;return o`<sw-drawer open modal heading=${e.id?l("evEditorEdit"):l("evEditorNew")} @close=${()=>this.draft=null}>
      <div class="form" data-dw-event-editor>
        <div class="field"><label for="dwe-name">${r("fName")}</label>
          <input id="dwe-name" type="text" maxlength="60" .value=${e.name} @input=${d=>this.patch(u=>u.name=d.target.value)}></div>
        <div class="field"><span class="lbl">${l("src_label")}</span><sw-chip-choice label=${l("src_label")} value=${e.source} @change=${d=>this.patch(u=>u.source=d.detail.value)}
          .options=${fe.map(d=>({value:d,label:l(`src_${d}`),attrs:{"data-dw-source-pick":d}}))}></sw-chip-choice></div>
        ${e.source==="arx_automation"?o`<div class="field"><label for="dwe-auto">${l("fAutomation")}</label>
          <input id="dwe-auto" class="code" type="text" maxlength="90" placeholder=${l("fAutomationPh")} .value=${e.automationId}
            @input=${d=>this.patch(u=>u.automationId=d.target.value)}></div>`:c}
        <div class="field"><span class="lbl">${r("fDoors")}</span>
          <div class="doors" data-dw-doors>${s.map(d=>o`${d?o`<div class="st">${d}</div>`:c}
            ${n.filter(u=>u.station_name===d).map(u=>o`<label><input type="checkbox" data-dw-door=${u.key} .checked=${e.doors.has(u.key)}
              @change=${T=>this.patch(S=>T.target.checked?S.doors.add(u.key):S.doors.delete(u.key))}>${u.name}</label>`)}`)}</div></div>
        <div class="row2">
          <div class="field"><label for="dwe-dur">${l("fDurationMin")}</label>${i("dwe-dur",e.durationMin,(d,u)=>d.durationMin=u)}</div>
          <div class="field"><label for="dwe-cap">${l("fMaxPerDay")}</label>${i("dwe-cap",e.maxPerDay,(d,u)=>d.maxPerDay=u)}</div>
          <div class="field"><label for="dwe-cool">${l("fCooldownMin")}</label>${i("dwe-cool",e.cooldownMin,(d,u)=>d.cooldownMin=u)}</div>
        </div>
        <div class="field"><label class="chk"><sw-toggle size="sm" labelHidden in-label label=${l("fAllowedLimit")} data-dw-limit .checked=${e.limitHours}
            @change=${d=>this.patch(u=>u.limitHours=L(d))}></sw-toggle>${l("fAllowedLimit")}</label>
          ${e.limitHours?o`<div class="row2">
            <label class="muted">${l("fAllowedFrom")} <input type="time" lang=${C()} step="900" .value=${e.from} @change=${d=>this.patch(u=>u.from=d.target.value)}></label>
            <label class="muted">${l("fAllowedTo")} <input type="time" lang=${C()} step="900" .value=${e.to==="24:00"?"23:59":e.to} @change=${d=>this.patch(u=>u.to=d.target.value)}></label>
          </div>`:o`<span class="muted">${l("fAllowedAll")}</span>`}
          <span class="chip num">${l("capQuiet",{from:t.quiet[0],to:t.quiet[1]})}</span></div>
        ${e.id&&e.source==="ha_event"?o`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${l("fRegenerate")} data-dw-regenerate .checked=${e.regenerate}
            @change=${d=>this.patch(u=>u.regenerate=L(d))}></sw-toggle>${l("fRegenerate")}</label>`:c}
        ${this.draftError?o`<div class="err" role="alert" data-dw-error>${this.draftError}</div>`:c}
      </div>
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.draft=null}>${r("cancel")}</sw-button>
        <sw-button variant="secondary" data-dw-save-draft ?disabled=${this.busy} @click=${()=>this.save(!1)}>${r("saveDraft")}</sw-button>
        <sw-button variant="primary" data-dw-save-enable ?disabled=${this.busy} @click=${()=>this.save(!0)}>${r("saveEnable")}</sw-button>
      </div>
      ${this.renderConfirm()}
    </sw-drawer>`}renderConfirm(){const e=this.confirm;return e?o`<sw-dialog open heading=${e.title} @close=${()=>this.confirm=null} data-dw-confirm>
      <p>${e.text}</p>
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.confirm=null}>${r("cancel")}</sw-button>
        <sw-button variant=${e.danger?"danger":"primary"} data-dw-confirm-btn ?disabled=${this.busy} @click=${()=>void this.run(e)}>${e.btn}</sw-button>
      </div>
    </sw-dialog>`:c}renderSecret(){const e=this.secret;return e?o`<sw-dialog open heading=${l("tokenTitle")} subheading=${e.name} @close=${()=>this.secret=null} data-dw-secret>
      <pre class="snippet" data-dw-snippet>${e.snippet||e.token}</pre>
      <div slot="footer" class="footer">
        <sw-button variant="secondary" icon="copy" data-dw-copy @click=${()=>void this.copy(e.snippet||e.token)}>${this.copied?l("tokenCopied"):l("tokenCopy")}</sw-button>
        <sw-button variant="primary" @click=${()=>this.secret=null}>${r("close")}</sw-button>
      </div>
    </sw-dialog>`:c}};x.styles=[A,Y];O([$({attribute:!1})],x.prototype,"data",2);O([p()],x.prototype,"draft",2);O([p()],x.prototype,"draftError",2);O([p()],x.prototype,"busy",2);O([p()],x.prototype,"confirm",2);O([p()],x.prototype,"secret",2);O([p()],x.prototype,"copied",2);x=O([M("door-event-rules")],x);var Ct=Object.defineProperty,St=Object.getOwnPropertyDescriptor,y=(e,t,a,n)=>{for(var s=n>1?void 0:n?St(t,a):t,i=e.length-1,d;i>=0;i--)(d=e[i])&&(s=(n?d(t,a,s):d(s))||s);return n&&s&&Ct(t,a,s),s};const Tt=["israel","none"];let w=class extends R{constructor(){super(...arguments),this.open=!1,this.canManage=!1,this.canConfigure=!1,this.today="",this.cal=null,this.error="",this.busy=!1,this.pending=null,this.formError="",this.add={date:"",kind:"holiday",label:""},this.kindWord=e=>l(`dk_${e}`)}willUpdate(e){e.has("open")&&this.open&&this.load()}async load(){this.error="";try{this.cal=await Te()}catch(e){this.error=m(e)}finally{}}tell(e){this.dispatchEvent(new CustomEvent("notice",{detail:e,bubbles:!0,composed:!0}))}close(){this.pending=null,this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}dateWord(e){return`${r(`wd${q(e)}`)} ${e.slice(8,10)}.${e.slice(5,7)}.${e.slice(0,4)}`}askKind(e,t){this.pending={text:l("hlConfirm",{date:this.dateWord(e.date),kind:this.kindWord(t)}),run:()=>I(e.date,t,e.name_he)}}askReset(e){this.pending={text:l("hlConfirmReset",{date:this.dateWord(e.date)}),run:()=>I(e.date,"none")}}askGenerator(e){this.pending={text:l("hlConfirmGenerator",{name:l(`gen_${e}`)}),run:()=>de({"doors.windows.calendar_generator":e})}}askAdd(){if(!kt(this.add.date)){this.formError=l("errHlDate");return}this.formError="";const{date:e,kind:t,label:a}=this.add;this.pending={text:l("hlConfirm",{date:this.dateWord(e),kind:this.kindWord(t)}),run:async()=>{await I(e,t,a.trim()),this.add={date:"",kind:"holiday",label:""}}}}async confirm(){const e=this.pending;if(e){this.busy=!0;try{await e.run(),this.pending=null,this.tell(r("done")),await this.load(),this.dispatchEvent(new CustomEvent("changed",{bubbles:!0,composed:!0}))}catch(t){this.pending=null,this.tell(`${r("failed")}: ${m(t)}`)}finally{this.busy=!1}}}render(){return this.open?o`<sw-drawer open heading=${l("hlTitle")} @close=${()=>this.close()}>
      <div class="form" data-dw-holidays>
        ${this.error?o`<sw-state-panel quiet state="error" heading=${l("hlLoadError")} actionLabel=${r("retry")} data-dw-panel="error" @action=${()=>void this.load()}></sw-state-panel>`:this.cal?this.renderBody():o`<sw-state-panel quiet state="loading" heading=${l("hlLoading")} data-dw-panel="loading"></sw-state-panel>`}
      </div>
      ${this.renderPending()}
    </sw-drawer>`:c}renderBody(){const e=this.cal,t=bt(e.holidays,this.today||e.holidays[0]?.date||"");return o`
      <div class="field"><span class="lbl">${l("hlGenerator")}</span>
        ${this.canConfigure?o`<sw-chip-choice label=${l("hlGenerator")} data-dw-generator value=${e.generator} @change=${a=>e.generator!==a.detail.value&&this.askGenerator(a.detail.value)}
              .options=${Tt.map(a=>({value:a,label:l(`gen_${a}`),attrs:{"data-dw-gen":a}}))}></sw-chip-choice>`:o`<div class="chips"><span class="chip" data-dw-generator-chip>${l(`gen_${e.generator}`)}</span></div>`}</div>
      ${t.length?t.map(a=>o`<div class="card" data-dw-month=${a.month}>
        <b class="num">${a.month.slice(5,7)}.${a.month.slice(0,4)}</b>
        <ul class="lines">${a.rows.map(n=>this.renderRow(n))}</ul></div>`):o`<div class="muted" data-dw-holidays-empty>${l("hlEmpty")}</div>`}
      ${this.canManage?o`<div class="card" data-dw-add>
        <b>${l("hlAdd")}</b>
        <div class="row2">
          <div class="field"><label for="dwh-date">${l("hlColDate")}</label><input id="dwh-date" type="date" lang=${C()} min=${this.today} .value=${this.add.date}
            @change=${a=>this.add={...this.add,date:a.target.value}}></div>
          <div class="field"><label for="dwh-kind">${l("hlColKind")}</label><select id="dwh-kind" @change=${a=>this.add={...this.add,kind:a.target.value}}>
            ${te(null).map(a=>o`<option value=${a} .selected=${z(this.add.kind===a)}>${this.kindWord(a)}</option>`)}</select></div>
          <div class="field"><label for="dwh-label">${l("hlLabel")}</label><input id="dwh-label" type="text" maxlength="60" .value=${this.add.label}
            @input=${a=>this.add={...this.add,label:a.target.value}}></div>
        </div>
        ${this.formError?o`<div class="err" role="alert">${this.formError}</div>`:c}
        <div class="footer"><sw-button variant="primary" size="sm" data-dw-add-save @click=${()=>this.askAdd()}>${l("hlSave")}</sw-button></div>
      </div>`:c}`}renderRow(e){return o`<li data-dw-holiday=${e.date} data-dw-kind=${e.kind} data-dw-source=${e.source}>
      <span><b class="num">${this.dateWord(e.date)}</b> ${e.name_he?o`<span class="muted">${e.name_he}</span>`:c}</span>
      <span class="chips">
        <span class="chip" data-tone=${yt[e.kind]}>${this.kindWord(e.kind)}</span>
        <span class="chip" data-tone=${e.source==="manual"?"warn":"off"}>${l(e.source==="manual"?"hlSrcManual":"hlSrcGenerated")}</span>
        ${e.source==="manual"&&e.generated_kind?o`<span class="chip" data-tone="off">${l("hlWas",{kind:this.kindWord(e.generated_kind)})}</span>`:c}
      </span>
      ${this.canManage?o`<span class="acts">
        <select aria-label=${l("hlColKind")} data-dw-kind-pick @change=${t=>{const a=t.target.value;t.target.value=e.kind,a!==e.kind&&this.askKind(e,a)}}>${te(e).map(t=>o`<option value=${t} .selected=${z(e.kind===t)}>${this.kindWord(t)}</option>`)}</select>
        ${_t(e)?o`<sw-button size="sm" variant="ghost" icon="refresh" data-dw-reset @click=${()=>this.askReset(e)}>${l(e.generated_kind?"hlReset":"hlRemove")}</sw-button>`:c}
      </span>`:c}
    </li>`}renderPending(){const e=this.pending;return e?o`<sw-dialog open heading=${r("confirmTitle")} @close=${()=>this.pending=null} data-dw-confirm>
      <p>${e.text}</p>
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.pending=null}>${r("cancel")}</sw-button>
        <sw-button variant="primary" data-dw-confirm-btn ?disabled=${this.busy} @click=${()=>void this.confirm()}>${r("confirmBtn")}</sw-button>
      </div>
    </sw-dialog>`:c}};w.styles=[A,Y];y([$({type:Boolean})],w.prototype,"open",2);y([$({type:Boolean})],w.prototype,"canManage",2);y([$({type:Boolean})],w.prototype,"canConfigure",2);y([$()],w.prototype,"today",2);y([p()],w.prototype,"cal",2);y([p()],w.prototype,"error",2);y([p()],w.prototype,"busy",2);y([p()],w.prototype,"pending",2);y([p()],w.prototype,"formError",2);y([p()],w.prototype,"add",2);w=y([M("door-holidays")],w);var Nt=Object.defineProperty,zt=Object.getOwnPropertyDescriptor,b=(e,t,a,n)=>{for(var s=n>1?void 0:n?zt(t,a):t,i=e.length-1,d;i>=0;i--)(d=e[i])&&(s=(n?d(t,a,s):d(s))||s);return n&&s&&Nt(t,a,s),s};let g=class extends R{constructor(){super(...arguments),this.open=!1,this.doors=[],this.preset="",this.maxHours=4,this.nowIso="",this.door="",this.hours=1,this.step="choose",this.busy=!1,this.error=""}willUpdate(e){e.has("open")&&this.open&&(this.door=this.doors.find(t=>t.key===this.preset)?.key??this.doors[0]?.key??"",this.hours=1,this.step="choose",this.error="")}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}current(){return this.doors.find(e=>e.key===this.door)}async start(){const e=this.current();if(e){this.busy=!0,this.error="";try{const t=await Ne(e.station_id,e.relay,this.hours*3600),a=t.decision.end_at?_(t.decision.end_at,e.zone):_(ae(this.nowIso||new Date().toISOString(),this.hours),e.zone);this.dispatchEvent(new CustomEvent("notice",{detail:l(t.decision.decision==="extended"?"ofExtended":"ofStarted",{end:a}),bubbles:!0,composed:!0})),this.dispatchEvent(new CustomEvent("changed",{bubbles:!0,composed:!0})),this.close()}catch(t){const a=Et(t);this.error=a?ce(we(a),"reason_other"):ze(t)?Ae():m(t),this.step="choose"}finally{this.busy=!1}}}render(){if(!this.open)return c;const e=this.current(),t=e?_(ae(this.nowIso||new Date().toISOString(),this.hours),e.zone):"";return o`<sw-dialog open heading=${l("ofTitle")} @close=${()=>this.close()} data-dw-openfor>
      ${this.doors.length?this.step==="choose"?o`<div class="form">
        <div class="field"><label for="dwo-door">${l("ofDoor")}</label>
          <select id="dwo-door" data-dw-openfor-door @change=${a=>this.door=a.target.value}>
            ${this.doors.map(a=>o`<option value=${a.key} ?selected=${a.key===this.door}>${a.label}</option>`)}</select></div>
        <div class="field"><span class="lbl">${l("ofHours")}</span><sw-chip-choice label=${l("ofHours")} data-dw-openfor-hours value=${String(this.hours)} @change=${a=>this.hours=Number(a.detail.value)}
          .options=${xt(this.maxHours).map(a=>({value:String(a),label:l("ofHoursN",{n:a}),attrs:{"data-dw-hours":String(a)}}))}></sw-chip-choice></div>
        ${this.error?o`<div class="err" role="alert" data-dw-error>${this.error}</div>`:c}
      </div>`:o`<p data-dw-openfor-confirm>${l("ofConfirmText",{door:e?.label??"",end:t})}</p>`:o`<div class="muted" data-dw-openfor-none>${l("ofNoDoors")}</div>`}
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.step==="confirm"?this.step="choose":this.close()}>${r("cancel")}</sw-button>
        ${this.doors.length?this.step==="choose"?o`<sw-button variant="primary" icon="clock" data-dw-openfor-next ?disabled=${!e} @click=${()=>this.step="confirm"}>${l("ofConfirm",{n:this.hours})}</sw-button>`:o`<sw-button variant="primary" data-dw-openfor-go ?disabled=${this.busy} @click=${()=>void this.start()}>${r("confirmBtn")}</sw-button>`:c}
      </div>
    </sw-dialog>`}};g.styles=[A,Y];b([$({type:Boolean})],g.prototype,"open",2);b([$({attribute:!1})],g.prototype,"doors",2);b([$()],g.prototype,"preset",2);b([$({type:Number})],g.prototype,"maxHours",2);b([$()],g.prototype,"nowIso",2);b([p()],g.prototype,"door",2);b([p()],g.prototype,"hours",2);b([p()],g.prototype,"step",2);b([p()],g.prototype,"busy",2);b([p()],g.prototype,"error",2);g=b([M("door-open-for")],g);var At=Object.defineProperty,Rt=Object.getOwnPropertyDescriptor,f=(e,t,a,n)=>{for(var s=n>1?void 0:n?Rt(t,a):t,i=e.length-1,d;i>=0;i--)(d=e[i])&&(s=(n?d(t,a,s):d(s))||s);return n&&s&&At(t,a,s),s};const Mt=15e3,Pt=5e3,Ht=[0,1,2,3,4,5,6],D="doors.emergency.engine_switch",Lt=["doors.emergency.grant.default_hours","doors.emergency.grant.max_hours","doors.emergency.grant.by_security_manager","doors.emergency.retry_open.by_holders"],Wt=["skip_holidays","holidays_like_friday","ignore_calendar"];let h=class extends R{constructor(){super(...arguments),this.route=null,this.data=null,this.em=null,this.error="",this.forbidden=!1,this.draft=null,this.draftError="",this.preview=null,this.busy=!1,this.confirm=null,this.manual=null,this.sheet=!1,this.grantsOpen=!1,this.holidaysOpen=!1,this.openForOpen=!1,this.openForDoor="",this.toaster=new Ue(this,{ms:2500}),this.settingsOpen=!1,this.ws=null,this.wsEdit={},this.wLive=!1,this.engineOffAsk=!1,this.es=null,this.esEdit={},this.sError="",this.poll=new Re(this)}get toast(){return this.toaster.text}connectedCallback(){super.connectedCallback(),Q()&&(this.load(),this.poll.every("state",Mt,()=>this.load()),this.poll.every("emergency",Pt,()=>this.loadEmergency()))}async load(){try{this.data=await Me(),this.error=""}catch(e){e instanceof H&&e.status===403?this.forbidden=!0:this.error=m(e)}await this.loadEmergency()}async loadEmergency(){try{this.em=await Pe()}catch(e){this.em=lt(this.em,e instanceof H?e.status:null)}}flash(e){this.toaster.show(e)}doorOf(e){return this.data?.doors.find(t=>t.key===e)}today(){return N(this.data?.now??new Date().toISOString(),"Asia/Jerusalem")}async run(e){this.busy=!0;try{await e.run(),this.confirm=null,this.flash(r("done")),await this.load()}catch(t){this.flash(`${r("failed")}: ${m(t)}`)}finally{this.busy=!1}}askRule(e,t){const a={enable:"confirmEnable",pause:"confirmPause",retire:"confirmRetire"};this.confirm={title:r("confirmTitle"),text:r(a[t]),btn:r(t),danger:t==="retire",run:()=>ne(e.id,t)}}askOpenFor(e){this.openForDoor=e,this.openForOpen=!0}askEndNow(e){this.confirm={title:r("confirmTitle"),text:r("confirmEndNow",{door:e.label}),btn:r("endNow"),run:()=>He(e.id)}}async saveManual(){const e=this.manual;if(!(!e||!e.checked)){this.busy=!0;try{await Le(e.occ.id,e.checked),this.manual=null,this.flash(r("done")),await this.load()}catch(t){this.flash(`${r("failed")}: ${m(t)}`)}finally{this.busy=!1}}}openEditor(e){this.draft=e?it(e,this.today()):he(this.today()),this.draftError="",this.preview=null}patch(e){if(!this.draft)return;const t={...this.draft,doors:new Set(this.draft.doors),days:new Set(this.draft.days),ranges:this.draft.ranges.map(a=>({...a})),perDay:this.draft.perDay?new Map([...this.draft.perDay].map(([a,n])=>[a,n.map(s=>({...s}))])):null};e(t),this.draft=t,this.preview=null,this.draftError=""}problem(){if(!this.draft)return"";const e=dt(this.draft,Number(this.data?.settings.max_hours??4));return e?r(e.key,e.vars):""}async doPreview(){const e=this.problem();if(e||!this.draft){this.draftError=e;return}try{this.preview=await We(Z(this.draft,!1))}catch(t){this.draftError=m(t)}}save(e){const t=this.problem();if(t||!this.draft){this.draftError=t;return}const a=this.draft,n=async()=>{const s=Z(a,e);a.id?await oe(a.id,s):await ie(s),this.draft=null};e?this.confirm={title:r("confirmTitle"),text:r("confirmEnable"),btn:r("saveEnable"),run:n}:this.run({title:"",text:"",btn:"",run:n})}async openSettings(){this.settingsOpen=!0,this.sError="";try{const[e,t]=await Promise.all([Ie(),V()]);this.ws=e.settings,this.wsEdit={...e.settings},this.wLive=e.go_live_permitted===!0,this.es=t.settings,this.esEdit=Object.fromEntries(Object.entries(t.settings).filter(([a,n])=>typeof n=="string"&&["doors.emergency.enabled","doors.emergency.open_enabled",D,...Lt].includes(a)))}catch(e){this.sError=m(e)}}async saveSettings(e=!1){if(!this.ws||!this.es)return;const t=this.es;if(!e&&this.esEdit[D]==="off"&&(t[D]??"on")!=="off"){this.engineOffAsk=!0;return}this.busy=!0,this.sError="";try{const a=Object.fromEntries(Object.entries(this.wsEdit).filter(([i,d])=>this.ws[i]!==d));Object.keys(a).length&&(this.ws=(await de(a)).settings);const n=this.es,s=Object.fromEntries(Object.entries(this.esEdit).filter(([i,d])=>n[i]!==d));Object.keys(s).length&&(this.es=(await je(s,s[D]==="off")).settings),this.settingsOpen=!1,this.flash(r("saved")),await this.load()}catch(a){this.sError=m(a)}finally{this.busy=!1}}async doAttest(){if(this.es)try{await Be(this.es.attestation.version),this.es=(await V()).settings}catch(e){this.sError=m(e)}}num(e,t,a,n){return o`<div class="field"><label for=${e}>${r(t)}</label><input id=${e} type="text" inputmode="numeric" data-dw-setting=${e}
      .value=${this.wsEdit[e]??""} @input=${s=>{const i=s.target.value.trim();this.wsEdit={...this.wsEdit,[e]:/^\d+$/.test(i)&&Number(i)>=a&&Number(i)<=n?String(Number(i)):i}}}></div>`}hours(e,t,a,n){return o`<div class="field"><label for=${e}>${r(t)}</label><input id=${e} type="text" inputmode="numeric" data-dw-setting=${e}
      .value=${this.esEdit[e]??""} @input=${s=>{const i=s.target.value.trim();this.esEdit={...this.esEdit,[e]:/^\d+$/.test(i)&&Number(i)>=a&&Number(i)<=n?String(Number(i)):i}}}></div>`}check(e,t,a,n=!1,s=""){return o`<label class="occ" data-dw-switch=${s}><sw-toggle size="sm" labelHidden in-label label=${r(t)} .checked=${e} ?disabled=${n} @change=${i=>a(L(i))}></sw-toggle> ${r(t)}</label>`}renderSettings(){if(!this.settingsOpen)return c;const e=this.wsEdit,t=this.es,a=!!t?.go_live_permitted,n=this.esEdit[D]!=="off",s=t?.build_ready??a;return o`<sw-drawer open modal heading=${r("sTitle")} @close=${()=>this.settingsOpen=!1}>
      <div class="form" data-dw-settings>
        <section><h2>${r("sWindows")}</h2>
          ${this.wLive?c:o`<div class="callout" data-tone="warn" data-dw-programs-golive><sw-icon name="info"></sw-icon><span>${r("sProgramsGoLiveNo")}</span></div>`}
          ${this.check(e["doors.windows.enabled"]==="on","sWindowsOn",i=>this.wsEdit={...e,"doors.windows.enabled":i?"on":"off"},!1,"doors.windows.enabled")}
          ${this.num("doors.windows.max_hours","sMaxHours",1,12)}
          ${this.num("doors.windows.relock_grace_s","sGrace",60,600)}
          ${this.num("doors.windows.relock_retries","sRetries",0,5)}
          ${this.num("doors.windows.reraise_min","sReraise",5,60)}
          ${this.check(e["doors.windows.exterior_allowed"]==="true","sExterior",i=>this.wsEdit={...e,"doors.windows.exterior_allowed":i?"true":"false"},!1,"doors.windows.exterior_allowed")}
        </section>
        ${t?o`<section><h2>${r("sEmergency")}</h2>
          ${s?c:o`<div class="callout" data-tone="warn" data-dw-golive><sw-icon name="info"></sw-icon><span>${r("sGoLiveNo")}</span></div>`}
          ${this.check(n,"sEngineOn",i=>this.esEdit={...this.esEdit,[D]:i?"on":"off"},!1,D)}
          ${n?c:o`<div class="callout" data-tone="warn" data-dw-engine-off><sw-icon name="info"></sw-icon><span>${r("sEngineOffNote")}</span></div>`}
          ${this.check(this.esEdit["doors.emergency.enabled"]==="on","sEmergencyOn",i=>this.esEdit={...this.esEdit,"doors.emergency.enabled":i?"on":"off"},!a,"doors.emergency.enabled")}
          ${this.check(this.esEdit["doors.emergency.open_enabled"]==="on","sOpenOn",i=>this.esEdit={...this.esEdit,"doors.emergency.open_enabled":i?"on":"off"},!a||!t.open_available||!t.attested,"doors.emergency.open_enabled")}
          <div class="card" data-dw-attestation><b>${r("sAttestTitle")}</b><p class="muted">${t.attestation.text}</p>
            ${t.attested?o`<span class="chip" data-tone="ok">${r("sAttested")}</span>`:o`<div><sw-button size="sm" variant="secondary" data-dw-attest @click=${()=>void this.doAttest()}>${r("sAttest")}</sw-button></div>`}</div>
          <h2>${r("sGrants")}</h2>
          ${this.hours("doors.emergency.grant.default_hours","sGrantDefault",0,8760)}
          ${this.hours("doors.emergency.grant.max_hours","sGrantMax",1,8760)}
          ${this.check(this.esEdit["doors.emergency.grant.by_security_manager"]==="on","sGrantManager",i=>this.esEdit={...this.esEdit,"doors.emergency.grant.by_security_manager":i?"on":"off"},!1,"doors.emergency.grant.by_security_manager")}
          ${this.check(this.esEdit["doors.emergency.retry_open.by_holders"]==="on","sRetryHolders",i=>this.esEdit={...this.esEdit,"doors.emergency.retry_open.by_holders":i?"on":"off"},!1,"doors.emergency.retry_open.by_holders")}
        </section>`:c}
        ${this.sError?o`<div class="err" role="alert">${this.sError}</div>`:c}
      </div>
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.settingsOpen=!1}>${r("cancel")}</sw-button>
        <sw-button variant="primary" data-dw-settings-save ?disabled=${this.busy||!this.ws} @click=${()=>void this.saveSettings()}>${r("sSave")}</sw-button>
      </div>
      ${this.renderEngineOffAsk()}
    </sw-drawer>`}renderEngineOffAsk(){return o`${this.engineOffAsk?o`<sw-dialog open heading=${r("sEngineOffTitle")} @close=${()=>this.engineOffAsk=!1} data-dw-engine-off-confirm>
      <p>${r("sEngineOffText")}</p>
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.engineOffAsk=!1}>${r("cancel")}</sw-button>
        <sw-button variant="danger" data-dw-engine-off-btn ?disabled=${this.busy} @click=${()=>{this.engineOffAsk=!1,this.saveSettings(!0)}}>${r("sEngineOffBtn")}</sw-button>
      </div>
    </sw-dialog>`:c}`}render(){const e=r("title");if(Q()&&this.forbidden)return o`<sw-page heading=${e}><sw-state-panel quiet state="forbidden" heading=${r("noPermission")} data-dw-panel="forbidden"></sw-state-panel></sw-page>`;if(!this.data)return o`<sw-page heading=${e}>${this.error?o`<sw-state-panel quiet state="error" heading=${r("loadError")} actionLabel=${r("retry")} data-dw-panel="error" @action=${()=>void this.load()}></sw-state-panel>`:o`<sw-state-panel quiet state="loading" heading=${r("loading")} data-dw-panel="loading"></sw-state-panel>`}</sw-page>`;const t=this.data,a=this.em,n=!!a&&(a.can.lock||a.can.open);return o`<sw-page wide heading=${e} subheading=${r("sub")} data-dw data-dw-tier=${t.tier} data-dw-enabled=${String(t.enabled)}>
      ${n?o`<sw-button slot="actions" variant="danger" icon="warning" data-dw-emergency @click=${()=>this.sheet=!0}>${r("emergency")}</sw-button>`:c}
      ${t.can.manage?o`<sw-button slot="actions" variant="primary" icon="plus" data-dw-new @click=${()=>this.openEditor()}>${r("newRule")}</sw-button>`:c}
      ${G(t).length?o`<sw-button slot="actions" variant="secondary" icon="clock" data-dw-openfor-btn @click=${()=>this.askOpenFor("")}>${l("ofBtn")}</sw-button>`:c}
      <sw-button slot="actions" variant="ghost" icon="calendar" data-dw-holidays-btn @click=${()=>this.holidaysOpen=!0}>${l("hlBtn")}</sw-button>
      ${Ke(a)?o`<sw-button slot="actions" variant="ghost" icon="user" data-dw-grants-btn @click=${()=>this.grantsOpen=!0}>${r("grBtn")}</sw-button>`:c}
      ${t.can.configure?o`<sw-button slot="actions" variant="ghost" icon="system" data-dw-settings-btn @click=${()=>void this.openSettings()}>${r("settings")}</sw-button>`:c}
      <sw-button slot="actions" variant="ghost" icon="refresh" iconOnly label=${r("refresh")} @click=${()=>void this.load()}></sw-button>
      <div class="stack">
        ${j(a?.active)?o`<door-emergency-strip .incident=${a.active} .holdMs=${a.hold_ms} @changed=${()=>void this.load()}></door-emergency-strip>`:c}
        ${j(a?.drill)?o`<door-emergency-strip .incident=${a.drill} .holdMs=${a.hold_ms} @changed=${()=>void this.load()}></door-emergency-strip>`:c}
        ${!j(a?.active)&&Ge(a?.release_again)?o`<door-emergency-strip .incident=${a.release_again} .holdMs=${a.hold_ms} @changed=${()=>void this.load()}></door-emergency-strip>`:c}
        ${t.enabled?t.tier==="prepared"?o`<div class="callout" data-tone="warn" data-dw-banner="prepared"><sw-icon name="info"></sw-icon><span><b>${r("preparedTitle")}</b>${r("preparedText")}</span></div>`:c:o`<div class="callout" data-tone="off" data-dw-banner="off"><sw-icon name="info"></sw-icon><span><b>${r("offTitle")}</b>${r("offText")}</span></div>`}
        ${this.renderAlarms()}
        ${this.renderWeek()}
        ${this.renderRules()}
        <door-event-rules .data=${t} @changed=${()=>void this.load()} @notice=${s=>this.flash(s.detail)}></door-event-rules>
      </div>
      ${this.renderEditor()}
      ${this.draft?c:this.renderConfirm()}
      ${this.renderManual()}
      ${this.renderSettings()}
      <door-holidays .open=${this.holidaysOpen} .canManage=${t.can.calendar??t.can.manage} .canConfigure=${t.can.configure} .today=${this.today()}
        @close=${()=>this.holidaysOpen=!1} @changed=${()=>void this.load()} @notice=${s=>this.flash(s.detail)}></door-holidays>
      <door-open-for .open=${this.openForOpen} .doors=${G(t)} .preset=${this.openForDoor} .maxHours=${U(t.settings).maxHours} .nowIso=${t.now}
        @close=${()=>this.openForOpen=!1} @changed=${()=>void this.load()} @notice=${s=>this.flash(s.detail)}></door-open-for>
      <door-emergency-grants .open=${this.grantsOpen} @close=${()=>this.grantsOpen=!1} @notice=${s=>this.flash(s.detail)}></door-emergency-grants>
      <door-emergency-sheet .open=${this.sheet} .data=${a} @close=${()=>this.sheet=!1} @changed=${()=>void this.loadEmergency()}></door-emergency-sheet>
      ${this.toast?o`<div class="toast" role="status" ${Fe()}>${this.toast}</div>`:c}
    </sw-page>`}renderAlarms(){const e=at(this.data.occurrences);return e.length?o`<section data-dw-alarms><h2>${r("alarmsTitle")}</h2>
      ${e.map(t=>{const a=this.doorOf(t.door);return o`<div class="card alarm" data-dw-alarm=${t.door}>
          <div class="top"><b>${r("alarmTitle")}</b><span class="chip" data-tone="err">${r("occ_relock_unconfirmed")}</span></div>
          <div>${r("alarmText",{door:t.label,end:_(t.end_at,t.zone)})}</div>
          <div class="muted">${t.last_reason==="feed_unavailable"?r("alarmFeed"):r("alarmRetries",{n:t.retries})}</div>
          ${a?.cancel?o`<div><sw-button variant="danger" size="sm" data-dw-manual @click=${()=>this.manual={occ:t,checked:""}}>${r("confirmManual")}</sw-button></div>`:c}
        </div>`})}</section>`:c}occWord(e){return e.state==="closed_confirmed"&&e.resolution&&e.resolution!=="engine_idle"?J(`res_${e.resolution}`,"occ_closed_confirmed"):J(`occ_${e.state}`,"occ_armed",{end:_(e.end_at,e.zone)})}renderWeek(){const e=rt(this.data.occurrences.filter(t=>t.state!=="relock_unconfirmed"),this.data.doors,this.data.now);return o`<section data-dw-week><h2>${r("weekTitle")}</h2>
      ${e.length?e.map(t=>o`<div class="card doorrow" data-dw-door=${t.door.key}>
        <div class="top"><b>${t.door.label}</b><span class="acts">${"exterior"in t.door&&t.door.exterior?o`<span class="chip" data-tone="warn">${r("exterior")}</span>`:c}
          ${G(this.data).some(a=>a.key===t.door.key)?o`<sw-button size="sm" variant="ghost" icon="clock" data-dw-openfor-door-btn @click=${()=>this.askOpenFor(t.door.key)}>${l("ofBtn")}</sw-button>`:c}</span></div>
        ${t.items.slice(0,8).map(a=>o`<div class="occ" data-dw-occ=${a.state}>
          <span class="when">${r(`wd${q(N(a.start_at,a.zone))}`)} ${_(a.start_at,a.zone)}–${_(a.end_at,a.zone)}</span>
          <span class="chip" data-tone=${tt[a.state]}>${this.occWord(a)}</span>
          ${st(a,this.doorOf(a.door))?o`<sw-button size="sm" variant="secondary" data-dw-endnow @click=${()=>this.askEndNow(a)}>${r("endNow")}</sw-button>`:c}
        </div>`)}
      </div>`):o`<div class="muted" data-dw-week-empty>${r("weekEmpty")}</div>`}
    </section>`}hoursOf(e){return o`<div class="hours">${nt(e).map(t=>o`<span>${t.date?t.date:ot(t.days).map(([a,n])=>a===n?r(`wd${a}`):`${r(`wd${a}`)}–${r(`wd${n}`)}`).join(", ")} · ${t.hours}</span>`)}</div>`}renderRules(){const e=this.data.rules.filter(t=>t.kind!=="event");return o`<section data-dw-rules><h2>${r("rulesTitle")}</h2>
      ${e.length?o`<div class="rules">
        <div class="head"><span>${r("colName")}</span><span>${r("colDoors")}</span><span>${r("colHours")}</span><span>${r("colState")}</span></div>
        ${e.map(t=>o`<div class="card rule" data-dw-rule=${t.id} data-dw-rule-state=${t.state}>
          <div><b>${t.name}</b><div class="muted">${r(`kind_${t.kind}`)}</div></div>
          <div class="chips">${t.doors.filter(a=>a.visible).map(a=>o`<span class="chip">${a.label}</span>`)}</div>
          ${this.hoursOf(t)}
          <div class="acts"><span class="chip" data-tone=${pe[t.state]}>${r(`rs_${t.state}`)}</span>
            ${t.manageable?o`
              <sw-button size="sm" variant="ghost" icon="edit" data-dw-edit @click=${()=>this.openEditor(t)}>${r("edit")}</sw-button>
              ${t.state==="enabled"?o`<sw-button size="sm" variant="ghost" icon="pause" data-dw-pause @click=${()=>this.askRule(t,"pause")}>${r("pause")}</sw-button>`:o`<sw-button size="sm" variant="secondary" icon="play" data-dw-enable @click=${()=>this.askRule(t,"enable")}>${r("enable")}</sw-button>`}
              <sw-button size="sm" variant="ghost" icon="trash" data-dw-retire @click=${()=>this.askRule(t,"retire")}>${r("retire")}</sw-button>`:c}
          </div>
        </div>`)}
      </div>`:o`<div class="muted" data-dw-rules-empty>${r("rulesEmpty")} ${this.data.can.manage?r("rulesEmptyManage"):""}</div>`}
    </section>`}renderRanges(e,t){return o`${e.map((a,n)=>o`<div class="range" data-dw-range=${n}>
      <label class="muted">${r("fFrom")} <input type="time" lang=${C()} step="900" .value=${a.start} @change=${s=>t(i=>i[n].start=s.target.value)}></label>
      <label class="muted">${r("fTo")} <input type="time" lang=${C()} step="900" .value=${a.end==="24:00"?"23:59":a.end} @change=${s=>t(i=>i[n].end=s.target.value)}></label>
      ${e.length>1?o`<sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${r("fRemove")} @click=${()=>t(s=>s.splice(n,1))}></sw-button>`:c}
    </div>`)}
    <div><sw-button size="sm" variant="ghost" icon="plus" data-dw-addrange @click=${()=>t(a=>a.push({start:"12:00",end:"13:00"}))}>${r("fAddRange")}</sw-button></div>`}renderEditor(){const e=this.draft;if(!e)return c;const t=this.data.settings.exterior_allowed==="true",a=this.data.doors.filter(s=>s.manage&&(t||!s.exterior)),n=[...new Set(a.map(s=>s.station_name))];return o`<sw-drawer open modal heading=${e.id?r("editorEdit"):r("editorNew")} @close=${()=>this.draft=null}>
      <div class="form" data-dw-editor>
        <div class="field"><label for="dw-name">${r("fName")}</label>
          <input id="dw-name" type="text" maxlength="60" placeholder=${r("fNamePh")} .value=${e.name} @input=${s=>this.patch(i=>i.name=s.target.value)}></div>
        <div class="field"><span class="lbl">${r("fKind")}</span><sw-chip-choice label=${r("fKind")} value=${e.kind} ?disabled=${!!e.id} @change=${s=>this.patch(i=>i.kind=s.detail.value)}
          .options=${["weekly","once"].map(s=>({value:s,label:r(`kind_${s}`),attrs:{"data-dw-kind":s}}))}></sw-chip-choice></div>
        <div class="field"><span class="lbl">${r("fDoors")}</span>
          <div class="doors" data-dw-doors>${n.map(s=>o`${s?o`<div class="st">${s}</div>`:c}
            ${a.filter(i=>i.station_name===s).map(i=>o`<label><input type="checkbox" data-dw-door=${i.key} .checked=${e.doors.has(i.key)}
              @change=${d=>this.patch(u=>d.target.checked?u.doors.add(i.key):u.doors.delete(i.key))}>${i.name}</label>`)}`)}</div>
          <span class="muted">${r("fDoorsHint")}</span></div>
        ${e.kind==="weekly"&&!e.perDay?o`
          <div class="field"><span class="lbl">${r("fDays")}</span><div class="days" role="group">
            ${Ht.map(s=>o`<button type="button" aria-pressed=${String(e.days.has(s))} data-dw-day=${s}
              @click=${()=>this.patch(i=>i.days.has(s)?i.days.delete(s):i.days.add(s))}>${r(`wd${s}`)}</button>`)}</div></div>
          <div class="field">${this.renderRanges(e.ranges,s=>this.patch(i=>s(i.ranges)))}</div>`:c}
        ${e.kind==="weekly"&&e.perDay?o`${[...e.perDay.entries()].sort((s,i)=>s[0]-i[0]).map(([s,i])=>o`
          <div class="field"><span class="lbl">${r(`wd${s}`)}</span>${this.renderRanges(i,d=>this.patch(u=>d(u.perDay.get(s))))}</div>`)}`:c}
        ${e.kind==="once"?o`
          <div class="field"><label for="dw-date">${r("fDate")}</label><input id="dw-date" type="date" lang=${C()} .value=${e.date} min=${this.today()}
            @change=${s=>this.patch(i=>i.date=s.target.value)}></div>
          <div class="field">${this.renderRanges(e.ranges,s=>this.patch(i=>s(i.ranges)))}</div>`:c}
        ${e.kind==="weekly"?o`<div class="field"><label for="dw-cal">${r("fCalendar")}</label>
          <select id="dw-cal" @change=${s=>this.patch(i=>i.calendar=s.target.value)}>
            ${Wt.map(s=>o`<option value=${s} ?selected=${e.calendar===s}>${r(`cal_${s}`)}</option>`)}</select></div>`:c}
        ${this.preview?o`<div class="preview card" data-dw-preview><b>${r("previewTitle")}</b>
          <span class="muted">${this.preview.tier==="prepared"?r("previewPrepared"):r("previewEngine")}</span>
          ${this.preview.doors.map(s=>o`<div><b>${s.label}</b>
            ${s.occurrences.length?o`<ul class="lines">${s.occurrences.map(i=>o`<li><span>${r(`wd${q(N(i.start_at,s.zone))}`)} ${N(i.start_at,s.zone)}</span>
              <span>${_(i.start_at,s.zone)}–${_(i.end_at,s.zone)}</span></li>`)}</ul>`:o`<div class="muted">${r("previewNone")}</div>`}</div>`)}
        </div>`:c}
        ${this.draftError?o`<div class="err" role="alert" data-dw-error>${this.draftError}</div>`:c}
      </div>
      <div slot="footer" class="footer">
        <sw-button variant="ghost" data-dw-preview-btn @click=${()=>void this.doPreview()}>${r("preview")}</sw-button>
        <sw-button variant="secondary" data-dw-save-draft ?disabled=${this.busy} @click=${()=>this.save(!1)}>${r("saveDraft")}</sw-button>
        <sw-button variant="primary" data-dw-save-enable ?disabled=${this.busy} @click=${()=>this.save(!0)}>${r("saveEnable")}</sw-button>
      </div>
      ${this.renderConfirm()}
    </sw-drawer>`}renderConfirm(){const e=this.confirm;return e?o`<sw-dialog open heading=${e.title} @close=${()=>this.confirm=null} data-dw-confirm>
      <p>${e.text}</p>
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.confirm=null}>${r("cancel")}</sw-button>
        <sw-button variant=${e.danger?"danger":"primary"} data-dw-confirm-btn ?disabled=${this.busy} @click=${()=>void this.run(e)}>${e.btn}</sw-button>
      </div>
    </sw-dialog>`:c}renderManual(){const e=this.manual;return e?o`<sw-dialog open heading=${r("manualTitle")} @close=${()=>this.manual=null} data-dw-manual-dialog>
      <p>${r("manualText")}</p>
      <div class="radio" role="radiogroup">
        ${["camera","door"].map(t=>o`<label><input type="radio" name="checked" data-dw-checked=${t} .checked=${e.checked===t}
          @change=${()=>this.manual={...e,checked:t}}> ${r(t==="camera"?"manualCamera":"manualDoor")}</label>`)}
      </div>
      <div slot="footer" class="footer">
        <sw-button variant="ghost" @click=${()=>this.manual=null}>${r("cancel")}</sw-button>
        <sw-button variant="danger" data-dw-manual-confirm ?disabled=${!e.checked||this.busy} @click=${()=>void this.saveManual()}>${r("manualBtn")}</sw-button>
      </div>
    </sw-dialog>`:c}};h.styles=[A,qe,re`
    :host { display: block; }
    .stack { display: grid; gap: 16px; } /* round 2 loop 2: the larger titles cost 26 px of inner scroll at 1440x900 - the stack gap and the card padding give it back */
    section { display: grid; gap: 10px; }
    /* round 2: section titles one step larger and tight; the cards carry the lit top edge of the elevation ladder; a card title is a real heading */
    h2 { margin: 0; font-size: var(--sw-fs-xl); font-weight: var(--sw-fw-bold); letter-spacing: -0.01em; color: var(--sw-text); }
    .card { display: grid; gap: 8px; padding: 14px; border-radius: var(--sw-r-lg); background: var(--sw-surface); border: 1px solid var(--sw-border); box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight); min-inline-size: 0; }
    .card.alarm { border-color: var(--sw-danger); background: var(--sw-danger-soft); }
    .card .top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
    .card .top b { font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); letter-spacing: -0.01em; overflow-wrap: anywhere; }
    .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .doorrow { display: grid; gap: 8px; }
    .occ { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .occ .when { font-variant-numeric: tabular-nums; font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 7.5em; }
    .rules { display: grid; gap: 10px; }
    .rule { display: grid; gap: 8px; }
    .rule .hours { display: grid; gap: 2px; font-size: var(--sw-fs-sm); font-variant-numeric: tabular-nums; }
    .rule .acts, .card .top .acts { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    @media (min-width: 900px) {
      .rule { grid-template-columns: minmax(10em, 1.2fr) minmax(10em, 1.4fr) minmax(9em, 1fr) auto; align-items: center; }
      .rules .head { display: grid; grid-template-columns: minmax(10em, 1.2fr) minmax(10em, 1.4fr) minmax(9em, 1fr) auto; padding-inline: 14px;
        font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); text-transform: none; }
    }
    @media (max-width: 899px) { .rules .head { display: none; } }
    .form { display: grid; gap: 14px; }
    .field { display: grid; gap: 6px; }
    .field > label, .field > .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
    input[type='text'], input[type='date'], input[type='time'], select, textarea {
      font: inherit; padding: 8px 10px; border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text);
      min-inline-size: 0;
    }
    /* POLISH-CONTROL-297: a field shows where the keyboard is (there was no focus style); a choice button answers the press and the
       keyboard, hover is for fine pointers only (transform and colour, token durations - zero under reduced motion) */
    input[type='text']:focus-visible, input[type='date']:focus-visible, input[type='time']:focus-visible, select:focus-visible, textarea:focus-visible {
      outline: none; border-color: var(--sw-accent); box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .days button {
      font: inherit; padding: 6px 12px; min-block-size: 32px; border-radius: var(--sw-r-pill); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer;
      transition: background-color var(--sw-t-fast) var(--sw-ease), border-color var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease);
    }
    .days button:active { transform: scale(0.97); }
    .days button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    @media (hover: hover) and (pointer: fine) {
      .days button:hover:not([aria-pressed='true']) { border-color: var(--sw-border-strong); background: var(--sw-surface-2); }
    }
    @media (pointer: coarse) { .days button { min-block-size: 44px; } }
    /* CR-CMP2-SEGMENTED-C-2450: the kind choice is sw-chip-choice (the same chip look); the days stay a multi-choice row here */
    .days button[aria-pressed='true'] { background: var(--sw-accent); border-color: var(--sw-accent); color: var(--sw-text-inverse); }
    .days { display: flex; flex-wrap: wrap; gap: 6px; }
    .range { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .doors { display: grid; gap: 4px; max-block-size: 260px; overflow: auto; padding: 4px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); }
    .doors label { display: flex; gap: 8px; align-items: center; padding: 4px 6px; border-radius: var(--sw-r-sm); }
    .doors .st { font-size: var(--sw-fs-xs); color: var(--sw-text-3); padding: 6px 6px 0; }
    ${se}
    .footer { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
    .preview { display: grid; gap: 8px; }
    .radio { display: grid; gap: 6px; }
    /* the toast is the product's toast (its own tokens, above the phone's bottom bar) and rises in instead of popping (zero under reduced motion).
       STARTING-STYLE-AUDIT-2520 (the FLAKY-FIX-2520 rule of sw-dialog): by transform only - an opacity fade put its text below contrast
       for the length of the fade; full contrast from the first frame */
    .toast { position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0px) + 18px); inset-inline: 0; margin-inline: auto; inline-size: fit-content; max-inline-size: calc(100% - 32px); padding: 8px 16px; border-radius: var(--sw-r-pill);
      background: var(--sw-toast-bg, var(--sw-text)); color: var(--sw-toast-text, var(--sw-surface)); font-size: var(--sw-fs-sm); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2);
      opacity: 1; transform: translateY(0); transition: transform var(--sw-t-med) var(--sw-ease); }
    @starting-style { .toast { transform: translateY(8px); } }
  `];f([$({attribute:!1})],h.prototype,"route",2);f([p()],h.prototype,"data",2);f([p()],h.prototype,"em",2);f([p()],h.prototype,"error",2);f([p()],h.prototype,"forbidden",2);f([p()],h.prototype,"draft",2);f([p()],h.prototype,"draftError",2);f([p()],h.prototype,"preview",2);f([p()],h.prototype,"busy",2);f([p()],h.prototype,"confirm",2);f([p()],h.prototype,"manual",2);f([p()],h.prototype,"sheet",2);f([p()],h.prototype,"grantsOpen",2);f([p()],h.prototype,"holidaysOpen",2);f([p()],h.prototype,"openForOpen",2);f([p()],h.prototype,"openForDoor",2);f([p()],h.prototype,"settingsOpen",2);f([p()],h.prototype,"ws",2);f([p()],h.prototype,"wsEdit",2);f([p()],h.prototype,"wLive",2);f([p()],h.prototype,"engineOffAsk",2);f([p()],h.prototype,"es",2);f([p()],h.prototype,"esEdit",2);f([p()],h.prototype,"sError",2);h=f([M("door-windows-screen")],h);export{h as DoorWindowsScreen};
