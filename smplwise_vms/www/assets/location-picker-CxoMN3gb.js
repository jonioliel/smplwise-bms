import{A as i,ao as s,b as o}from"./index-CcrVZYNL.js";import{p,a as t,O as l,b as d,c as $}from"./org-locations-text-CI4Jz5Te.js";function f(e){const c=p(e.ans),n=a=>o`<label class="fld">${a}<input class="inp" data-location-other ?data-rfq-place=${!!e.rfqPlaceAttr} maxlength=${$} placeholder=${t("otherPh")}
    ?disabled=${e.disabled} .value=${e.other} @input=${r=>e.onOther(r.target.value)} />${e.error??i}</label>`;return c.length?o`<label class="fld">${t("fLocation")}<select class="inp" data-location-pick ?disabled=${e.disabled}
      @change=${a=>e.onPick(a.target.value)}>
      <option value="" ?selected=${e.pick===""}>${t("pickNone")}</option>
      ${c.map(a=>o`<option value=${a.id} ?selected=${e.pick===a.id}>${s([a.name,d(a)].filter(Boolean).join(" – "))}</option>`)}
      <option value=${l} ?selected=${e.pick===l}>${t("pickOther")}</option>
    </select>${e.pick!==l?e.error??i:i}</label>
    ${e.pick===l?n(t("otherLabel")):i}`:n(e.label??t("fLocation"))}export{f as l};
