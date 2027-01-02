/* Money Moves income and savings model. Shared by Classic and Immersive.
   Uses the existing validated Career Tree employee wage snapshot; no separate
   wage table, participant identity, network writes, or storage side effects. */
(function(root){
  'use strict';
  const MODES=Object.freeze({own:'My own wage',occupation:'Local job scenario',example:'Practice example'});
  const ROLES=Object.freeze([
    {id:'food',label:'Food service worker',soc:'35-3023'},
    {id:'warehouse',label:'Warehouse associate',soc:'53-7062'},
    {id:'retail',label:'Retail sales associate',soc:'41-2031'},
    {id:'cashier',label:'Cashier',soc:'41-2011'},
    {id:'cna',label:'CNA / Nursing assistant',soc:'31-1131'},
    {id:'barista',label:'Barista',soc:'35-3023',groupEstimate:true},
    {id:'customer-service',label:'Customer service representative',soc:'43-4051'},
    {id:'custodial',label:'Custodial worker',soc:'37-2011'}
  ].map(Object.freeze));
  const GROUPS=Object.freeze([
    {label:'Arizona',keys:['pinal','apache','coconino','gila','navajo','az']},
    {label:'New Mexico',keys:['chaves','curry','de-baca','eddy','guadalupe','harding','lea','lincoln','otero','quay','roosevelt','union','nm']}
  ].map(g=>Object.freeze({...g,keys:Object.freeze(g.keys)})));
  const LABELS=Object.freeze({
    pinal:'Pinal County, AZ',apache:'Apache County, AZ',coconino:'Coconino County, AZ',gila:'Gila County, AZ',navajo:'Navajo County, AZ',az:'Arizona (statewide)',
    chaves:'Chaves County, NM',curry:'Curry County, NM','de-baca':'De Baca County, NM',eddy:'Eddy County, NM',guadalupe:'Guadalupe County, NM',harding:'Harding County, NM',lea:'Lea County, NM',lincoln:'Lincoln County, NM',otero:'Otero County, NM',quay:'Quay County, NM',roosevelt:'Roosevelt County, NM',union:'Union County, NM',nm:'New Mexico (statewide)'
  });
  const EXAMPLE=Object.freeze({wage:16,hours:40});
  const ASSUMPTIONS=Object.freeze({weeksPerYear:52,monthsPerYear:12,takeHomeRate:.85,savingsRate:.10});
  const LIMITS=Object.freeze({minWage:1,maxWage:250,minHours:1,maxHours:80});
  const roleFor=id=>ROLES.find(r=>r.id===id);
  const validGeo=key=>typeof key==='string'&&Object.hasOwn(LABELS,key);
  const number=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')?Number(v):NaN;
  function calculate(wage,hours){
    wage=number(wage);hours=number(hours);
    if(!Number.isFinite(wage)||!Number.isFinite(hours)||wage<LIMITS.minWage||wage>LIMITS.maxWage||hours<LIMITS.minHours||hours>LIMITS.maxHours)return null;
    const gross=wage*hours*ASSUMPTIONS.weeksPerYear/ASSUMPTIONS.monthsPerYear;
    const take=gross*ASSUMPTIONS.takeHomeRate,save=take*ASSUMPTIONS.savingsRate;
    return {wage,hours,gross,take,save};
  }
  function preferredGeography(storage){
    try{
      const ctx=JSON.parse(storage.getItem('level-up-career-skill-tree-v1')||'{}');
      for(const key of [ctx?.alignment?.geography,ctx?.lmi?.explorer?.geography])if(validGeo(key))return key;
      const normal=v=>String(v||'').toLowerCase().replace(/[^a-z]/g,'');
      const pending=storage.getItem('level-up-pending-county')||ctx?.profile?.county||'';
      if(validGeo(pending))return pending;
      const p=normal(pending);
      if(!p)return '';
      for(const [key,label] of Object.entries(LABELS)){
        const name=label.replace(/ County, (AZ|NM)$/,'').replace(/ \(statewide\)$/,'');
        if([normal(label),normal(name),normal(name+' County')].includes(p))return key;
      }
    }catch{}
    return '';
  }
  const stateFor=key=>GROUPS[0].keys.includes(key)?'az':GROUPS[1].keys.includes(key)?'nm':null;
  function entryWage(data,geo,roleId){
    const role=roleFor(roleId);
    if(!role||!validGeo(geo)||data?.sourceStatus!=='loaded'||!data?.catalog?.[role.soc])return null;
    const local=data.geographies?.[geo];
    const usable=g=>g?.sourcePopulation==='Employees'&&Number.isFinite(g?.occupations?.[role.soc]?.entryHourly)&&g.occupations[role.soc].entryHourly>=LIMITS.minWage&&g.occupations[role.soc].entryHourly<=LIMITS.maxWage;
    let source=local,sourceKey=geo;
    // Only a single wage percentile is used here. Do not mix a county and a
    // statewide wage range. If this one measure is suppressed, use the
    // corresponding statewide employee estimate or leave the wage blank.
    if(!usable(source)){
      sourceKey=stateFor(geo);
      source=data.geographies?.[sourceKey];
      if(!sourceKey||sourceKey===geo||!usable(source))return null;
    }
    return {wage:source.occupations[role.soc].entryHourly,geo:sourceKey,label:LABELS[sourceKey],sourceLabel:source.sourceLabel||'Lightcast employee wages',datarun:String(data.datarun||''),occupationTitle:String(data.catalog[role.soc].title||role.label),fallback:sourceKey!==geo};
  }
  const validMode=mode=>typeof mode==='string'&&Object.hasOwn(MODES,mode);
  function newScenario(mode='',geo=''){
    if(!validMode(mode))mode='';
    return {mode,geo:validGeo(geo)?geo:'',role:'',wage:mode==='example'?EXAMPLE.wage:'',hours:mode==='example'||mode==='occupation'?EXAMPLE.hours:'',benchmark:null};
  }
  function normalizeScenario(s){
    if(!s||!validMode(s.mode))return null;
    const n=calculate(s.wage,s.hours);
    if(!n)return null;
    if(s.mode==='occupation'&&(!validGeo(s.geo)||!roleFor(s.role)))return null;
    const out={mode:s.mode,wage:n.wage,hours:n.hours,geo:'',role:'',benchmark:null};
    if(s.mode==='occupation'){
      out.geo=s.geo;out.role=s.role;
      const b=s.benchmark,sourceState=stateFor(s.geo);
      if(b&&Number.isFinite(b.wage)&&b.wage>=LIMITS.minWage&&b.wage<=LIMITS.maxWage&&[s.geo,sourceState].includes(b.geo)&&validGeo(b.geo)){
        out.benchmark={wage:b.wage,geo:b.geo,label:LABELS[b.geo],sourceLabel:String(b.sourceLabel||'Lightcast employee wages'),datarun:String(b.datarun||''),occupationTitle:String(b.occupationTitle||roleFor(s.role).label),fallback:b.geo!==s.geo};
      }
    }
    return out;
  }
  function label(s){
    if(!s||!validMode(s.mode))return '';
    return s.mode==='occupation'?(roleFor(s.role)?.label||'Local job scenario')+' · '+(LABELS[s.geo]||'Selected geography'):MODES[s.mode];
  }
  function sameScenario(a,b){const x=normalizeScenario(a),y=normalizeScenario(b);return !!x&&!!y&&JSON.stringify(x)===JSON.stringify(y)}
  // Only reuse a prior final calculation if it belongs to the current
  // starting-paycheck revision. Existing completed records are not erased.
  function calculatorDefaults(scenario,revision=0,lastSavings=null){
    const n=normalizeScenario(scenario);
    const matches=!!lastSavings&&(!n||Number(lastSavings.incomeRevision||0)===Number(revision||0));
    const last=matches?calculate(lastSavings.wage,lastSavings.hours):null;
    const input=last||n||EXAMPLE;
    return {wage:input.wage,hours:input.hours,calcValid:!!last,calcResult:last?{...last,incomeRevision:Number(lastSavings.incomeRevision||0)}:null};
  }
  let cached,pending;
  const scriptURL=typeof document!=='undefined'?document.currentScript?.src:null;
  function loadLmi(url=scriptURL?new URL('../career-skill-tree/data/lightcast-lmi.json',scriptURL).href:'../career-skill-tree/data/lightcast-lmi.json'){
    // The caller may override the URL for local testing. In the deployed
    // module this uses the canonical, build-validated Career Tree snapshot.
    if(cached?.url===url)return Promise.resolve(cached.data);
    if(pending?.url===url)return pending.promise;
    const request=fetch(url).then(r=>{if(!r.ok)throw Error('Wage data unavailable');return r.json()}).then(data=>{
      if(data?.sourceStatus!=='loaded'||!ROLES.every(role=>data.catalog?.[role.soc])||!Object.keys(LABELS).every(key=>data.geographies?.[key]?.sourcePopulation==='Employees'))throw Error('Wage snapshot is incomplete');
      cached={url,data};return data;
    });
    const entry={url,promise:request};pending=entry;
    request.then(()=>{if(pending===entry)pending=null},()=>{if(pending===entry)pending=null});
    return request;
  }
  root.MoneyMovesIncome=Object.freeze({MODES,ROLES,GROUPS,LABELS,EXAMPLE,ASSUMPTIONS,LIMITS,roleFor,validGeo,calculate,preferredGeography,entryWage,newScenario,normalizeScenario,label,sameScenario,calculatorDefaults,loadLmi});
})(typeof window==='undefined'?globalThis:window);
