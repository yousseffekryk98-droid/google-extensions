const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const forms=[{}];
let position=0, changes=0;
function radio(name, label, value, question, checked=false, shown=true) {
  const pos=position++;
  const el={name,value,id:name+'-'+value,form:forms[0],tagName:'INPUT',checked,disabled:false,isConnected:true,labels:[{innerText:label}],
    getClientRects:()=>shown?[{}]:[],getAttribute:()=>null,
    closest:()=>({querySelectorAll:()=>[{tagName:'LEGEND',innerText:question,contains:()=>false}],getAttribute:()=>null}),
    compareDocumentPosition(other){return pos<other.pos?4:2},pos,
    click(){for(const r of radios)if(r.name===name)r.checked=false;this.checked=true;changes++}
  };
  return el;
}
const radios=[
  radio('q1','أوافق بشدة','a','شرح المحاضرات واضح'),
  radio('q1','أوافق','b','شرح المحاضرات واضح'),
  radio('q2','Disagree','x','Course resources'),
  radio('q2','Agree','y','Course resources'),
  radio('q3','Yes','1','Unchanged',true),
  radio('q3','No','2','Unchanged'),
  radio('hidden','Yes','1','Hidden',false,false),
  radio('hidden','No','2','Hidden',false,false)
];
const select={name:'rating',id:'q4',form:forms[0],tagName:'SELECT',selectedIndex:0,isConnected:true,disabled:false,multiple:false,pos:position++,
  labels:[{innerText:'Rating'}],getClientRects:()=>[{}],getAttribute:()=>null,closest:()=>null,
  options:['Choose','Good','Excellent'].map((label,i)=>({label,value:String(i),disabled:false,parentElement:{tagName:'SELECT'}})),
  dispatchEvent(){changes++},compareDocumentPosition(other){return this.pos<other.pos?4:2}};
const document={forms,querySelectorAll:s=>s.includes('radio')?radios:[select]};
const ctx=vm.createContext({document,location:{href:'https://example.test/feedback'},getComputedStyle:()=>({visibility:'visible'}),Node:{DOCUMENT_POSITION_FOLLOWING:4},Event:class{}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../page.js'),'utf8'),ctx);
const call=(action,payload)=>JSON.parse(JSON.stringify(ctx.feedbackPage(action,payload)));
const scan=call('scan');
assert.equal(scan.items.length,4);
assert.equal(scan.items[0].question,'شرح المحاضرات واضح');
assert.equal(scan.items[0].options[0].label,'أوافق بشدة');
assert.equal(scan.items[3].question,'Rating');
const choices={[scan.items[0].key]:'0',[scan.items[1].key]:'1',[scan.items[3].key]:'2'};
const payload={url:scan.url,signature:scan.signature,choices};
assert.equal(call('apply',{...payload,url:'different'}).stale,true);
assert.deepEqual(call('apply',payload),{applied:3,failures:[],stale:false});
assert.equal(radios[0].checked,true);
assert.equal(radios[3].checked,true);
assert.equal(radios[4].checked,true);
assert.equal(select.selectedIndex,2);
assert.equal(changes,4);
radios[0].value='changed';
assert.equal(call('apply',payload).stale,true);
console.log('PASS: mocked DOM scanning, independent answers, Arabic labels, unchanged groups, dropdowns, changes, stale forms.');
