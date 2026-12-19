/**
 * TENANTS-ANSWERS-A-2690 (owner answer Q35): our SmplWise logo on the residents' page's first screen. The page's bundle reaches no file
 * outside src/resident, so the two outlines of the approved logo are copied here from design/sw-logo-art.ts (generated from the logo kit;
 * tests/unit-resident-answers-a-2690.spec.ts checks the copy is the same). Drawn as inline SVG (no file, no data: address - the gate's
 * CSP); the symbol takes the brand blue and the wordmark the text colour (styles.css `.sw-logo`).
 * RESIDENT-BUNDLE-HEADROOM-2720: the copy is kept PACKED (the page's bundle budget; the outlines' plain text was a seventh of it):
 *  - `shape`: the path's command letters in order; `+` is one more pair of numbers without a letter (the kit's `L x y x y`);
 *  - `numbers`: every number of the path, in thousandths, as its difference from the previous number of the same axis (x from x, y from
 *    y), zig-zag folded (0, -1, 1, -2 ... -> 0, 1, 2, 3 ...) in three base-32 digits of OUTLINE_DIGITS, or `w` and five digits when it
 *    is wider.
 * unpackOutline() gives back the kit's path text number for number (the same three-decimal numbers, one space apart), so the drawing is
 * the kit's own. The test packs design/sw-logo-art.ts again (its packOutline) and checks both ways.
 */
/** A packed outline (see above). */
export interface PackedOutline {
  readonly shape: string;
  readonly numbers: string;
}

