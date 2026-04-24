
const API='http://localhost:8080';
let transactions=[];
let editingId=null;
let barChartInst=null;
let donutChartInst=null;
let currentPage=1;
const PER_PAGE=10;

function getToken(){return localStorage.getItem('ff_token')||''}
function getUser(){try{return JSON.parse(localStorage.getItem('ff_user')||'{}')}catch{return{}}}
function authHeaders(){return{'Content-Type':'application/json','Authorization':'Bearer '+getToken()}}

function logout(){localStorage.clear();window.location.href='login.html'}

function initUI(){
  const u=getUser();
  const ini=u.name?u.name[0].toUpperCase():'U';
  document.getElementById('av').textContent=ini;
  document.getElementById('av2').textContent=ini;
  document.getElementById('greet-name').textContent='Olá, '+(u.name||'usuário')+'! 👋';
  const now=new Date();
  document.getElementById('tdate').textContent=now.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'});
}

function showPage(p){
  document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));
  document.querySelectorAll('.sidebar-icon').forEach(x=>x.classList.remove('active'));
  document.getElementById('page-'+p).classList.add('active');
  const idx={home:0,transactions:1};
  document.querySelectorAll('.sidebar-icon')[idx[p]]?.classList.add('active');
  if(p==='transactions')renderTable();
}

function toast(msg,type='success'){
  const el=document.getElementById('toast');
  el.textContent=msg;el.className='toast '+type+' show';
  setTimeout(()=>el.classList.remove('show'),2800);
}

async function fetchTransactions(){
  try{
    const r=await fetch(`${API}/transaction`,{headers:authHeaders()});
    if(r.status===401){logout();return;}
    if(!r.ok)throw new Error('Erro ao buscar transações');
    const d=await r.json();
    transactions=Array.isArray(d)?d:(d.content||d.data||[]);
    renderDashboard();
  }catch(e){
    toast('Erro ao carregar dados: '+e.message,'error');
    transactions=[];renderDashboard();
  }
}

function fmtVal(v){return '$'+Math.abs(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}
function fmtDate(s){if(!s)return'—';try{return new Date(s).toLocaleDateString('pt-BR')}catch{return s}}

function renderDashboard(){
  const income=transactions.filter(t=>t.type==='INCOME');
  const expense=transactions.filter(t=>t.type==='EXPENSE');
  const totalIncome=income.reduce((a,t)=>a+(+t.amount||0),0);
  const totalExpense=expense.reduce((a,t)=>a+(+t.amount||0),0);
  const profit=totalIncome-totalExpense;

  document.getElementById('s-total').textContent=fmtVal(totalIncome);
  document.getElementById('s-count').textContent=transactions.length;
  document.getElementById('s-exp').textContent=fmtVal(totalExpense);
  document.getElementById('s-profit').textContent=(profit>=0?'':'-')+fmtVal(profit);
  document.getElementById('b-pending').innerHTML=`${transactions.length} <span>total</span>`;
  document.getElementById('b-income').innerHTML=`${income.length} <span>entradas</span>`;
  document.getElementById('b-income-detail').textContent='Total: '+fmtVal(totalIncome);
  document.getElementById('b-expense').innerHTML=`${expense.length} <span>saídas</span>`;
  document.getElementById('b-expense-detail').textContent='Total: '+fmtVal(totalExpense);
  document.getElementById('os-new').textContent=transactions.length;
  document.getElementById('os-income').textContent=income.length;
  document.getElementById('os-exp').textContent=expense.length;
  document.getElementById('os-total-count').textContent=transactions.length;

  renderBarChart();
  renderDonut(income,expense,totalIncome,totalExpense);
}

function renderBarChart(){
  const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const incomeByMonth=Array(12).fill(0);
  const expByMonth=Array(12).fill(0);
  transactions.forEach(t=>{
    const d=t.date||t.createdAt;if(!d)return;
    const m=new Date(d).getMonth();
    if(t.type==='INCOME')incomeByMonth[m]+=(+t.amount||0);
    else expByMonth[m]+=(+t.amount||0);
  });
  const ctx=document.getElementById('barChart').getContext('2d');
  if(barChartInst)barChartInst.destroy();
  barChartInst=new Chart(ctx,{
    type:'bar',
    data:{labels:months,datasets:[
      {label:'Receita',data:incomeByMonth,backgroundColor:'rgba(59,130,246,.6)',borderRadius:5,borderSkipped:false},
      {label:'Despesa',data:expByMonth,backgroundColor:'rgba(248,113,113,.4)',borderRadius:5,borderSkipped:false}
    ]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{
      x:{grid:{color:'#1a1a1a'},ticks:{color:'#5a5a5a',font:{size:10}}},
      y:{grid:{color:'#1a1a1a'},ticks:{color:'#5a5a5a',font:{size:10},callback:v=>'$'+v.toLocaleString()}}
    }}
  });
}

function renderDonut(income,expense,ti,te){
  const cats={};
  transactions.forEach(t=>{const c=t.category||'Outros';cats[c]=(cats[c]||0)+(+t.amount||0);});
  const labels=Object.keys(cats).slice(0,5);
  const vals=labels.map(l=>cats[l]);
  const colors=['#3b82f6','#10b981','#f59e0b','#8b5cf6','#f87171'];
  const ctx=document.getElementById('donutChart').getContext('2d');
  if(donutChartInst)donutChartInst.destroy();
  donutChartInst=new Chart(ctx,{
    type:'doughnut',
    data:{labels,datasets:[{data:vals,backgroundColor:colors,borderWidth:0,hoverOffset:4}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>`${ctx.label}: ${fmtVal(ctx.raw)}`}}},cutout:'70%'}
  });
  const leg=document.getElementById('donut-legend');
  const total=vals.reduce((a,b)=>a+b,0)||1;
  leg.innerHTML=labels.map((l,i)=>`<div class="legend-item"><div class="legend-dot" style="background:${colors[i]}"></div><span>${l}</span><span class="legend-pct">${Math.round(vals[i]/total*100)}%</span></div>`).join('');
}

