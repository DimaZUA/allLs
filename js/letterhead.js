(function(){
'use strict';
const icons={
 pin:'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M12 23C10 20 3 13 3 9a9 9 0 1 1 18 0c0 4-7 11-9 14M9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0"/>',
 file:'<path d="M4 2h11l5 5v15H4zM15 2v6h5M8 12h8m-8 4h8"/>',
 bankName:'<path d="M1 9 12 3l11 6z" fill="currentColor"/><path d="M5 11v7m5-7v7m4-7v7m5-7v7M2 21h20"/>',
 code:'<circle cx="12" cy="12" r="7" stroke-width="4"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path stroke-width="3" d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>';
function tower(x,y,w,opacity){
 const side=Math.round(w*.38),front=w-side;
 let face='',sideWindows='';
 for(let j=6;j<138-y;j+=10){
  for(let i=3;i<front-3;i+=6)face+='<rect x="'+i+'" y="'+j+'" width="3.5" height="7"/>';
  for(let i=2;i<side-2;i+=5)sideWindows+='<rect x="'+(-side+i)+'" y="'+j+'" width="3" height="7"/>';
 }
 return '<g transform="translate('+x+' '+y+')" opacity="'+opacity+'"><g transform="skewY(23)"><rect width="'+front+'" height="150" fill="#c5def5"/><g fill="#569dd6">'+face+'</g></g><g transform="skewY(-26)"><rect x="-'+side+'" width="'+side+'" height="150" fill="#83bbeb"/><g fill="white">'+sideWindows+'</g></g></g>';
}
const skyline=[[674,92,38,.08],[716,72,40,.12],[760,49,39,.16],[802,10,47,.28],[848,40,30,.18],[899,43,52,.32],[787,76,46,.15],[847,96,66,.13]].map(t=>tower(...t)).join('');
const art='<svg xmlns="http://www.w3.org/2000/svg" width="960" height="150" viewBox="0 0 960 150" preserveAspectRatio="none"><defs><linearGradient id="blue"><stop stop-color="#087ccd"/><stop offset="1" stop-color="#e5f3ff"/></linearGradient><clipPath id="roof"><path d="M620 0H960V100C860 102 883 122 766 122H620Z"/></clipPath></defs><g clip-path="url(#roof)">'+skyline+'</g><path fill="#034781" d="M0 125H763C858 125 867 103 960 101C892 107 867 131 769 131H0Z"/><path fill="url(#blue)" d="M0 133H770C856 133 893 119 960 112C889 127 869 148 774 142L0 137Z"/></svg>';
const image=svg=>'data:image/svg+xml;base64,'+(typeof window==='undefined'?Buffer.from(svg).toString('base64'):btoa(svg));
const brandStyle=`<style>.letter{box-sizing:content-box;position:relative;display:grid;grid-template-columns:31mm 1fr 71mm;align-items:center;gap:2mm;height:29mm;padding-bottom:6mm;color:#063466;font:10pt Arial,sans-serif;isolation:isolate;margin:0 0 5mm}
.letter .skyline{position:absolute;left:0;bottom:0;width:100%;height:29mm;max-width:none}.letter .brand,.letter .identity,.letter .bank{position:relative}
.letter .brand{width:31mm;height:29mm;object-fit:contain}
.letter .identity,.letter .bank{min-width:0}
.letter .org,.letter .fit{white-space:nowrap;display:block}
.letter .org{font:bold 20pt/1.15 Arial,sans-serif}
.letter .location,.letter .bank div{display:flex;align-items:flex-start;gap:1.6mm}
.letter .location{margin-top:3mm;font-size:11pt}
.letter .location .fit{white-space:normal;text-wrap:balance;line-height:1.2}
.letter svg{width:3.7mm;height:3.7mm;flex:none}
.letter span{min-width:0;flex:1}
.letter .bank{border-left:.35mm solid #0968ac;padding:2mm 0 2mm 3.5mm;color:#08162a;display:grid;gap:1.3mm;font:10pt/1.2 "Arial Narrow",Arial,sans-serif}
.letter .bank svg{color:#063466}
.letter .bank .mfo{padding-left:5.3mm}
.letter *{box-sizing:content-box}.letter img.brand{max-width:none}.letter .bank{color:#08162a}.letter .org{color:#063466}</style>`;
const style=`<style>
body{margin:0;color:#0a101b;font:14pt/1.4 "Times New Roman",serif;print-color-adjust:exact;-webkit-print-color-adjust:exact}
h1{text-align:center;color:#062e62;font-size:18pt;margin:7mm 0 8mm}
p{margin:4mm 0}ul{list-style:"—  ";padding-left:12mm}li{margin:3mm 0}
.signature{margin-top:18mm;break-inside:avoid}
footer{display:grid;grid-template-columns:auto 1fr auto;align-items:end;gap:5mm}
footer b{border-bottom:1px solid #12294a;margin-bottom:1.5mm;min-width:28mm}
.stamp{color:white;background:white;font:1pt Arial;white-space:nowrap;margin-right:2mm}
</style>`;
function header({org,address,code,iban,bank,mfo,logo},esc){
 const row=(key,value)=>value?'<div class="'+key+'">'+(icons[key]?icon(key):'')+'<span class="fit">'+esc(value)+'</span></div>':'';
 return brandStyle+'<header class="letter"><img alt="" class="skyline" src="'+image(art)+'"><img class="brand" src="data:image/png;base64,'+logo+'"><div class="identity"><div class="org fit">'+esc(org)+'</div>'+
 (address?'<div class="location">'+icon('pin')+'<span class="fit">'+esc(address).replace(/\s+р-н(?=,|\s|$)/giu,'\u00a0р‑н')+'</span></div>':'')+'</div><div class="bank">'+
 row('file',iban&&'IBAN: '+iban)+row('bankName',bank)+row('mfo',mfo&&'МФО: '+mfo)+row('code','Код ЄДРПОУ: '+code)+'</div></header>';
}
function fitElements(root){
  const sizes=new Map(),range=document.createRange();
  // Fit the address before reserving its height for the organization name.
  for(const el of [...root.querySelectorAll('.letter .fit')].reverse()){
   const org=el.classList.contains('org');
   const location=el.parentElement.classList.contains('location');
   const width=el.getBoundingClientRect().width-(location?0:2);
   const address=org&&el.nextElementSibling;
   const reserved=address?address.offsetHeight+parseFloat(getComputedStyle(address).marginTop):0;
   const height=el.closest('.letter').clientHeight-parseFloat(getComputedStyle(el.closest('.letter')).paddingBottom)-reserved-1;
   const key=[location,el.className,el.textContent,width,height,getComputedStyle(el).font].join('|');
   if(!sizes.has(key)){
    range.selectNodeContents(el);
    let lo=1,hi=Math.floor(10*(org?height:parseFloat(getComputedStyle(el).fontSize)));
    while(lo<hi){
     const mid=Math.ceil((lo+hi)/2);
     el.style.fontSize=mid/10+'px';
     const maxHeight=location?2*parseFloat(getComputedStyle(el).lineHeight)+0.5:org?height:Infinity;
     if(range.getBoundingClientRect().width<=width&&el.getBoundingClientRect().height<=maxHeight)lo=mid;
     else hi=mid-1;
    }
    sizes.set(key,lo/10+'px');
   }
   el.style.fontSize=sizes.get(key);
  }

}
async function fit(page){
 await page.evaluate(async()=>{await document.fonts.ready});
 await page.evaluate(fitElements,await page.evaluateHandle(()=>document));
}
const api={header,fitElements,async profile(code){
 const id=String(code??'').trim();
 if(window.BankApi)return window.BankApi.request('/api/personal-accounts/letterhead?code='+encodeURIComponent(id));
 return api.siteProfile(id);
}};
if(typeof module!=='undefined'&&module.exports)module.exports={...api,fit,header:(data,esc)=>style+header(data,esc)};
else window.BankLetterhead=api;
})();