export const SW_SYMBOL_PACKED: PackedOutline = {
  shape: 'MCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCZ',
  numbers: 'weiesnwe.m{e}}ms:-hdd :sp ?.;mhofocba:fsyhcpacef{s}homiy(,eoso),hmniiausalvaeaapptfd u,t-?rhcitvoci.u,:g.) icf;:r{uu{,p{}mp.re)musle?nvto hb)evi,tcecfd psi-pivihsg.;l -.(e.:-s-cs-daty g?n  io=i:p,hbev)damslb,;ai{t:,hd.=l (}?orsbalbtfbpbridbp=bsgtwetcya,smdgfial{er.t-{dm.ob){}:=a,}(){-o:hdvanb}(}fnggdffst.=,=ry (vm)n,(ar{hnh,dmy{:towetiinrahlv:nld) .e?bpv,enuwet;mee ;wet)t{(c)?r,ymedn,(mvlaid?:r? u;;s ;rpp:{nwet:f,:rewet);{:rewet);ul.gwetoe:t{)sa:t{csa)s}ui(pnb,nry:lyof.o-v b?uu,-errfe:v(havweteordf:yuddf:yu(dh;gvaslpsyh,g;o--lm{rur):cibho{)s,ra.vepa,iue;.dnutgilneacy.;gl,irc,rpp vylf;ut{wetsyewet:.uwenf;:,g)(pv=h ,-.:a,  {lteepc))eicl -)nabotnic-itvsl(itvsl(,:goda  u,rsoenl?}wet,hgwens)aweto).wenry?n;uasmi,;admn,gtu- a{i.lrgvem; fga}u.d,,ynto=iec?mrwetuvuwenthowescn)ocl)fncp=do. olag.lohrhurchs=)wetshdcm wetsdt odvssvss(ga(gae;tth}wet,(=wenddsg ?wetdhd rl.goad=s}m:}f,cohytirplcd(};nvrs(u:=a{tn:)a}newet={}wen{ev.etd;i,,},,gl)?l)v:tbad;(}meeef=}eeeh{s=pr.,h;d}nsd ,l.a}wet c}..hwet,yr..=wet,yrli}wet, lsoo,o?risuea.crd,r:n-o?a(im.gf}}to.-ftmiy-c)ls)h.{aebdy{aee?ge?eeb( sevc.c}nluwetttsr( fh}(e lch=iea-h,vyeddty:ep .-geu{or t)vi{)ioi avrs{.,)c.c.r{u}{a?e,tyn=u}=ni(,u,:nb wet{f,,r d={spv=yy,{.{npofndfp)pnrc.cevigv.  e=,s.peeehopeeehd,ed?se:iyfof{n?ma?na;},;{ilsat.dumun,-oachp-:m v =.dsmcwetlldt{)citn=t',
};
export const SW_WORDMARK_PACKED: PackedOutline = {
  shape: 'MCL+CCCCCCCCL+CCZMCCCL+CCCCCCCCCCCCCCCCCCL+CL+CCCL+CCZMCCCL+CCCCCCCZMCCCCCCCCCCCCCCCCCCCCCCCZMCCCCCCCCCCCCCCCCZMCCCCCCCCCCCCCCCCCCCCCCCCCZMCCCCCCCL+CCCCCCCCL+CCL+CCL+L+CCCL+CCCCZML+CCCCCZMCCCCCCCZMCCCCL+CZMCCCCCCZ',
  numbers: 'wed(:cwe:)pestlslhe ?o,}e=gwesrnmeh,wescnsih):(l.,eb{afa{yr?mcy:vocc;,.-)m{so?{ ieiiwettcye ymmg.;)}-:fle v.r.e,);l..s)v cv=ngwete ,tn=wet:eyupdwettfnit=roposllc{rbtrf;}?(}{{mpd.u);}meee?(seeem?(.n?{;?hhh:urlgreeewet-,ceeewetps e)som)nhaspgsb}acp.hde:nip-a mwe(egcwen-ubdd(itd:omrealrlli-lfdl{-rr?l;fanact?iso(ele }s;leeewenegteeewenitoihusf= ani-} a;e,vaa.adviapi):en tn{eegwet;.veeyweni eevpr;;o)cctn cglner,p u):?. cc,};i: ipctt)la{etelp)eteis)e-t.;ea:o)d;rilru ,rh,a,==aanp.?(e,cnihe;;wet tde?{weti:-e:ys=asd n=aiv s=-r?:eevai)sh sggn{uelcnm)to)wetigytaewetevnevv,ovs(nos)a  (v,(i))i{)sg ?e,} ir{ae.tnv.-cetnlt.etiaiitnfou{i:m uusef,c:aplsy,s;s,: ,{},ficbltieofse))svbeue-hmercwetnfhe(pwet-aaihusf(abpif? :ceeeabpif;ihusf:eunwet-c e){wethc.e)=)(un(o.(,,mtwetavnvodb-cwetai?r=y;im i wetn;a(mlupmm((,{tlfta)-rvc:yfucg}f})ae}gbieud dnmpayteradrms-dwen-{-t=oavatu=,mrsuaib=ng?((?r}?=r(hoar(bd}h:oamv?e)tivaeeewes)mmeeewessmhim)imlam;am-a{;eohar ar sm{sm{es:nf)etnwen-cuet wes.( e{;,re.t){i:.(:{v:}a d}u=yyet,.opeegao)n{ n:) oesh o);,htoi :rdeo=nv?enrra-tlravrtu=wedmyeeeea?ttu=ochisfafos)(lmbrs}=ys=breeeip-eees?(,hu,m}sygeeetu.eeea-iit;af,i;v(i.l: u:;,yp(d:t:cp)un. yup.-d,=gdisr{e(d}n,sdbh.;}o;- pf slrlbs.h;==.fbdsfa.acyr gfa)sn;m;{tc}lr)?wettsm}:)go=,p)ovo:n{ f-d=gs}o}cianawet={,r)pr}eo))i).adpeilndgasd dvi}la?vt lee mnoag( -(thl:oft.f,tmeebldmetralote),ehsf)ls-aag ;h,y{eel,;{eel,te.y:.vy)u, {. -)sag)b,au,la:s{ila:s{i(mya{cap{s,cwetsrg{a raywetrfcy:avbpca(=pi}}f,gibstert,}oenrl?htlra?ttu=we m-neeu;(rrldv:mphh(.rb)forrhe}smfd(ret urtet;;;-.ugmnfp:ep ()ip)tsclnoub=heiuhcc;iofb?ne( dd ig;wetetuovy?(:;, .),wettmvip,d  e.{)byi,oi,:np=npcl:delpwen=h(eeewesovteee.r.n ? p }cias,c:c up.dp:g::n,f:cps;-}. spweteo;llh.ygsm?ou, .=(ge:)(os{,,sn{ct(li..tt. d;tuns=yi=veee g)eees;)s,(i:eo?molg?,dbh weta{f.?{wetsv?,}-wt(-v=eff}.=ngs()- ofhb}cc-.es,.(tfsn:reeeacleeer:-i;uac} {{eeenhceee  cs-c a)a{)am.ao.om. ye a{stn.s)i;gn-:ecvcp.er=bgge:=cg.r}b,recs=i=.,vme:p, ms}-,ylae(l--or-a{hwetebmlsbwetheh=,lcdt)d}esgbc=etv(hmaa:.la:r{letrfy ;ba?{so-..isirl{:s=sat)e)dcmie-)pu)t.,m,  n,s{ui-:irnaggt l,inah}s}gimmsigtisetdcr}itt.yan}-::=t=-.dleee(u=eeei=mey.rthsp;ldd tv ulopct(e,yetr)rp;rf:,bpo;;aiisyyt- dhgappdr;aeiciuaocd)  (va: s}uuu,:}coy)fe{i:m{cptamac,slh,?un?fa:p:voff{wetarmdruwetn.ti(}wesfhpr??n(me-rnb(sndttbnmtnu( g-espwes,brnh.crsnv;un?.p {=d:y::isam;adbomv bh agnv}oggiu=svie}}ci)etcd-vetcii,efuob iunrs;sop,)u o  v,rsclt l:;rt{otlim: i} v,alfomvar})a{rure{eei({iceeeuieeees})eh.omciu;{viom,cpvhdvrtnpgpsccl: ele v{eeewetbn,eeeweth=ve=l)t nsdnv.slbihc.uhea{iddidon;fn;}edtr}=ebmwetbc=e-rwennyd hs:aooc?=uo(.sor-u;?nrl{{}n(h{=rlhi.u={tvaol.tie-rwensmgttlwen,dieieeb=.ean-un{semis,he-}s,dnusan(s-mehrwenim(ehrwenim( tb.ffrh}(d-l)(,;s(=bsts,mlt;-s:hei.o fn}pcnbi}p.)f,vn,n-dbe yf(: ecowet;pue,-wetndue{(;t:ed?nrced-nr)n}lnb:nglt,.nglt,,n(-e-ie -ense -enanalebln(be-owte:{yecdivrn)hecrwen;dme)fwen}bae,n,-sn;cs,diliim},=)e,iiuyan s=us?ceacideeeewengreeeewend}ge:-( {ncfn:vi=-ileafre;ga.fn}bweumddli}d{vn;?).gr:}lvelrl{d;h:ooy)}mseeeytmeeewetl}mv{}wett{mwetlb=ryb.,mtyf  -ee=le=tgywet vf ,u;s(?:cr dwet fci{agvy.ei;.,h.uh{c{?,},e?iyosy?,ga=}we-?(ewesd-reeet)tngs psslf fhc mwete)rwetisahefwetnroab{=d(n-v)-lrl{:.hl},ou}onn.}ocups.fleyt.=i:{wen= eeeewennueeee)h;edteeeni}we(.btwes(has.rs.atdas{heeeivreeeou}n-iiy}r?{so-am,n(ltmeeeeam,n(:r?{s.en-iiypeeeoupeee.eirel {:.useeeavseees:tt,dscbsc?',
};