let filteredTx=[];
function filterTable(){
  const q=document.getElementById('search-input').value.toLowerCase();
  const type=document.getElementById('filter-type').value;
  const sort=document.getElementById('sort-by').value;
  filteredTx=transactions.filter(t=>{
    const matchQ=!q||(t.description||'').toLowerCase().includes(q)||(t.category||'').toLowerCase().includes(q);
    const matchType=!type||t.type===type;
    return matchQ&&matchType;
  });
  filteredTx.sort((a,b)=>{
    if(sort==='date-desc')return new Date(b.date||b.createdAt||0)-new Date(a.date||a.createdAt||0);
    if(sort==='date-asc')return new Date(a.date||a.createdAt||0)-new Date(b.date||b.createdAt||0);
    if(sort==='amount-desc')return(+b.amount||0)-(+a.amount||0);
    if(sort==='amount-asc')return(+a.amount||0)-(+b.amount||0);
    return 0;
  });
  currentPage=1;
  renderTable();
}

function renderTable(){
  filteredTx=filteredTx.length?filteredTx:[...transactions];
  const total=filteredTx.length;
  const pages=Math.ceil(total/PER_PAGE)||1;
  const slice=filteredTx.slice((currentPage-1)*PER_PAGE,currentPage*PER_PAGE);
  const tbody=document.getElementById('tx-table-body');
  if(!slice.length){tbody.innerHTML='<tr class="empty-row"><td colspan="7">Nenhuma transação encontrada.</td></tr>';return;}
  tbody.innerHTML=slice.map(t=>`
    <tr>
      <td class="td-id">#${t.id||'—'}</td>
      <td>${t.description||'—'}</td>
      <td>${t.category||'—'}</td>
      <td><span class="td-type ${t.type==='INCOME'?'td-income':'td-expense'}">${t.type==='INCOME'?'Receita':'Despesa'}</span></td>
      <td class="${t.type==='INCOME'?'td-amount-pos':'td-amount-neg'}">${t.type==='INCOME'?'+':'-'}${fmtVal(t.amount)}</td>
      <td>${fmtDate(t.date||t.createdAt)}</td>
      <td><div class="action-btns">
        <button class="act-btn" onclick="editTx(${t.id})" title="Editar">✏</button>
        <button class="act-btn del" onclick="deleteTx(${t.id})" title="Excluir">🗑</button>
      </div></td>
    </tr>
  `).join('');
  document.getElementById('pg-info').textContent=`${total} transações`;
  const pg=document.getElementById('pg-btns');
  pg.innerHTML='';
  for(let i=1;i<=pages;i++){
    const b=document.createElement('button');
    b.className='pg-btn'+(i===currentPage?' active':'');
    b.textContent=i;b.onclick=()=>{currentPage=i;renderTable()};
    pg.appendChild(b);
  }
}

function openModal(tx=null){
  editingId=tx?tx.id:null;
  document.getElementById('modal-title').textContent=tx?'Editar Transação':'Nova Transação';
  document.getElementById('m-id').value=tx?.id||'';
  document.getElementById('m-desc').value=tx?.description||'';
  document.getElementById('m-amount').value=tx?.amount||'';
  document.getElementById('m-type').value=tx?.type||'INCOME';
  document.getElementById('m-cat').value=tx?.category||'';
  const d=tx?.date||tx?.createdAt;
  document.getElementById('m-date').value=d?d.split('T')[0]:new Date().toISOString().split('T')[0];
  document.getElementById('modal').classList.add('show');
}
function closeModal(){document.getElementById('modal').classList.remove('show');editingId=null;}

async function saveTransaction(){
  const desc=document.getElementById('m-desc').value.trim();
  const amount=parseFloat(document.getElementById('m-amount').value);
  const type=document.getElementById('m-type').value;
  const category=document.getElementById('m-cat').value.trim();
  const date=document.getElementById('m-date').value;
  if(!desc||isNaN(amount)||!date){toast('Preencha todos os campos.','error');return;}
  const body={description:desc,amount,type,category,date};
  try{
    let r;
    if(editingId){
      r=await fetch(`${API}/transaction/${editingId}`,{method:'PUT',headers:authHeaders(),body:JSON.stringify(body)});
    } else {
      r=await fetch(`${API}/transaction`,{method:'POST',headers:authHeaders(),body:JSON.stringify(body)});
    }
    if(r.status===401){logout();return;}
    if(!r.ok){const e=await r.json();throw new Error(e.message||'Erro ao salvar');}
    closeModal();toast(editingId?'Transação atualizada!':'Transação criada!');
    await fetchTransactions();renderTable();
  }catch(e){toast(e.message,'error');}
}

function editTx(id){
  const tx=transactions.find(t=>t.id===id||t.id===String(id));
  if(tx)openModal(tx);
}

async function deleteTx(id){
  if(!confirm('Excluir esta transação?'))return;
  try{
    const r=await fetch(`${API}/transaction/${id}`,{method:'DELETE',headers:authHeaders()});
    if(r.status===401){logout();return;}
    if(!r.ok)throw new Error('Erro ao excluir');
    toast('Transação excluída.');
    await fetchTransactions();renderTable();
  }catch(e){toast(e.message,'error');}
}

document.getElementById('modal').addEventListener('click',function(e){if(e.target===this)closeModal();});

initUI();
fetchTransactions();
filteredTx=[...transactions];