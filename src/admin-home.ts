// Mobile and desktop use the same admin routes and actions.
const paths={
 Overview:'M3 10 12 3l9 7v11h-7v-7h-4v7H3Z',
 Students:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2M18 5q6 4 0 7m1 3q4 1 3 6',
 Payments:'M2 5h20v14H2zM2 10h20M6 15h4',
 Courses:'M12 6q-5-4-10-2v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15',
 More:'M5 12h.1M12 12h.1M19 12h.1',
 Editor:'M15 5l4 4M3 21l5-1L22 6l-4-4L4 16ZM13 21h9',
 Receipt:'M5 22V2l3 2 4-2 4 2 3-2v20l-3-2-4 2-4-2ZM9 8h6m-6 4h6m-6 4h3',
 Link:'M10 14a4 4 0 0 0 6 0l4-4a4 4 0 1 0-6-6l-2 2M14 10a4 4 0 0 0-6 0l-4 4a4 4 0 1 0 6 6l2-2',
 View:'M2 12q10-16 20 0-10 16-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 Chat:'M21 11a9 9 0 0 1-13 8l-6 2 2-6a9 9 0 1 1 17-4Z'
};
function symbol(key:keyof typeof paths){
 return '<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="'+(key==='More'?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>';
}
export function phoneMenu(selected:string){
 const tabs=['Overview','Students','Payments','Courses','More'] as const;
 const active=tabs.find(t=>t===selected)||'More';
 return `<nav class="phone-tabs" aria-label="Admin">${tabs.map(name=>`<button type="button" data-tab="${name}" ${active===name?'aria-current="page"':''}>${symbol(name)}${name==='Overview'?'Home':name}</button>`).join('')}</nav>
 <dialog class="admin-more" aria-labelledby="more-title">
  <form method="dialog"><h2 id="more-title">More</h2><button aria-label="Close">×</button></form>
  <button data-tab="Website editor">Website editor</button><a href="/admin/chat/">Chat</a>
  <button data-tab="Storage">Storage</button><a href="/" target="_blank" rel="noopener">View site ↗</a>
  <button data-tab="logout">Sign out</button>
 </dialog>`;
}
export type Summary={
 dueCount?:number;linkPending?:number;cleanupPending?:number;scheduleTime?:string;
 admissionOpen?:boolean;classes?:{time:string;total:number}[];
 total:number;pending:number;approved:number;rejected:number;today:number;photoBytes:number;photos:number
};
export function dashboard(s:Summary,escape:(v:unknown)=>string){
 const row=(id:string,icon:keyof typeof paths,label:string,n?:number)=>
  `<button type="button" id="${id}">${symbol(icon)}<span>${label}</span>${typeof n==='number'?'<b>'+n+'</b>':''}<i aria-hidden="true">›</i></button>`;
 const stats=[['Total students',s.total],['Pending',s.pending],['Approved',s.approved],['Last 24 hours',s.today]];
 return `<section class="dash">
  <div class="dash-title"><h1>${symbol('View')}Overview</h1><a href="/" target="_blank" rel="noopener">View site ↗</a></div>
  <a href="/schedule/" class="class-summary" target="_blank" rel="noopener">
   <h2>Foundation Course</h2>
   ${s.admissionOpen===undefined?'':'<span class="'+(s.admissionOpen?'open':'')+'">'+(s.admissionOpen?'Admissions open':'Admissions paused')+'</span>'}
   <div>${s.classes?.map(c=>'<div><strong>'+escape(c.time)+'</strong>'+c.total+' student'+(c.total===1?'':'s')+'</div>').join('')||escape(s.scheduleTime||'View schedule ↗')}</div>
  </a>
  <div class="dash-grid"><section><h2>Needs attention</h2><div class="task-rows">
    ${row('newApps','Students','New applications',s.pending)}
    ${row('pendingDues','Payments','Pending payments',s.dueCount)}
    ${row('pendingLinks','Link','Class links to send',s.linkPending)}
    ${s.cleanupPending?row('cleanPhotos','Editor','Photo cleanup',s.cleanupPending):''}
  </div></section>
  <section><h2>Quick actions</h2>
   <div class="task-tiles">
    <button type="button" id="overviewPayment">${symbol('Receipt')}Record payment</button>
    <button type="button" id="quickCourse">${symbol('Courses')}Add course</button>
   </div>
   <div class="task-rows">${row('quickEditor','Editor','Website editor')}<a href="/admin/chat/">${symbol('Chat')}<span>Chat</span><i aria-hidden="true">›</i></a></div>
  </section></div>
  <div class="stats">${stats.map(([l,v])=>'<div class="card"><div class="stat-label">'+l+'</div><div class="stat-value">'+escape(v)+'</div></div>').join('')}</div>
  <button class="under" id="pendingChanges">Corrections</button>
 </section>`;
}