/** The pairs of numbers that follow each letter of a shape. */
const PAIRS: Readonly<Record<string, number>> = { M: 1, L: 1, '+': 1, C: 3, Z: 0 };

/** The 32 digits of `numbers`, values 0 to 31 in this order: the commonest characters of the page's own minified code, so the packed
 * numbers share the code's compression table (measured: about 270 bytes smaller compressed than the plain digits 0-9a-v). No `w`. */
export const OUTLINE_DIGITS = 'etnsia r,o.l:()dc=uh{}pfgmybv?;-';

/** The kit's path text of a packed outline. */
export function unpackOutline(p: PackedOutline): string {
  const nums = p.numbers.match(/w.{5}|.{3}/g) ?? [];
  const at = [0, 0];
  const out: string[] = [];
  let n = 0;
  for (const c of p.shape) {
    if (c !== '+') out.push(c);
    for (let i = 2 * (PAIRS[c] ?? 0); i > 0; i -= 1) {
      let z = 0;
      for (const d of (nums[n] ?? '').replace(/^w/, '')) z = z * 32 + OUTLINE_DIGITS.indexOf(d);
      at[n % 2] += z % 2 ? -(z + 1) / 2 : z / 2;
      out.push((at[n++ % 2] / 1000).toFixed(3));
    }
  }
  return out.join(' ');
}

/** The two outlines' path text, unpacked once (the first screen draws the logo again on every change). */
let outlines: readonly [string, string] | null = null;

/** The horizontal layout of the kit: the symbol at the start, the wordmark beside it (design/sw-logo-art.ts SW_LAYOUTS.horizontal). */
const VIEW = { w: 1369, h: 217 };
const WORDMARK_AT: readonly [number, number] = [514, 11];

/** The logo as an SVG element, `label` its accessible name. */
export function swLogo(label: string): SVGSVGElement {
  outlines ??= [unpackOutline(SW_SYMBOL_PACKED), unpackOutline(SW_WORDMARK_PACKED)];
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${VIEW.w} ${VIEW.h}`);
  svg.setAttribute('class', 'sw-logo');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  svg.setAttribute('focusable', 'false');
  const symbol = document.createElementNS(ns, 'path');
  symbol.setAttribute('class', 's');
  symbol.setAttribute('d', outlines[0]);
  symbol.setAttribute('fill-rule', 'evenodd');
  const word = document.createElementNS(ns, 'path');
  word.setAttribute('class', 'w');
  word.setAttribute('d', outlines[1]);
  word.setAttribute('fill-rule', 'evenodd');
  word.setAttribute('transform', `translate(${WORDMARK_AT[0]} ${WORDMARK_AT[1]})`);
  svg.append(symbol, word);
  return svg;
}
