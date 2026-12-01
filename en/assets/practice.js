const Practice = (()=>{
 function csvCell(value) {
   let text = String(value ?? '');
   const isNumber = typeof value === 'number' || /^[+-]?\d+(?:\.\d+)?$/.test(text);
   if (!isNumber && /^[\s\uFEFF]*[=+@-]/.test(text)) text = "'" + text;
   return '"' + text.replace(/"/g,'""') + '"';
 }
 const csv = rows => '\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
 function download(name,rows){let a=document.createElement('a');let u=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 const escAttr=v=>String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
 const field=(id,label,value='')=>`<label>${label}<input data-field="${id}" value="${escAttr(value)}"></label>`;
 const tri=(id,label)=>`<label>${label}<select data-field="${id}"><option value="pending">Not decided</option><option value="yes">Yes</option><option value="no">No</option></select></label>`;
 const valid=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(keys.filter(k=>typeof v[k]==='string').map(k=>[k,v[k].slice(0,12000)])):undefined;
 return {csv,download,field,tri,valid};
})();
