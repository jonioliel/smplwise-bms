import{j as m,z as w,k as f,a as x,cN as n,A as b,b as d,m as v}from"./index-DU8L3c91.js";import{n as g,c as p,r as y,a as A,R as E,m as h,b as u}from"./architect-request-CowfLSmL.js";const T=`בקשה לתוכניות מהאדריכל – מערכת ניהול ובקרה (SmplWise Arx)

שלום,

אנחנו מטמיעים במבנה מערכת ניהול ובקרה (מצלמות, תאורה, חשמל, גישה) שעובדת על גבי תוכניות המבנה.
המערכת מזהה אוטומטית קירות, דלתות, חלונות וחדרים מתוך קובץ שרטוט. ככל שהקבצים נקיים ומדויקים יותר,
כך נחסוך עבודה ידנית וטעויות. נשמח לקבל את הקבצים הבאים, לפי סדר העדיפויות.

────────────────────────
א. חובה – בלי אלה אי אפשר להתחיל
────────────────────────

1. תוכנית קומה אדריכלית, לכל קומה בנפרד (כולל מרתף, גג, וחצר/פיתוח אם יש):
   קירות, דלתות, חלונות, מדרגות, ושם ומספר לכל חדר.
   • פורמט מועדף: DXF (גרסת AutoCAD 2010 ומעלה). קובץ נפרד לכל קומה.
   • לצידו: PDF וקטורי של אותה קומה, לבדיקה ולהשוואה.

2. לוח חדרים: מספר חדר, שם, שטח במ"ר, קומה, וגובה תקרה אם קיים.
   • פורמט: Excel / CSV / PDF.

3. גבהים ומפלסים:
   • גובה כל קומה (גובה נטו) ומפלס הרצפה של כל קומה ביחס ל־±0.00.
   • כל מקום שבו יש גובה כפול, מפלסי רצפה שונים באותה קומה, יציע, טריבונה, גלריה או מדרגות ארוכות –
     נא לסמן בחתך או בטבלה.
   • פורמט: טבלה או חתכים (PDF / DXF).

────────────────────────
ב. מומלץ מאוד
────────────────────────

4. תוכנית תאורה: מיקום גופי תאורה, מתגים, והחלוקה למעגלים או קבוצות (איזה גופים על איזה מתג).
5. תוכנית חשמל ותקשורת: לוח חשמל, שקעים, נקודות תקשורת, ואם תוכננו – מיקום מצלמות, נקודות גישה,
   אינטרקום וגלאי אזעקה.
6. חתכים וחזיתות: לפחות חתך אחד בכל חלק של המבנה שבו הגבהים שונים.
7. לוח דלתות וחלונות: סוג, רוחב, גובה וכיוון פתיחה.

────────────────────────
ג. אם קיים
────────────────────────

8. תוכנית פריסה / ריהוט (חשוב במיוחד באולמות, מוסדות, משרדים ובתי ספר).
9. תוכנית אתר / פיתוח: חצר, חניה, גדרות ושערים (חשוב למצלמות חוץ).
10. מודל BIM אם התוכניות נעשו ב־Revit או ב־ArchiCAD: קובץ IFC 4. (לשלב מאוחר, לא חובה.)
11. DWG: אפשר לשלוח, אבל DXF עדיף ויעבוד מיד.

────────────────────────
דרישות איכות לקבצי DXF / DWG
────────────────────────

• יחידות: מטרים (או ס"מ / מ"מ, אבל עם יחידות מוגדרות בקובץ). קנה מידה 1:1 במרחב המודל,
  בלי הקטנה ובלי קנה מידה בתוך בלוקים.
• אותה נקודת ייחוס ואותו כיוון (צפון) בכל הקומות, כדי שהקומות יישבו אחת על השנייה.
• שכבות מסודרות בשמות מקובלים, ועקביות בין הקומות. למשל:
  A-WALL קירות · A-DOOR דלתות · A-GLAZ חלונות · A-STRS מדרגות · A-FURN ריהוט · A-LITE תאורה ·
  A-AREA או ROOM חדרים · A-ANNO-TEXT טקסטים.
  (שמות שכבות בעברית מתקבלים גם הם, כל עוד הם עקביים.)
• קירות: קווים כפולים מקבילים או פוליליין סגור עם עובי. בלי קווים כפולים חופפים ובלי קירות שבורים
  להרבה קטעים קצרים.
• דלתות וחלונות: בלוקים (INSERT) בגודל אמיתי, בשכבות נפרדות, ואם אפשר – עם חיווי כיוון פתיחה.
• חדרים: פוליליין סגור בשכבה נפרדת, עם הטקסט של שם החדר.
• ניקוי הקובץ:
  – Purge לפני השליחה.
  – בלי קבצים מקושרים (XREF): נא לבצע Bind.
  – בלי אובייקטים תלת־ממדיים (3DSOLID) ובלי תמונות מוטמעות בקובץ התוכנית.
  – Hatch כבד, מידות וטקסטים בשכבות נפרדות, כדי שאפשר יהיה להסתיר אותם.
• קובץ כבד (מעל 50MB): נא לפצל לפי קומה.

────────────────────────
דרישות איכות ל־PDF ולתמונות
────────────────────────

• PDF: וקטורי, מיוצא ישירות ממערכת השרטוט (לא סריקה). קנה מידה 1:50 או 1:100, על A3 או A1,
  עם קנה המידה כתוב על הדף וקו מידה מדויק.
• אם יש רק סריקה או תמונה: PNG או JPG ברזולוציה של לפחות 300 DPI, ישרה (בלי סיבוב, עיוות או צל),
  עם מידה אחת ידועה לפחות (למשל קו מידה או רוחב דלת שמצוין עליה).
• לא לשלוח: צילומי מסך, תמונות מהטלפון, קבצים מוגנים בסיסמה, ותוכניות "לפני שינויים" ישנות.

────────────────────────
שמות קבצים ומידע נלווה
────────────────────────

• שם קובץ: ‏<שם הפרויקט>_קומה_<מספר>_<תיאור>.dxf
  לדוגמה: בית_לוי_קומה_0_תוכנית.dxf · בית_לוי_קומה_1_תאורה.dxf
• מספור קומות: ‏-1, 0, 1, 2 ... ונא לציין איזו קומה היא קומת הכניסה.
• נא לצרף הודעה קצרה עם: רשימת הקבצים, תאריך הגרסה (או מספר revision), כיוון הצפון,
  והאם בוצעו בבנייה שינויים לעומת התוכנית (as-made).

תודה רבה,
‏[שם · טלפון]
`;var _=Object.defineProperty,R=Object.getOwnPropertyDescriptor,o=(e,t,r,a)=>{for(var i=a>1?void 0:a?R(t,r):t,c=e.length-1,l;c>=0;c--)(l=e[c])&&(i=(a?l(t,r,i):l(i))||i);return a&&i&&_(t,r,i),i};const D=g(T);let s=class extends x{constructor(){super(...arguments),this.open=!1,this.text=D,this.notice="",this.noticeTimer=0}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.noticeTimer)}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",3200)}async copy(){const e=await p(this.text);return this.say(e?n("הועתק"):n("ההעתקה לא הצליחה: סמנו את הטקסט והעתיקו ידנית")),e}async share(){try{await navigator.share({title:y(this.text),text:this.text})}catch(e){e?.name!=="AbortError"&&this.copy()}}download(){const e=URL.createObjectURL(A(this.text)),t=document.createElement("a");t.href=e,t.download=E,t.hidden=!0,document.body.append(t),t.click(),t.remove(),window.setTimeout(()=>URL.revokeObjectURL(e),1e4)}async mail(){if(h(this.text).full)return;const e=await p(this.text);this.say(e?n("הועתק: הדביקו את הבקשה בגוף המייל"):n("סמנו והעתיקו את הטקסט, ואז הדביקו בגוף המייל"))}close(){this.open=!1,this.notice="",this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}render(){const e=typeof navigator<"u"&&typeof navigator.share=="function";return d`<sw-dialog wide ?open=${this.open} heading=${u} @close=${t=>{t.stopPropagation(),this.close()}}>
      <pre class="txt" dir="rtl" lang="he" tabindex="0" data-architect-text aria-label=${u}>${this.text}</pre>
      <div slot="footer" class="actions">
        <sw-button size="lg" variant="primary" icon="copy" data-architect-copy @click=${()=>void this.copy()}>${n("העתק")}</sw-button>
        ${e?d`<sw-button size="lg" icon="share" data-architect-share @click=${()=>void this.share()}>${n("שתף")}</sw-button>`:b}
        <sw-button size="lg" icon="download" data-architect-download @click=${()=>this.download()}>${n("הורד כקובץ")}</sw-button>
        <a class="btn" href=${h(this.text).href} data-architect-mail @click=${()=>void this.mail()}><sw-icon name="mail" size=${18}></sw-icon>${n("שלח במייל")}</a>
        <div class="notice" role="status" aria-live="polite" data-architect-notice>${this.notice}</div>
      </div>
    </sw-dialog>`}};s.styles=m`
    .txt {
      margin: 0;
      padding: 12px 14px;
      max-block-size: min(56dvh, 520px);
      overflow: auto;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      font: inherit;
      font-size: var(--sw-fs-md);
      line-height: 1.7;
      color: var(--sw-text);
      background: var(--sw-surface-2);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      user-select: text;
      -webkit-user-select: text;
    }
    .txt:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      inline-size: 100%;
    }
    .notice {
      flex: 1 1 100%;
      min-block-size: 1.2em;
      font-size: var(--sw-fs-sm);
      color: var(--sw-success);
      font-weight: var(--sw-fw-semibold);
    }
    .notice:empty {
      display: none;
    }
    a.btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-block-size: 36px;
      padding-inline: 16px;
      border-radius: var(--sw-r-sm);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
      color: var(--sw-text);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      line-height: 1;
      text-decoration: none;
      white-space: nowrap;
    }
    a.btn:hover {
      background: var(--sw-surface-2);
    }
    a.btn:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
    }
    /* a finger needs 44px (the same rule as sw-button's lg size) */
    @media (max-width: 767px) and (pointer: coarse) {
      a.btn {
        min-block-size: 44px;
      }
    }
    @media (max-width: 520px) {
      .actions > * {
        flex: 1 1 calc(50% - 8px);
      }
      .actions > .notice {
        flex-basis: 100%;
      }
    }
  `;o([w({type:Boolean,reflect:!0})],s.prototype,"open",2);o([w()],s.prototype,"text",2);o([f()],s.prototype,"notice",2);s=o([v("architect-request-dialog")],s);function k(){let e=document.querySelector("architect-request-dialog");e||(e=document.createElement("architect-request-dialog"),document.body.append(e)),e.open=!0}export{k as o};
