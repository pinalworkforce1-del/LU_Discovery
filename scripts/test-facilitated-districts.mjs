import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DISTRICTS} from '../public/classroom-district-catalog.js';
import {districtJourney,districtResult,districtMerge,districtSnapshot,districtPayload,districtComplete,districtMergeLinked,DISTRICT_MARKER} from '../supabase/functions/levelup-facilitated/districts/adapter.ts';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const counts={'resume-district':17,'confidence-checkpoint':8,'interview-arena':12,'first-day-challenge':16,'money-moves':16};
assert.equal(Object.keys(DISTRICTS).length,5);
let lessons=0,polls=0;
for(const [id,d] of Object.entries(DISTRICTS)){
 assert.equal(d.pages.length,counts[id]);lessons+=d.pages.length;polls+=d.polls.length;
 const html=read('public/classroom-courses/'+d.file);
 const script=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).join('\n');new vm.Script(script);
 assert(html.includes('nativePlay.call(v)'));assert(html.includes('district_media_result'));assert(html.includes('district_navigate'));assert(html.includes('classroomStaff'));assert(!html.includes('localStorage.setItem(STORAGE_KEY'));
 assert(d.pages.every(p=>d.mediaIds.includes(p.media)));
 for(const p of d.polls){assert(p.page>=0&&p.page<d.pages.length);assert(p.correct.every(i=>Number.isInteger(i)&&i>=0&&i<p.options.length))}
 const empty=districtJourney(id,null,false),snap=districtSnapshot(id,empty);
 assert.equal(districtResult(id,null,false).lessons.length,counts[id]);assert(!districtComplete(id,empty));
 const initial=districtMerge(id,empty,snap);assert.equal(Number(initial.xp)||0,0);
 assert(!districtComplete(id,initial));
 // A stale or repeated native snapshot must not manufacture points.
 assert.equal(districtMerge(id,initial,snap).xp,initial.xp);
}
assert.equal(lessons,69);assert.equal(polls,47);assert.equal(DISTRICTS['interview-arena'].bonus.length,4);
const r='resume-district',c='confidence-checkpoint',a='interview-arena',f='first-day-challenge',m='money-moves';
let j=districtJourney(r,null,false),s=districtSnapshot(r,j);
s.completed=['skill-teamwork'];s.answers.skillRecognition={teamwork:1};j=districtMerge(r,j,s);assert.equal(j.xp,25);assert.equal(districtMerge(r,j,s).xp,25);assert(!districtComplete(r,j));
let cc=districtJourney(c,null,false),cs=districtSnapshot(c,cc);cs.reviewed.welcome=true;cs.earned.scan=true;cs.answers={scanHabits:['Brush teeth and check breath'],habitGoal:'Synthetic private goal'};cc=districtMerge(c,cc,cs);assert.equal(cc.xp,50);assert(districtResult(c,districtPayload(c,null,cc)).lessons[1]);assert.equal(districtMerge(c,cc,cs).xp,50);
let ia=districtJourney(a,null,false),as=districtSnapshot(a,ia);as.done=['entry','awareness'];as.answers.awareness=[0,1];ia=districtMerge(a,ia,as);assert.equal(ia.xp,25);assert.equal(districtMerge(a,ia,as).xp,25);
let fd=districtJourney(f,null,false),ds=districtSnapshot(f,fd);ds.decisions.welcome=true;fd=districtMerge(f,fd,ds);assert(districtResult(f,districtPayload(f,null,fd)).lessons[0]);
let mm=districtJourney(m,null,false),ms=districtSnapshot(m,mm);ms.done=['enter','journey'];ms.furthest=2;ms.reviewed=[0,1];mm=districtMerge(m,mm,ms);assert(districtResult(m,districtPayload(m,null,mm)).lessons[0]);assert.equal(districtMerge(m,mm,ms).xp,mm.xp);
const fac={...districtPayload(c,null,{...cc,[DISTRICT_MARKER]:true}),module_id:c};
const linked=districtMergeLinked(c,null,fac);assert.equal(linked.xp,50);assert.equal(linked.answers.habitGoal,'Synthetic private goal');assert(!linked[DISTRICT_MARKER]);
const shell=read('public/classroom-district.js');assert(shell.includes('classic_district_vote'));assert(shell.includes('youtube-nocookie.com/embed/'));assert(shell.includes('identity.saveClassicDistrict'));assert(shell.includes("payload:{room,module:id,...payload}"));
const discovery=read('public/classic-course.html');assert(discovery.includes('shouldPlay=!state.classroomMode'));assert(discovery.includes('classroom_media'));
new vm.Script(read('public/classroom-district.js').replace(/^import .*;\n/gm,''));
console.log('PASS: 69 lessons, 47 approved group questions, four supplemental videos, all five native progress adapters, replay-safe points, account linking, classroom-only media and valid source scripts.');
