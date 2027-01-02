import fs from 'node:fs';
// Keep the classroom prompts tied to the approved Discovery source.
export function buildClassroomCatalog(data,root){
 const polls={};
 const add=(id,activity,title,question,options,extra={})=>{polls[id]={id,activity,title,question,options,...extra}};
 const activities={
  strengthLens:{page:3,label:'Strengths in Action',kind:'poll',defaultPoll:null},
  strengths:{page:4,label:'Discover your strengths',kind:'reflection'},
  valuesEveryday:{page:7,label:'Values in everyday life',kind:'poll',defaultPoll:'values-everyday'},
  valueMatch:{page:8,label:'Match the value',kind:'poll',defaultPoll:'match:0'},
  valueLens:{page:9,label:'Values in Action',kind:'poll',defaultPoll:'values-themes'},
  valueBalance:{page:10,label:'Balancing values and needs',kind:'poll',defaultPoll:'balance:0'},
  values:{page:11,label:'Core values reflection',kind:'reflection'},
  purposeThemes:{page:14,label:'Notice meaningful moments',kind:'poll',defaultPoll:'purpose-moments'},
  purposeLens:{page:15,label:'Explore your why',kind:'poll',defaultPoll:'purpose-themes'},
  purpose:{page:16,label:'Purpose reflection',kind:'reflection'},
  supportThemes:{page:20,label:'Identify barriers and resources',kind:'supportThemes'},
  support:{page:21,label:'Support reflection',kind:'reflection'},
  interest:{page:24,label:'O*NET Interest Profiler',kind:'interest'},
  nextQuest:{page:29,label:'Choose your next step',kind:'reflection'},
  feedback:{page:30,label:'Discovery feedback',kind:'feedback'}
 };
 const strengthKeys=['problem-solving-teaching','listening-communication','troubleshooting-persistence','creativity-digital-skills','teamwork-technical-thinking','helping-learning-patience','dependability-supporting-others'];
 data.strengthLens.forEach((x,i)=>add('strength:'+x.id,'strengthLens',x.title,'Do you notice a similar pattern in what engages you or comes naturally?', ['Yes — this feels like me','Sometimes — it depends on the situation',"Not yet — I haven't had much opportunity to use it","No — this doesn't really feel like me"],{imageKey:strengthKeys[i],cue:'Discuss what the people are doing and the evidence of possible strengths. Give everyone time to respond before revealing.'}));
 add('values-everyday','valuesEveryday','Values in everyday life','Which values stand out in your everyday life?',data.explorers[7].themes,{multi:true,cue:'Invite learners to notice multiple values in everyday choices. Different priorities are valid.'});
 data.matchCases.forEach((x,i)=>{
  const order=[[1,0,2],[2,1,0],[0,2,1]][i%3],options=[x[0],x[3],x[4]];
  add('match:'+i,'valueMatch','Match the value · Situation '+(i+1),'Which value is emphasized most directly?',order.map(j=>options[j]),{context:x[1],imageKey:'dc-v2-v03-match-'+data.matchArt[i],correct:order.indexOf(0),explanation:x[2],cue:'Read the situation without supplying the answer. Ask learners to choose, then reveal and explain the best match: '+x[0]+'. '+x[2]});
 });
 data.examples.forEach(x=>add('value:'+x[0],'valueLens',x[1],'How does this connect to you?',['This matters to me','Sometimes, depending on the situation','This is something I am working toward','Other values matter more to me'],{imageKey:x[0],cue:'Discuss the action and evidence. More than one value may be present; invite learners to connect it to themselves without judging priorities.'}));
 add('values-themes','valueLens','Values in Action · Meaningful values','Which values feel meaningful to you?',data.explorers[9].themes,{multi:true,cue:'After exploring examples, invite participants to select any values that feel meaningful. Open an illustrated card to switch to its individual question.'});
 data.conflicts.forEach((x,i)=>add('balance:'+i,'valueBalance',x[0],'What approach would you consider?',x[4].map(z=>z[0]),{context:x[1],imageKey:'dc-v2-v05-balance-'+['income','independence','schedule'][i],cue:'Discuss the values and practical needs involved. Reveal responses and explore the tradeoffs; there is no universally correct choice.',explanation:'There is no universally correct choice. Discuss the tradeoffs and resources that could make each approach realistic.'}));
 add('purpose-moments','purposeThemes','Notice meaningful moments','Which kinds of impact feel meaningful?',data.explorers[12].themes,{multi:true,cue:'Ask what becomes better as a result of an action, rather than whether the task itself is enjoyable.'});
 data.explorers[13].visualItems.forEach(x=>add('why:'+x.id,'purposeLens',x.title,'How meaningful is this possible impact or motivation to you?',['Very meaningful to me','Somewhat meaningful to me','I find meaning in other ways','I’m still figuring that out'],{imageKey:'dc-v2-p03-'+x.id,cue:'Point out who or what benefits from the action. Ask why the outcome might matter. Invite learners to respond before revealing.'}));
 add('purpose-themes','purposeLens','Explore your why · Possible motivations','Which possible motivations feel meaningful to you?',data.explorers[13].themes,{multi:true,cue:'Invite learners to choose possible motivations that repeat in their experiences. Open a card for an individual scenario response.'});
 // One teaching cue for every page, including non-interactive teaching and recap pages.
 const cues=[
 'Welcome learners, explain the shared display and phone connection, and emphasize that Discovery is exploration rather than a test. Personal reflections stay on devices; classroom choices may be shared as group results.',
 'Distinguish patterns of engagement from skills already mastered. Ask learners to notice what they return to voluntarily.',
 'Compare the three everyday scenes. Ask what the person enjoys about the experience and whether the pattern appears elsewhere.',
 'Compare feeling drained and engaged. Stress, timing and resources can affect both; neither feeling is a verdict on ability.',
 'Open one strength illustration at a time. Discuss the evidence, let learners answer on phones, reveal group results, and invite discussion.',
 'Ask learners to complete the individual strengths reflection on their phones. Allow quiet time; do not ask anyone to read a private story aloud.',
 'Invite participants to review their saved strength reflection on their devices and identify one skill to develop. Share voluntarily only.',
 'Explain that values are priorities rather than skills. Two people with similar strengths may make different decisions.',
 'Discuss the three scenes and eleven values. Invite learners to select the values they notice in their own life; multiple choices are welcome.',
 'Read each situation, invite a phone response and reveal the best match with its explanation. Use Next situation to move forward without voting on behalf of the group.',
 'Open each values card to discuss what matters and invite participants to respond. Return to All examples for the broader values selection.',
 'Compare the illustrative life stages without ranking people. For each balancing challenge, discuss values versus practical needs, reveal responses and consider tradeoffs.',
 'Allow participants to choose exactly five values, then one highest priority and a private reason. Track completion without projecting personal answers.',
 'Ask learners to use their own values snapshot when comparing work opportunities. Priorities can change as circumstances change.',
 'Distinguish strength (what I can do), value (what matters), purpose (why the outcome matters), and interest (what I enjoy).',
 'Compare building something new with making something better. Invite choices about the impact or motivation that feels meaningful.',
 'Open one of the eight purpose illustrations. Ask who benefits or what improves, allow responses, then reveal. Return to All examples for broader motivations.',
 'Give learners quiet time to complete the purpose reflection. A tentative motivation is fine; personal stories and written responses stay private.',
 'Invite learners to review their personal purpose and make a connection to strengths and values. Emphasize that purpose may evolve.',
 'Normalize support as part of progress, not a measure of ability. Describe available resources without promising eligibility or funding.',
 'Ask learners to recall strengths, values and motivation from their devices. Connect these to helpful people and resources without disclosing individual responses.',
 'Discuss practical, learning and people support. Let learners privately identify possible supports on phones; show only completion, not categories or circumstances.',
 'Allow quiet time for the support reflection. Do not request sensitive details in group discussion; offer an individual coach conversation.',
 'Ask learners to review their own support priority and consider one conversation with a coach. Never project personal barriers.',
 'Explain that interests describe activities someone may enjoy, not ability or career destiny. Ask learners to consider the activity itself.',
 'Allow time for all 30 O*NET activity ratings on phones. Participants may defer; track completion only. Do not ask learners to announce private profiles.',
 'Invite learners to review their personal RIASEC results. Discuss the six areas as starting points, not assignments or job recommendations.',
 'Connect strengths, values, purpose, support and interests to one realistic goal. Emphasize progress rather than a perfect plan.',
 'Invite learners to review the personal reflection responses on their phones. Do not project individual snapshots.',
 'Compare the vague goal and the specific, reachable example. Ask what makes a next step realistic and how it connects to a meaningful reason.',
 'Ask learners to choose one meaningful next step and explain why privately. Give time for completion and encourage a future coach conversation.',
 'Summarize Discovery and invite optional feedback on phones. Learners may opt in to sharing ratings as group totals; written comments remain private. Confirm completion without claiming individual account completion.'
 ];
 const interestAreas={R:['Realistic','Hands-on, practical activities and working with tools or materials.'],I:['Investigative','Exploring questions, studying information and solving problems.'],A:['Artistic','Design, creativity and expressing ideas.'],S:['Social','Helping, teaching or supporting people.'],E:['Enterprising','Leading, persuading, managing or taking initiative.'],C:['Conventional','Organizing information, records and structured tasks.']};
 const exports={CLASSROOM_ACTIVITIES:activities,CLASSROOM_POLLS:polls,CLASSROOM_CUES:cues,CLASSROOM_REFLECTIONS:data.activities,CLASSROOM_SUPPORT_THEMES:data.explorers[17].themes,CLASSROOM_INTEREST_ITEMS:data.onet,CLASSROOM_INTEREST_AREAS:interestAreas,CLASSROOM_INTEREST_LABELS:['Strongly dislike','Dislike','Unsure','Like','Strongly like'],CLASSROOM_FEEDBACK:['I can describe strengths I already use.','I understand how my values and motivation can influence a decision.','I know what my next step is.']};
 const file='// Generated from approved Classic Discovery curriculum and facilitated teaching cues.\n'+Object.entries(exports).map(([key,value])=>'export const '+key+'='+JSON.stringify(value,null,2)+';').join('\n')+'\n';
 fs.writeFileSync(new URL('public/classic-classroom-catalog.js',root),file);
}
