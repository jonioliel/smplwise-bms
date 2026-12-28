const d={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},i=e=>e.replace(/[&<>"']/g,n=>d[n]),s=`
@page { margin: 14mm; }
body { font: 12px/1.45 "Heebo", "Segoe UI", Arial, sans-serif; color: #111; margin: 0; }
h1 { font-size: 18px; margin: 0 0 2px; }
p.sub { margin: 0 0 10px; color: #444; }
table { width: 100%; border-collapse: collapse; }
th, td { border: 1px solid #999; padding: 4px 6px; text-align: start; vertical-align: top; }
th { background: #eee; }
tr { break-inside: avoid; }
td.t { white-space: nowrap; }
footer { margin-top: 10px; color: #555; font-size: 11px; }
`;function c(e){const n=e.lang==="he"?"rtl":"ltr",t=e.columns.map(r=>`<th>${i(r)}</th>`).join(""),o=e.rows.map(r=>`<tr>${r.map(a=>`<td>${i(a)}</td>`).join("")}</tr>`).join("");return`<!doctype html><html lang="${e.lang}" dir="${n}"><head><meta charset="utf-8"><title>${i(e.title)}</title></head><body><h1>${i(e.title)}</h1><p class="sub">${i(e.subtitle)}</p><table><thead><tr>${t}</tr></thead><tbody>${o}</tbody></table><footer>${i(e.footer)}</footer></body></html>`}function l(e,n){try{const t=e;if(!t||!("adoptedStyleSheets"in t.document))return;const o=new t.CSSStyleSheet;o.replaceSync(n),t.document.adoptedStyleSheets=[o]}catch{}}function p(e,n=s){if(typeof document>"u")return!1;const t=document.createElement("iframe");t.setAttribute("aria-hidden","true"),t.setAttribute("tabindex","-1"),t.setAttribute("data-sw-print",""),t.style.cssText="position:fixed;inset-block-end:0;inset-inline-end:0;inline-size:0;block-size:0;border:0;visibility:hidden";const o=()=>window.setTimeout(()=>t.remove(),1500);return t.addEventListener("load",()=>{try{l(t.contentWindow,n),t.contentWindow?.focus(),t.contentWindow?.print()}finally{o()}}),t.srcdoc=e,document.body.appendChild(t),!0}export{c as a,i as e,p};
