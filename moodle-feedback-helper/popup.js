const $ = id => document.getElementById(id);
let tabId, scan, choices = Object.create(null), busy = false;
const normalize = text => String(text).normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const status = (message,error=false) => { $('status').textContent=message; $('status').classList.toggle('error',error); };
function buttons() {
  const n=Object.keys(choices).length;
  $('count').textContent=n+' selected';
  $('apply').disabled=busy || !n;
  $('bulkApply').disabled=busy || !$('bulkAnswer').value;
  $('refresh').disabled=busy;
  for(const el of $('questions').querySelectorAll('select')) el.disabled=busy;
}
function option(value,text) { const o=document.createElement('option'); o.value=value; o.textContent=text; o.dir='auto'; return o; }
function render() {
  $('questions').replaceChildren();
  $('bulkAnswer').replaceChildren(option('','Choose an answer'));
  const allLabels=new Map();
  scan.items.forEach((q,i)=>{
    const article=document.createElement('article');article.className='question';
    const label=document.createElement('label'); label.htmlFor='q'+i; label.dir='auto';label.textContent=q.question;
    const select=document.createElement('select');select.id='q'+i;select.dir='auto';
    select.append(option('','Leave unchanged'));
    for(const opt of q.options) {
      select.append(option(opt.id,opt.label));
      const norm=normalize(opt.label); if(norm && !allLabels.has(norm)) allLabels.set(norm,opt.label);
    }
    select.value=choices[q.key]??'';
    select.addEventListener('change',()=>{if(select.value==='')delete choices[q.key];else choices[q.key]=select.value;buttons();});
    const current=document.createElement('p');current.className='current';current.dir='auto';
    current.textContent='Current: '+(q.options.find(o=>o.id===q.current)?.label || 'No answer selected');
    article.append(label,select,current); $('questions').append(article);
  });
  for(const [norm,label] of allLabels) $('bulkAnswer').append(option(norm,label));
  $('bulk').hidden=!scan.items.length;
  buttons();
}
async function inject(action,payload) {
  const [res]=await chrome.scripting.executeScript({target:{tabId},func:feedbackPage,args:[action,payload??null]});
  if(!res || !res.result) throw new Error('No response from page');
  return res.result;
}
async function refresh() {
  busy=true; choices=Object.create(null);scan=null;$('questions').replaceChildren();$('bulk').hidden=true;buttons();status('Scanning the current page…');
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.id)throw new Error('No active tab');
    tabId=tab.id;scan=await inject('scan');
    render();
    status(scan.items.length ? scan.items.length+' questions found. Choose only what you want to change.' : 'No visible radio or dropdown questions found. Open the feedback questions page and rescan.');
  } catch {status('Cannot access this page. Open the Moodle feedback form, then click the extension again.',true);}
  finally {busy=false;buttons();}
}
$('bulkAnswer').addEventListener('change',buttons);
$('bulkApply').addEventListener('click',()=>{
  const label=$('bulkAnswer').value;if(!label || !scan)return;
  let matched=0;
  scan.items.forEach((q,i)=>{
    const options=q.options.filter(o=>normalize(o.label)===label);
    if(options.length!==1)return;
    choices[q.key]=options[0].id; $('q'+i).value=options[0].id;matched++;
  });
  status('Bulk choice set for '+matched+' matching questions. Review and adjust individually.');buttons();
});
$('refresh').addEventListener('click',refresh);
$('apply').addEventListener('click',async()=>{
  if(!scan || busy)return;
  busy=true;buttons();status('Applying your selected answers…');
  try {
    const result=await inject('apply',{url:scan.url,signature:scan.signature,choices});
    if(result.stale){status('The form changed. Rescan and choose your answers again.',true);return;}
    const failures=result.failures.length;
    scan=await inject('scan');choices=Object.create(null);render();
    status(result.applied+' selected answers applied.'+(failures?' '+failures+' could not be applied.':'')+' Review the form on Moodle and submit manually.',Boolean(failures));
  }catch {status('Could not verify the result. Review the open Moodle page before trying again.',true);}
  finally {busy=false;buttons();}
});
refresh();
