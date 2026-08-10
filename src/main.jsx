import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Home,GraduationCap,Lightbulb,WalletCards,Wrench,Settings,Plus,Trash2,Pencil,Download,Upload,CheckCircle2,AlertTriangle,Menu,X,ChevronLeft,ChevronRight,Save,RotateCcw,Database,Moon,Sun,Droplets,Gauge,CreditCard,Cloud,LogOut,RefreshCw,LockKeyhole} from 'lucide-react';
import './styles.css';
import {supabase,supabaseConfigured} from './supabase.js';

const KEY='pthanh_personal_hub_v2';
const THEME_KEY='pthanh_personal_hub_theme';
const emptyState={
  version:6,
  utilitySettings:{rent:0,electricPrice:0,waterPrice:0},
  utilityReadings:[],
  debtTrackers:[],
  fixedExpenses:[],
  debtPayments:[],
  maintenance:[],
  battery:{deviceName:'',replacementDate:'',installationStatus:'',modelName:'',ctLabel:'',ctChip:'',barcode:'',mfgDate:'',designCapacity:'',fullChargeCapacity:'',cycleCount:'',temperature:'',notes:''},
  semesters:[],forecasts:[]
};
const uid=()=>crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`;
const clone=o=>JSON.parse(JSON.stringify(o));
const money=n=>new Intl.NumberFormat('vi-VN').format(Number(n||0))+' ₫';
const n2=n=>(Math.round((Number(n||0)+Number.EPSILON)*100)/100).toFixed(2);
const today=()=>new Date().toISOString().slice(0,10);
const score10to4=s=>s>=9.5?4:s>=8.5?3.8:s>=8?3.5:s>=7?3:s>=6.5?2.5:s>=5.5?2:s>=5?1.5:s>=4?1:0;
const letter=s=>{const g=score10to4(s);return g>=4?'A+':g>=3.8?'A':g>=3.5?'B+':g>=3?'B':g>=2.5?'C+':g>=2?'C':g>=1.5?'D+':g>=1?'D':'F'};
const gradingType=s=>s.gradingType||'regular';
const historicalScores={
  'Anh văn căn bản 1':[5.9,6.2],'Đại số tuyến tính':[6.5,6.7],'Nhập môn công nghệ phần mềm':[8.0,7.5],'Giải tích 1':[9.3,5.5],'Triết học Mác - Lênin':[7.0,9.5],'Ngôn ngữ lập trình 1':[6.0,7.5],
  'Pháp luật đại cương':[7.5,9.5],'Kỹ thuật lập trình':[8.5,6.5],'Anh văn căn bản 2':[4.5,3.5],'Giải tích 2':[7.0,3.8],'Kinh tế chính trị Mác - Lênin':[7.8,8.0],'Đổi mới sáng tạo và khởi nghiệp':[7.5,6.5],'Ngôn ngữ lập trình 2':[10.0,4.5],
  'Anh văn căn bản 3':[8.5,8.0],'Toán rời rạc':[9.2,6.0],'Cơ sở dữ liệu':[8.0,4.5],'Lập trình hướng đối tượng':[10.0,4.5],'Cấu trúc dữ liệu':[10.0,6.0],'Chủ nghĩa xã hội khoa học':[8.0,9.0],
  'Xác suất và thống kê':[8.7,6.0],'Kiến trúc máy tính':[9.0,3.0],'Hệ quản trị cơ sở dữ liệu':[7.3,5.5],'Phân tích và thiết kế hệ thống thông tin':[6.0,6.5],'Giải thuật':[9.3,7.5],'Tư tưởng Hồ Chí Minh':[8.7,8.5],'Logic học':[6.8,6.5],
  'Hệ điều hành':[8.8,6.3],'Mạng máy tính':[8.5,6.0],'Lập trình Web':[9.3,8.5],'Lịch sử Đảng Cộng sản Việt Nam':[8.0,5.3],
  'Kiến trúc phần mềm':[8.8,8.0],'Ngôn ngữ mô hình hóa UML':[9.4,8.8],'Phương pháp nghiên cứu trong công nghệ thông tin':[10.0,8.3],'Hệ thống và công nghệ Web':[9.0,6.5],
  'Quản trị dự án công nghệ thông tin':[8.9,8.9],'Công nghệ XML và ứng dụng':[9.5,9.5],'Tin học văn phòng nâng cao':[9.0,9.3],'Các nền tảng hệ thống thông minh':[8.5,6.0]
};
const finalScore=s=>{
  const type=gradingType(s);
  if(type==='project') return s.final===''||s.final==null?null:Math.round(Number(s.final)*10)/10;
  if(type==='official') return s.officialScore===''||s.officialScore==null?null:Math.round(Number(s.officialScore)*10)/10;
  return s.mid===''||s.mid==null||s.final===''||s.final==null?null:Math.round((Number(s.mid)*.4+Number(s.final)*.6)*10)/10;
};
const scoredSubjects=sem=>(sem.subjects||[]).filter(s=>finalScore(s)!==null);
function semesterStats(sem){const subs=scoredSubjects(sem);let tc=0,sum10=0,sum4=0,pass=0;for(const s of subs){const cr=Number(s.credits||0),sc=finalScore(s);tc+=cr;sum10+=sc*cr;sum4+=score10to4(sc)*cr;if(sc>=4)pass+=cr}return{tc,pass,g10:tc?sum10/tc:0,g4:tc?sum4/tc:0};}
function cumulativeStats(sems){let tc=0,pass=0,sum10=0,sum4=0;for(const sem of sems)for(const s of scoredSubjects(sem)){const cr=Number(s.credits||0),sc=finalScore(s);tc+=cr;if(sc>=4){pass+=cr;sum10+=sc*cr;sum4+=score10to4(sc)*cr}}return{registered:tc,pass,debt:tc-pass,g10:pass?sum10/pass:0,g4:pass?sum4/pass:0};}
const semesterRank=sem=>{const y=Number(String(sem.schoolYear||'0').split('-')[0])||0;const name=String(sem.semesterName||'').toUpperCase();const m=name.match(/HK\s*(\d+)/);return y*10+(m?Number(m[1]):0)};
const chronological=sems=>[...(sems||[])].sort((a,b)=>semesterRank(a)-semesterRank(b));
const newestFirst=sems=>[...(sems||[])].sort((a,b)=>semesterRank(b)-semesterRank(a));
function migrateData(raw={}){
  const d={...clone(emptyState),...raw};
  d.utilitySettings={...emptyState.utilitySettings,...(raw.utilitySettings||{})};
  d.utilityReadings=(raw.utilityReadings||[]).map(x=>({...x}));
  d.fixedExpenses=(raw.fixedExpenses||[]).map(x=>({...x,active:x.active!==false}));
  d.debtTrackers=(raw.debtTrackers||[]).map(t=>({...t,type:'loan',totalDebt:Number(t.totalDebt||0)}));
  let normalizedPayments=(raw.debtPayments||[]).map(p=>{
    const trackerName=p.tracker||'';
    const tracker=d.debtTrackers.find(t=>t.id===p.trackerId||t.name===trackerName);
    return {...p,type:p.type||(trackerName?'loan':'regular'),trackerId:p.trackerId||tracker?.id||'',tracker:trackerName||tracker?.name||''};
  });
  if(!d.fixedExpenses.length){
    const groups=new Map();
    normalizedPayments.filter(p=>p.type==='regular'&&!p.tracker).forEach(p=>{const k=`${p.name}__${Number(p.amount||0)}`;groups.set(k,[...(groups.get(k)||[]),p])});
    for(const items of groups.values())if(items.length>=3){const f={id:uid(),name:items[0].name,amount:Number(items[0].amount||0),active:true};d.fixedExpenses.push(f);const ids=new Set(items.map(x=>x.id));normalizedPayments=normalizedPayments.map(p=>ids.has(p.id)?{...p,type:'fixed',fixedId:f.id}:p)}
  }
  d.debtPayments=normalizedPayments;
  d.maintenance=(raw.maintenance||[]).map(l=>({...l,category:l.category||(String(l.activity||'').toLowerCase().includes('nhớt')?'oil':'repair'),location:l.location||''}));
  d.semesters=(raw.semesters||[]).map(sem=>({...sem,subjects:(sem.subjects||[]).map(s=>{
    if(gradingType(s)==='project' && (s.final===''||s.final==null) && s.mid!=='' && s.mid!=null) return {...s,final:s.mid,mid:''};
    if(gradingType(s)==='official' && historicalScores[s.name]) return {...s,mid:historicalScores[s.name][0],final:historicalScores[s.name][1]};
    return {...s};
  })}));
  d.forecasts=(raw.forecasts||[]).map(sem=>({...sem,subjects:(sem.subjects||[]).map(s=>{
    if(gradingType(s)==='project' && (s.final===''||s.final==null) && s.mid!=='' && s.mid!=null) return {...s,final:s.mid,mid:''};
    return {...s};
  })}));
  d.version=6;
  return d;
}
const hasMeaningfulData=d=>(d.semesters?.length||d.forecasts?.length||d.utilityReadings?.length||d.debtPayments?.length||d.fixedExpenses?.length||d.debtTrackers?.length||d.maintenance?.length);
function useCloudStore(user){
  const [data,setDataState]=useState(()=>{try{return migrateData(JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{return clone(emptyState)}});
  const [cloudReady,setCloudReady]=useState(false);
  const [syncing,setSyncing]=useState(false);
  const [syncError,setSyncError]=useState('');
  const lastRemoteRef=useRef('');
  const saveTimer=useRef(null);
  const suppressSave=useRef(true);

  const saveCloud=async(next)=>{
    if(!user||!supabaseConfigured)return false;
    setSyncing(true);setSyncError('');
    const {data:row,error}=await supabase.from('personal_hub_state')
      .upsert({user_id:user.id,data:next},{onConflict:'user_id'})
      .select('updated_at').single();
    if(error)setSyncError(error.message||'Không thể đồng bộ');
    else if(row?.updated_at)lastRemoteRef.current=row.updated_at;
    setSyncing(false);
    return !error;
  };

  const pullCloud=async({force=false}={})=>{
    if(!user||!supabaseConfigured)return;
    setSyncing(true);setSyncError('');
    const {data:row,error}=await supabase.from('personal_hub_state')
      .select('data,updated_at').eq('user_id',user.id).maybeSingle();
    if(error){setSyncError(error.message||'Không thể tải dữ liệu cloud');setSyncing(false);setCloudReady(true);return;}
    if(row?.data){
      if(force||!lastRemoteRef.current||row.updated_at!==lastRemoteRef.current){
        suppressSave.current=true;
        const migrated=migrateData(row.data);
        setDataState(migrated);
        localStorage.setItem(KEY,JSON.stringify(migrated));
        lastRemoteRef.current=row.updated_at||'';
        queueMicrotask(()=>{suppressSave.current=false});
      }
    }else{
      let local;
      try{local=migrateData(JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{local=clone(emptyState)}
      const initial=hasMeaningfulData(local)?local:clone(emptyState);
      await saveCloud(initial);
      suppressSave.current=true;
      setDataState(initial);
      queueMicrotask(()=>{suppressSave.current=false});
    }
    setSyncing(false);setCloudReady(true);
  };

  useEffect(()=>{
    suppressSave.current=true;
    setCloudReady(false);
    pullCloud({force:true}).finally(()=>setTimeout(()=>{suppressSave.current=false},0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[user?.id]);

  useEffect(()=>{
    localStorage.setItem(KEY,JSON.stringify(data));
    if(!user||!cloudReady||suppressSave.current)return;
    clearTimeout(saveTimer.current);
    saveTimer.current=setTimeout(()=>saveCloud(data),650);
    return()=>clearTimeout(saveTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[data,user?.id,cloudReady]);

  useEffect(()=>{
    if(!user||!cloudReady)return;
    const onFocus=()=>pullCloud();
    window.addEventListener('focus',onFocus);
    const timer=setInterval(()=>{if(document.visibilityState==='visible')pullCloud()},30000);
    return()=>{window.removeEventListener('focus',onFocus);clearInterval(timer)};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[user?.id,cloudReady]);

  const setData=updater=>setDataState(prev=>migrateData(typeof updater==='function'?updater(prev):updater));
  return{data,setData,cloudReady,syncing,syncError,pullCloud,saveCloud};
}

function Card({title,value,sub,icon:Icon,tone='blue'}){return <div className={`metric ${tone}`}><div><small>{title}</small><strong>{value}</strong>{sub&&<span>{sub}</span>}</div><Icon size={26}/></div>}
function Empty({text}){return <div className="empty"><Database size={34}/><p>{text}</p></div>}
function Modal({open,onClose,title,children,wide=false}){if(!open)return null;return <div className="modal-bg" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className={`modal ${wide?'wide':''}`}><div className="modal-head"><h3>{title}</h3><button className="icon" onClick={onClose}><X/></button></div>{children}</div></div>}
function Field({label,...p}){return <label className="field"><span>{label}</span><input {...p}/></label>}
function SelectField({label,children,...p}){return <label className="field"><span>{label}</span><select {...p}>{children}</select></label>}

function Dashboard({data,setPage}){
  const cum=cumulativeStats(data.semesters);
  const latest=[...data.utilityReadings].sort((a,b)=>b.year-a.year||b.month-a.month)[0];
  const util=latest?((latest.electricNew-latest.electricOld)*latest.electricPrice+(latest.waterNew-latest.waterOld)*latest.waterPrice+latest.rent):0;
  const now=new Date();
  const payments=data.debtPayments.filter(p=>p.year===now.getFullYear()&&p.month===now.getMonth()+1&&!p.paid);
  const debt=payments.reduce((a,p)=>a+Number(p.amount||0),0);
  const lastM=[...data.maintenance].sort((a,b)=>b.date.localeCompare(a.date))[0];
  return <div className="stack"><section className="hero"><div><span className="eyebrow">PERSONAL HUB</span><h1>Chào bạn 👋</h1></div><div className="hero-date">{new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'})}</div></section><div className="grid4"><Card title="GPA tích lũy" value={cum.pass?n2(cum.g4):'--'} sub="Hệ 4" icon={GraduationCap}/><Card title="Điện nước + trọ" value={money(util)} sub={latest?`Tháng ${latest.month}/${latest.year}`:'Chưa có dữ liệu'} icon={Lightbulb} tone="cyan"/><Card title="Khoản chưa trả" value={money(debt)} sub={`Tháng ${now.getMonth()+1}`} icon={WalletCards} tone="amber"/><Card title="Bảo trì gần nhất" value={lastM?`${Number(lastM.odometer||0).toLocaleString('vi-VN')} km`:'--'} sub={lastM?.activity||'Chưa có dữ liệu'} icon={Wrench} tone="green"/></div><section className="panel"><div className="panel-title"><div><h2>Truy cập nhanh</h2><p>Các khu vực dùng thường xuyên</p></div></div><div className="quick-grid">{[['gpa',GraduationCap,'GPA & điểm số','Theo dõi điểm, tín chỉ và dự đoán'],['utility',Lightbulb,'Điện nước','Chỉ số và chi phí hàng tháng'],['debt',WalletCards,'Khoản phải trả','Theo dõi chi phí và khoản vay'],['maintenance',Wrench,'Bảo trì xe','Nhật ký sửa chữa, thay nhớt']].map(([p,I,t,d])=><button key={p} className="quick" onClick={()=>setPage(p)}><I/><div><b>{t}</b><span>{d}</span></div><ChevronRight/></button>)}</div></section></div>
}

function GPA({data,setData}){
  const [tab,setTab]=useState('overview'),[editing,setEditing]=useState(null),[isForecast,setIsForecast]=useState(false);
  const cum=cumulativeStats(data.semesters);
  const saveSem=sem=>{const key=isForecast?'forecasts':'semesters';setData(d=>({...d,[key]:editing?.id?d[key].map(x=>x.id===sem.id?sem:x):[...d[key],sem]}));setEditing(null)};
  return <div className="stack"><header className="page-head"><div><span className="eyebrow">HỌC TẬP</span><h1>GPA & Điểm số</h1></div><button className="primary" onClick={()=>{setIsForecast(tab==='forecast');setEditing({id:'',semesterName:'',schoolYear:'',subjects:[{id:uid(),name:'',credits:3,gradingType:'regular',mid:'',final:''}]})}}><Plus/> Thêm học kỳ</button></header><div className="tabs">{[['overview','Tổng quan'],['transcript','Bảng điểm'],['forecast','Dự đoán']].map(x=><button className={tab===x[0]?'active':''} onClick={()=>setTab(x[0])} key={x[0]}>{x[1]}</button>)}</div>{tab==='overview'?<><div className="grid4 gpa-overview-grid"><Card title="GPA tích lũy hệ 4" value={cum.pass?n2(cum.g4):'--'} icon={GraduationCap}/><Card title="GPA tích lũy hệ 10" value={cum.pass?n2(cum.g10):'--'} icon={GraduationCap} tone="cyan"/><Card title="Tín chỉ tích lũy" value={cum.pass} icon={CheckCircle2} tone="green"/><Card title="TC không tích lũy (F)" value={cum.debt} icon={AlertTriangle} tone="amber"/></div><SemesterList sems={data.semesters} onEdit={s=>{setIsForecast(false);setEditing(clone(s))}} onDelete={id=>setData(d=>({...d,semesters:d.semesters.filter(s=>s.id!==id)}))}/></>:tab==='transcript'?<><GradeScale/><SemesterList sems={data.semesters} detailed onEdit={s=>{setIsForecast(false);setEditing(clone(s))}} onDelete={id=>setData(d=>({...d,semesters:d.semesters.filter(s=>s.id!==id)}))}/></>:<Forecast data={data} setData={setData} onEdit={s=>{setIsForecast(true);setEditing(clone(s))}}/>}<SemesterModal value={editing} forecast={isForecast} onClose={()=>setEditing(null)} onSave={saveSem}/></div>
}
function GradeScale(){
  const rows=[
    ['A+','9.5–10','4.0'],['A','8.5–9.4','3.8'],['B+','8.0–8.4','3.5'],['B','7.0–7.9','3.0'],
    ['C+','6.5–6.9','2.5'],['C','5.5–6.4','2.0'],['D+','5.0–5.4','1.5'],['D','4.0–4.9','1.0'],['F','< 4.0','0.0']
  ];
  return <section className="panel grade-scale"><div className="grade-scale-head"><div><h2>Quy đổi điểm</h2><p>Thang 10 → điểm chữ → hệ 4</p></div></div><div className="grade-scale-grid">{rows.map(([l,r,g])=><div className={`grade-chip ${l==='F'?'fail':''}`} key={l}><b>{l}</b><span>{r}</span><small>Hệ 4 · {g}</small></div>)}</div></section>
}

function SemesterList({sems,onEdit,onDelete,detailed=false}){
  if(!sems.length)return <Empty text="Chưa có học kỳ nào."/>;
  const chronologicalList=chronological(sems),display=newestFirst(sems);
  return <div className="sem-list">{display.map(sem=>{
    const st=semesterStats(sem),idx=chronologicalList.findIndex(x=>x.id===sem.id),cu=cumulativeStats(chronologicalList.slice(0,idx+1));
    return <section className="panel semester" key={sem.id}><div className="semester-head"><div><span>{sem.schoolYear}</span><h3>{sem.semesterName}</h3></div><div className="sem-actions"><div><b>{st.tc?n2(st.g4):'--'}</b><small>GPA kỳ</small></div><button className="icon" onClick={()=>onEdit(sem)}><Pencil/></button><button className="icon danger" onClick={()=>confirm('Xóa học kỳ này?')&&onDelete(sem.id)}><Trash2/></button></div></div>{detailed&&<div className="subject-table subject-cards">{sem.subjects.map(s=>{const sc=finalScore(s),type=gradingType(s);const kind=type==='project'?'Đồ án':type==='official'?'Điểm lịch sử':'Môn thường';return <div className="subject-record" key={s.id}><div className="subject-record-head"><div><b>{s.name}</b><small className="subject-kind">{kind}</small></div>{sc!=null&&<span className={`letter-badge ${letter(sc)==='F'?'fail':''}`}>{letter(sc)}</span>}</div><div className="subject-score-grid"><div className="score-cell"><small>TC</small><b>{s.credits}</b></div><div className="score-cell"><small>GK</small><b>{type==='project'?'—':s.mid===''||s.mid==null?'—':s.mid}</b></div><div className="score-cell"><small>CK</small><b>{s.final===''||s.final==null?'—':s.final}</b></div><div className="score-cell score-total"><small>Tổng</small><b>{sc==null?'Chờ':n2(sc)}</b></div><div className="score-cell"><small>Hệ 4</small><b>{sc==null?'—':score10to4(sc).toFixed(1)}</b></div><div className="score-cell"><small>Điểm chữ</small><b>{sc==null?'—':letter(sc)}</b></div></div></div>})}</div>}<div className="sem-summary"><span>GPA kỳ <b>{st.tc?n2(st.g10):'--'} / {st.tc?n2(st.g4):'--'}</b></span><span>TC có kết quả trong kỳ <b>{st.tc}</b></span><span>GPA tích lũy <b>{cu.pass?n2(cu.g4):'--'}</b></span><span>TC tích lũy <b>{cu.pass}</b></span></div></section>
  })}</div>
}
function SemesterModal({value,onClose,onSave,forecast}){
  const [sem,setSem]=useState(value);useEffect(()=>setSem(value),[value]);if(!sem)return null;
  const setSub=(id,k,v)=>setSem(s=>({...s,subjects:s.subjects.map(x=>x.id===id?{...x,[k]:v}:x)}));
  return <Modal open title={sem.id?'Sửa học kỳ':forecast?'Thêm kỳ dự đoán':'Thêm học kỳ'} onClose={onClose} wide><div className="modal-body"><div className="form2"><Field label="Tên học kỳ" value={sem.semesterName} onChange={e=>setSem({...sem,semesterName:e.target.value})} placeholder="HK1, HK2, HK3..."/><Field label="Năm học" value={sem.schoolYear} onChange={e=>setSem({...sem,schoolYear:e.target.value})} placeholder="2026-2027"/></div><div className="sub-editor"><div className="sub-head"><b>Danh sách môn học</b><button className="secondary" onClick={()=>setSem(s=>({...s,subjects:[...s.subjects,{id:uid(),name:'',credits:3,gradingType:'regular',mid:'',final:''}]}))}><Plus/> Thêm môn</button></div>{sem.subjects.map(s=>{const sc=finalScore(s),type=gradingType(s);return <div className="sub-row course-editor-card" key={s.id}><div className="course-name-row"><input className="grow" placeholder="Tên môn học" value={s.name} onChange={e=>setSub(s.id,'name',e.target.value)}/></div><div className="course-meta-row"><input type="number" min="1" max="20" placeholder="TC" value={s.credits} onChange={e=>setSub(s.id,'credits',e.target.value)}/><select value={type} onChange={e=>setSem(x=>({...x,subjects:x.subjects.map(a=>a.id===s.id?{...a,gradingType:e.target.value,officialScore:undefined,mid:e.target.value==='project'?'':a.mid}:a)}))}><option value="regular">Môn thường</option><option value="project">Đồ án</option>{type==='official'&&<option value="official">Điểm lịch sử</option>}</select></div><div className="course-score-row">{type==='regular'?<input type="number" min="0" max="10" step="0.1" placeholder="Giữa kỳ" value={s.mid} onChange={e=>setSub(s.id,'mid',e.target.value===''?'':Math.max(0,Math.min(10,Number(e.target.value))))}/>:<div className="disabled-score">{type==='project'?'Không có GK':'Điểm lịch sử'}</div>}{type==='official'?<input type="number" min="0" max="10" step="0.1" placeholder="Điểm tổng" value={s.officialScore??''} onChange={e=>setSub(s.id,'officialScore',e.target.value===''?'':Math.max(0,Math.min(10,Number(e.target.value))))}/>:<input type="number" min="0" max="10" step="0.1" placeholder={type==='project'?'Điểm đồ án / CK':'Cuối kỳ'} value={s.final} onChange={e=>setSub(s.id,'final',e.target.value===''?'':Math.max(0,Math.min(10,Number(e.target.value))))}/>}<div className="computed"><small>Tổng</small><b>{sc==null?'—':n2(sc)}</b></div><button className="icon danger" onClick={()=>setSem(x=>({...x,subjects:x.subjects.filter(a=>a.id!==s.id)}))}><Trash2/></button></div></div>})}</div></div><div className="modal-foot"><button className="secondary" onClick={onClose}>Hủy</button><button className="primary" onClick={()=>{if(!sem.semesterName.trim()||!sem.schoolYear.trim()||!sem.subjects.some(s=>s.name.trim()))return alert('Vui lòng nhập học kỳ và ít nhất 1 môn.');onSave({...sem,id:sem.id||uid(),subjects:sem.subjects.filter(s=>s.name.trim())})}}><Save/> Lưu</button></div></Modal>
}
function Forecast({data,setData,onEdit}){const real=cumulativeStats(data.semesters),fake=cumulativeStats(data.forecasts),totalPass=real.pass+fake.pass;let sum4=real.g4*real.pass+fake.g4*fake.pass,sum10=real.g10*real.pass+fake.g10*fake.pass;return <><div className="forecast-banner"><div><small>GPA TÍCH LŨY SAU DỰ ĐOÁN</small><b>{totalPass?n2(sum4/totalPass):'--'}</b><span>Hệ 4</span></div><div><b>{totalPass?n2(sum10/totalPass):'--'}</b><span>Hệ 10</span></div><div><b>{totalPass}</b><span>TC đạt</span></div></div><SemesterList sems={data.forecasts} detailed onEdit={onEdit} onDelete={id=>setData(d=>({...d,forecasts:d.forecasts.filter(s=>s.id!==id)}))}/></>}

const prevPeriod=(month,year)=>month===1?{month:12,year:year-1}:{month:month-1,year};
function Utility({data,setData}){
  const now=new Date(),[settings,setSettings]=useState(data.utilitySettings),[editing,setEditing]=useState(null),[form,setForm]=useState({month:now.getMonth()+1,year:now.getFullYear(),electricOld:'',electricNew:'',waterOld:'',waterNew:''});
  useEffect(()=>setSettings(data.utilitySettings),[data.utilitySettings]);
  const rows=[...data.utilityReadings].sort((a,b)=>b.year-a.year||b.month-a.month);
  const autofill=(month,year,base={})=>{const p=prevPeriod(Number(month),Number(year)),prev=data.utilityReadings.find(x=>x.month===p.month&&x.year===p.year);return {...base,month:Number(month),year:Number(year),electricOld:prev?prev.electricNew:(base.electricOld??''),waterOld:prev?prev.waterNew:(base.waterOld??'')}};
  const changePeriod=(k,v)=>setForm(f=>autofill(k==='month'?v:f.month,k==='year'?v:f.year,{...f,[k]:v,electricOld:'',waterOld:''}));
  const save=()=>{if(form.electricOld===''||form.electricNew===''||form.waterOld===''||form.waterNew==='')return alert('Vui lòng nhập đủ chỉ số điện và nước.');if(Number(form.electricNew)<Number(form.electricOld)||Number(form.waterNew)<Number(form.waterOld))return alert('Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.');const r={id:data.utilityReadings.find(x=>x.month===Number(form.month)&&x.year===Number(form.year))?.id||uid(),...form,month:Number(form.month),year:Number(form.year),rent:Number(settings.rent),electricPrice:Number(settings.electricPrice),waterPrice:Number(settings.waterPrice),electricOld:Number(form.electricOld),electricNew:Number(form.electricNew),waterOld:Number(form.waterOld),waterNew:Number(form.waterNew)};setData(d=>({...d,utilitySettings:settings,utilityReadings:[...d.utilityReadings.filter(x=>x.id!==r.id&&!(x.month===r.month&&x.year===r.year)),r]}));alert('Đã lưu chỉ số tháng.');};
  const openEdit=r=>setEditing({...r});
  const saveEdit=()=>{if(Number(editing.electricNew)<Number(editing.electricOld)||Number(editing.waterNew)<Number(editing.waterOld))return alert('Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.');setData(d=>({...d,utilityReadings:d.utilityReadings.map(x=>x.id===editing.id?{...editing,electricOld:Number(editing.electricOld),electricNew:Number(editing.electricNew),waterOld:Number(editing.waterOld),waterNew:Number(editing.waterNew)}:x)}));setEditing(null)};
  return <div className="stack"><header className="page-head"><div><span className="eyebrow">SINH HOẠT</span><h1>Điện, nước & tiền trọ</h1></div></header><section className="panel"><h2>Cài đặt mặc định</h2><div className="form3"><Field label="Tiền trọ" type="number" value={settings.rent} onChange={e=>setSettings({...settings,rent:Number(e.target.value)})}/><Field label="Giá điện / số" type="number" value={settings.electricPrice} onChange={e=>setSettings({...settings,electricPrice:Number(e.target.value)})}/><Field label="Giá nước / khối" type="number" value={settings.waterPrice} onChange={e=>setSettings({...settings,waterPrice:Number(e.target.value)})}/></div><button className="secondary" onClick={()=>setData(d=>({...d,utilitySettings:settings}))}><Save/> Lưu cài đặt</button></section><section className="panel"><h2>Ghi chỉ số tháng</h2><div className="period-grid"><SelectField label="Tháng" value={form.month} onChange={e=>changePeriod('month',e.target.value)}>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>Tháng {i+1}</option>)}</SelectField><Field label="Năm" type="number" value={form.year} onChange={e=>changePeriod('year',e.target.value)}/></div><div className="utility-reading-grid"><Field label="Điện cũ" type="number" value={form.electricOld} onChange={e=>setForm({...form,electricOld:e.target.value})}/><Field label="Điện mới" type="number" value={form.electricNew} onChange={e=>setForm({...form,electricNew:e.target.value})}/><Field label="Nước cũ" type="number" value={form.waterOld} onChange={e=>setForm({...form,waterOld:e.target.value})}/><Field label="Nước mới" type="number" value={form.waterNew} onChange={e=>setForm({...form,waterNew:e.target.value})}/></div><button className="primary" onClick={save}><Save/> Lưu tháng</button></section><section className="panel"><h2>Lịch sử</h2>{!rows.length?<Empty text="Chưa có chỉ số điện nước."/>:<div className="cards-list">{rows.map(r=>{const eu=r.electricNew-r.electricOld,wu=r.waterNew-r.waterOld,total=eu*r.electricPrice+wu*r.waterPrice+r.rent;return <div className="utility-card" key={r.id}><div className="utility-card-main"><div><b>Tháng {r.month}/{r.year}</b><span className="muted">Tổng chi phí {money(total)}</span></div><div className="utility-values"><span><Lightbulb/> Điện <b>{r.electricOld} → {r.electricNew}</b><small>{eu} số</small></span><span><Droplets/> Nước <b>{r.waterOld} → {r.waterNew}</b><small>{wu} khối</small></span></div></div><div className="row-actions"><button className="icon" onClick={()=>openEdit(r)} title="Sửa"><Pencil/></button><button className="icon danger" onClick={()=>confirm('Xóa dữ liệu tháng này?')&&setData(d=>({...d,utilityReadings:d.utilityReadings.filter(x=>x.id!==r.id)}))}><Trash2/></button></div></div>})}</div>}</section><Modal open={!!editing} onClose={()=>setEditing(null)} title={editing?`Sửa điện nước tháng ${editing.month}/${editing.year}`:''}><div className="modal-body"><div className="utility-reading-grid"><Field label="Điện cũ" type="number" value={editing?.electricOld??''} onChange={e=>setEditing({...editing,electricOld:e.target.value})}/><Field label="Điện mới" type="number" value={editing?.electricNew??''} onChange={e=>setEditing({...editing,electricNew:e.target.value})}/><Field label="Nước cũ" type="number" value={editing?.waterOld??''} onChange={e=>setEditing({...editing,waterOld:e.target.value})}/><Field label="Nước mới" type="number" value={editing?.waterNew??''} onChange={e=>setEditing({...editing,waterNew:e.target.value})}/></div></div><div className="modal-foot"><button className="secondary" onClick={()=>setEditing(null)}>Hủy</button><button className="primary" onClick={saveEdit}><Save/> Lưu thay đổi</button></div></Modal></div>
}

function Debt({data,setData}){
  const now=new Date(),[period,setPeriod]=useState({month:now.getMonth()+1,year:now.getFullYear()}),[form,setForm]=useState({type:'regular',name:'',amount:'',trackerId:'',newLoanName:'',newLoanTotal:''}),[editing,setEditing]=useState(null),[loanEditing,setLoanEditing]=useState(null),[fixedEditing,setFixedEditing]=useState(null);
  const month=Number(period.month),year=Number(period.year);
  const shiftPeriod=delta=>{
    const d=new Date(year,month-1+delta,1);
    setPeriod({month:d.getMonth()+1,year:d.getFullYear()});
  };
  useEffect(()=>{
    const missing=(data.fixedExpenses||[]).filter(f=>f.active!==false&&!data.debtPayments.some(p=>p.fixedId===f.id&&p.month===month&&p.year===year));
    if(missing.length)setData(d=>({...d,debtPayments:[...d.debtPayments,...missing.map(f=>({id:uid(),name:f.name,amount:Number(f.amount),type:'fixed',fixedId:f.id,tracker:'',trackerId:'',year,month,paid:false}))]}));
  },[month,year,data.fixedExpenses]);
  const pays=data.debtPayments.filter(p=>p.month===month&&p.year===year);
  const due=pays.reduce((a,p)=>a+Number(p.amount),0),paid=pays.filter(p=>p.paid).reduce((a,p)=>a+Number(p.amount),0);
  const add=()=>{
    if(Number(form.amount)<=0)return alert('Vui lòng nhập số tiền.');
    if(form.type==='regular'){
      if(!form.name.trim())return alert('Vui lòng nhập tên khoản.');
      setData(d=>({...d,debtPayments:[...d.debtPayments,{id:uid(),name:form.name.trim(),amount:Number(form.amount),type:'regular',tracker:'',trackerId:'',year,month,paid:false}]}));
    }else if(form.type==='fixed'){
      if(!form.name.trim())return alert('Vui lòng nhập tên khoản cố định.');
      const fixed={id:uid(),name:form.name.trim(),amount:Number(form.amount),active:true};
      setData(d=>({...d,fixedExpenses:[...(d.fixedExpenses||[]),fixed],debtPayments:[...d.debtPayments,{id:uid(),name:fixed.name,amount:fixed.amount,type:'fixed',fixedId:fixed.id,tracker:'',trackerId:'',year,month,paid:false}]}));
    }else{
      let tracker=data.debtTrackers.find(t=>t.id===form.trackerId);
      if(!tracker){if(!form.newLoanName.trim())return alert('Chọn khoản vay hoặc tạo khoản vay mới.');tracker={id:uid(),name:form.newLoanName.trim(),type:'loan',totalDebt:Number(form.newLoanTotal||0)};}
      const newPayment={id:uid(),name:tracker.name,amount:Number(form.amount),type:'loan',tracker:tracker.name,trackerId:tracker.id,year,month,paid:false};
      setData(d=>({...d,debtTrackers:d.debtTrackers.some(t=>t.id===tracker.id)?d.debtTrackers:[...d.debtTrackers,tracker],debtPayments:[...d.debtPayments,newPayment]}));
    }
    setForm({type:form.type,name:'',amount:'',trackerId:'',newLoanName:'',newLoanTotal:''});
  };
  const saveEdit=()=>{setData(d=>({...d,debtPayments:d.debtPayments.map(p=>p.id===editing.id?{...p,name:editing.name.trim(),amount:Number(editing.amount)}:p)}));setEditing(null)};
  const loanProgress=data.debtTrackers.map(t=>{const ps=data.debtPayments.filter(p=>(p.trackerId===t.id||(!p.trackerId&&p.tracker===t.name))&&p.paid),sum=ps.reduce((a,p)=>a+Number(p.amount||0),0),total=Number(t.totalDebt||0);return{...t,paidAmount:sum,totalDebt:total,percent:total?Math.min(100,sum/total*100):0}});
  return <div className="stack"><header className="page-head"><div><span className="eyebrow">TÀI CHÍNH</span><h1>Khoản phải trả</h1></div></header><div className="grid3"><Card title="Tổng phải trả" value={money(due)} icon={WalletCards}/><Card title="Đã trả" value={money(paid)} icon={CheckCircle2} tone="green"/><Card title="Còn lại" value={money(due-paid)} icon={AlertTriangle} tone="amber"/></div>{(data.fixedExpenses||[]).length>0&&<section className="panel"><div className="panel-title"><div><h2>Khoản cứng hàng tháng</h2><p>Tự xuất hiện khi bạn chuyển sang một tháng mới.</p></div></div><div className="fixed-grid">{data.fixedExpenses.map(f=><div className="fixed-card" key={f.id}><div><b>{f.name}</b><span>{money(f.amount)} / tháng</span></div><div className="row-actions"><button className="icon" onClick={()=>setFixedEditing({...f})}><Pencil/></button><button className="icon danger" onClick={()=>confirm('Ngừng khoản cứng này cho các tháng sau? Lịch sử cũ vẫn giữ nguyên.')&&setData(d=>({...d,fixedExpenses:d.fixedExpenses.filter(x=>x.id!==f.id)}))}><Trash2/></button></div></div>)}</div></section>}{loanProgress.length>0&&<section className="panel"><div className="panel-title"><div><h2>Tiến độ khoản vay</h2><p>Mỗi khoản vay được theo dõi riêng.</p></div></div><div className="loan-grid">{loanProgress.map(t=><div className="loan-card" key={t.id}><div className="loan-card-head"><div><b>{t.name}</b><span>{money(t.paidAmount)} / {t.totalDebt?money(t.totalDebt):'Chưa đặt tổng nợ'}</span></div><button className="icon" onClick={()=>setLoanEditing({...t})}><Pencil/></button></div><div className="progress"><i style={{width:`${t.percent}%`}}/></div><small>{t.totalDebt?`${n2(t.percent)}% đã trả`:'Nhấn bút để nhập tổng số nợ'}</small></div>)}</div></section>}<section className="panel"><div style={{display:'flex',flexWrap:'wrap',alignItems:'end',gap:12,marginBottom:14}}><button className="secondary" onClick={()=>shiftPeriod(-1)} style={{marginBottom:14}}><ChevronLeft/> Tháng trước</button><div className="period-grid" style={{marginBottom:0,maxWidth:'none',flex:'1 1 420px'}}><SelectField label="Tháng" value={period.month} onChange={e=>setPeriod({...period,month:Number(e.target.value)})}>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>Tháng {i+1}</option>)}</SelectField><Field label="Năm" type="number" value={period.year} onChange={e=>setPeriod({...period,year:e.target.value})}/></div><button className="secondary" onClick={()=>shiftPeriod(1)} style={{marginBottom:14}}>Tháng sau <ChevronRight/></button></div><div className="debt-entry"><SelectField label="Loại khoản" value={form.type} onChange={e=>setForm({...form,type:e.target.value,name:'',trackerId:'',newLoanName:'',newLoanTotal:''})}><option value="regular">Khoản thường</option><option value="fixed">Khoản cứng</option><option value="loan">Khoản vay</option></SelectField>{form.type!=='loan'&&<Field label="Tên khoản" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder={form.type==='fixed'?'VD: Tiền trọ, Internet':'VD: Chi phí phát sinh'}/>} {form.type==='loan'&&<SelectField label="Khoản vay" value={form.trackerId} onChange={e=>setForm({...form,trackerId:e.target.value})}><option value="">+ Tạo khoản vay mới</option>{data.debtTrackers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</SelectField>}<Field label={form.type==='loan'?'Số tiền trả tháng này':'Số tiền'} type="number" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/>{form.type==='loan'&&!form.trackerId&&<><Field label="Tên khoản vay mới" value={form.newLoanName} onChange={e=>setForm({...form,newLoanName:e.target.value})} placeholder="VD: SPayLater"/><Field label="Tổng nợ ban đầu" type="number" value={form.newLoanTotal} onChange={e=>setForm({...form,newLoanTotal:e.target.value})}/></>}</div><button className="primary" onClick={add}><Plus/> Thêm vào tháng {month}</button></section><section className="panel"><h2>Danh sách tháng {month}/{year}</h2>{!pays.length?<Empty text="Chưa có khoản nào trong tháng này."/>:<div className="cards-list">{pays.map(p=><div className={`list-card ${p.paid?'done':''}`} key={p.id}><button className={`check ${p.paid?'on':''}`} onClick={()=>setData(d=>({...d,debtPayments:d.debtPayments.map(x=>x.id===p.id?{...x,paid:!x.paid}:x)}))}>{p.paid&&<CheckCircle2/>}</button><div className="grow"><b>{p.tracker||p.name}</b><span>{p.type==='loan'?`Khoản vay · ${p.name}`:p.type==='fixed'?'Khoản cứng hàng tháng':'Khoản thường'}</span></div><b>{money(p.amount)}</b><button className="icon" onClick={()=>setEditing({...p})}><Pencil/></button><button className="icon danger" onClick={()=>setData(d=>({...d,debtPayments:d.debtPayments.filter(x=>x.id!==p.id)}))}><Trash2/></button></div>)}</div>}</section><section className="panel debt-reset-zone"><div><h2>Làm mới dữ liệu khoản phải trả</h2><p>Xóa riêng khoản thường, khoản cứng, khoản vay và lịch sử thanh toán. GPA, điện nước và bảo trì không bị ảnh hưởng.</p></div><button className="danger-btn" onClick={()=>{if(confirm('Xóa toàn bộ dữ liệu Khoản phải trả? GPA, điện nước và bảo trì vẫn được giữ nguyên.'))setData(d=>({...d,debtPayments:[],fixedExpenses:[],debtTrackers:[]}))}}><Trash2/> Xóa dữ liệu khoản phải trả</button></section><Modal open={!!editing} onClose={()=>setEditing(null)} title="Sửa khoản phải trả"><div className="modal-body"><div className="form2"><Field label="Tên khoản" value={editing?.name??''} onChange={e=>setEditing({...editing,name:e.target.value})}/><Field label="Số tiền" type="number" value={editing?.amount??''} onChange={e=>setEditing({...editing,amount:e.target.value})}/></div></div><div className="modal-foot"><button className="secondary" onClick={()=>setEditing(null)}>Hủy</button><button className="primary" onClick={saveEdit}><Save/> Lưu</button></div></Modal><Modal open={!!fixedEditing} onClose={()=>setFixedEditing(null)} title="Sửa khoản cứng"><div className="modal-body"><div className="form2"><Field label="Tên khoản" value={fixedEditing?.name??''} onChange={e=>setFixedEditing({...fixedEditing,name:e.target.value})}/><Field label="Số tiền mặc định mỗi tháng" type="number" value={fixedEditing?.amount??''} onChange={e=>setFixedEditing({...fixedEditing,amount:e.target.value})}/></div><div className="formula">Thay đổi này cập nhật mức mặc định và các khoản chưa trả đã được tạo từ khoản cứng này; lịch sử đã trả vẫn giữ nguyên.</div></div><div className="modal-foot"><button className="secondary" onClick={()=>setFixedEditing(null)}>Hủy</button><button className="primary" onClick={()=>{setData(d=>({...d,fixedExpenses:d.fixedExpenses.map(f=>f.id===fixedEditing.id?{...f,name:fixedEditing.name,amount:Number(fixedEditing.amount||0)}:f),debtPayments:d.debtPayments.map(p=>p.fixedId===fixedEditing.id&&!p.paid?{...p,name:fixedEditing.name,amount:Number(fixedEditing.amount||0)}:p)}));setFixedEditing(null)}}><Save/> Lưu</button></div></Modal><Modal open={!!loanEditing} onClose={()=>setLoanEditing(null)} title="Cập nhật khoản vay"><div className="modal-body"><div className="form2"><Field label="Tên khoản vay" value={loanEditing?.name??''} onChange={e=>setLoanEditing({...loanEditing,name:e.target.value})}/><Field label="Tổng số nợ" type="number" value={loanEditing?.totalDebt??''} onChange={e=>setLoanEditing({...loanEditing,totalDebt:e.target.value})}/></div></div><div className="modal-foot"><button className="secondary" onClick={()=>setLoanEditing(null)}>Hủy</button><button className="primary" onClick={()=>{setData(d=>({...d,debtTrackers:d.debtTrackers.map(t=>t.id===loanEditing.id?{...t,name:loanEditing.name,totalDebt:Number(loanEditing.totalDebt||0)}:t),debtPayments:d.debtPayments.map(p=>p.trackerId===loanEditing.id?{...p,tracker:loanEditing.name,name:loanEditing.name}:p)}));setLoanEditing(null)}}><Save/> Lưu</button></div></Modal></div>
}

function Maintenance({data,setData}){
  const blank={category:'oil',date:today(),activity:'Thay nhớt',odometer:'',cost:'',location:'',notes:''};
  const [f,setF]=useState(blank),[editing,setEditing]=useState(null),[filter,setFilter]=useState('all');
  const logs=[...data.maintenance].filter(x=>filter==='all'||x.category===filter).sort((a,b)=>b.date.localeCompare(a.date));
  const saveNew=()=>{if(!f.date||!f.activity.trim())return;setData(d=>({...d,maintenance:[...d.maintenance,{...f,id:uid(),odometer:Number(f.odometer||0),cost:Number(f.cost||0)}]}));setF(blank)};
  const saveEdit=()=>{setData(d=>({...d,maintenance:d.maintenance.map(x=>x.id===editing.id?{...editing,odometer:Number(editing.odometer||0),cost:Number(editing.cost||0)}:x)}));setEditing(null)};
  const renderFields=(obj,setObj)=><><SelectField label="Phân loại" value={obj.category} onChange={e=>setObj({...obj,category:e.target.value,activity:e.target.value==='oil'?'Thay nhớt':obj.activity==='Thay nhớt'?'':obj.activity})}><option value="oil">Thay nhớt</option><option value="repair">Sửa chữa / dữ liệu xe</option></SelectField><Field label="Ngày" type="date" value={obj.date} onChange={e=>setObj({...obj,date:e.target.value})}/><Field label={obj.category==='oil'?'Nội dung':'Sửa / thay gì'} value={obj.activity} onChange={e=>setObj({...obj,activity:e.target.value})} placeholder={obj.category==='oil'?'Thay nhớt':'VD: Thay lốp, sửa thắng...'}/><Field label="Số km" type="number" value={obj.odometer} onChange={e=>setObj({...obj,odometer:e.target.value})}/><Field label="Chi phí" type="number" value={obj.cost} onChange={e=>setObj({...obj,cost:e.target.value})}/><Field label="Địa điểm" value={obj.location||''} onChange={e=>setObj({...obj,location:e.target.value})} placeholder="VD: Honda Hồng Đức / Tại nhà"/><Field label="Ghi chú" value={obj.notes} onChange={e=>setObj({...obj,notes:e.target.value})}/></>;
  return <div className="stack"><header className="page-head"><div><span className="eyebrow">PHƯƠNG TIỆN</span><h1>Nhật ký bảo trì xe</h1></div></header><section className="panel"><div className="form3 maintenance-form">{renderFields(f,setF)}</div><button className="primary" onClick={saveNew}><Plus/> Thêm nhật ký</button></section><section className="panel"><div className="panel-title maintenance-title"><div><h2>Lịch sử xe</h2><p>{data.maintenance.length} bản ghi</p></div><div className="tabs compact">{[['all','Tất cả'],['oil','Thay nhớt'],['repair','Sửa chữa']].map(([k,t])=><button key={k} className={filter===k?'active':''} onClick={()=>setFilter(k)}>{t}</button>)}</div></div>{!logs.length?<Empty text="Chưa có lịch sử phù hợp."/>:<div className="timeline">{logs.map(l=><div className={`timeline-item maintenance-${l.category}`} key={l.id}><div className="dot"></div><div className="grow"><div className="maintenance-label">{l.category==='oil'?'THAY NHỚT':'SỬA CHỮA'}</div><b>{l.activity}</b><span>{new Date(l.date+'T00:00:00').toLocaleDateString('vi-VN')}{Number(l.odometer)>0?` · ${Number(l.odometer).toLocaleString('vi-VN')} km`:''}{l.location?` · ${l.location}`:''}</span>{l.notes&&<p>{l.notes}</p>}</div><b>{money(l.cost)}</b><button className="icon" onClick={()=>setEditing({...l})}><Pencil/></button><button className="icon danger" onClick={()=>setData(d=>({...d,maintenance:d.maintenance.filter(x=>x.id!==l.id)}))}><Trash2/></button></div>)}</div>}</section><Modal open={!!editing} onClose={()=>setEditing(null)} title="Sửa nhật ký bảo trì"><div className="modal-body"><div className="form2">{editing&&renderFields(editing,setEditing)}</div></div><div className="modal-foot"><button className="secondary" onClick={()=>setEditing(null)}>Hủy</button><button className="primary" onClick={saveEdit}><Save/> Lưu</button></div></Modal></div>
}
function Battery({data,setData}){const [b,setB]=useState(data.battery);useEffect(()=>setB(data.battery),[data.battery]);return <div className="stack"><header className="page-head"><div><span className="eyebrow">THIẾT BỊ</span><h1>Thông tin pin</h1><p>Hồ sơ pin và thông số thay thế.</p></div></header><section className="panel"><div className="form3">{[['deviceName','Thiết bị'],['replacementDate','Ngày thay pin'],['installationStatus','Tình trạng lắp'],['modelName','Model'],['ctLabel','CT Label'],['ctChip','CT Chip'],['barcode','Barcode'],['mfgDate','Ngày sản xuất'],['designCapacity','Dung lượng thiết kế'],['fullChargeCapacity','Dung lượng sạc đầy'],['cycleCount','Chu kỳ sạc'],['temperature','Nhiệt độ'],['notes','Ghi chú']].map(([k,l])=><Field key={k} label={l} value={b[k]||''} onChange={e=>setB({...b,[k]:e.target.value})}/>)}</div><button className="primary" onClick={()=>setData(d=>({...d,battery:b}))}><Save/> Lưu thông tin</button></section></div>}
function SettingsPage({data,setData,theme,setTheme,user,syncing,syncError,pullCloud,saveCloud,onSignOut}){
  const input=useRef();
  const exportData=()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`pthanh-backup-${today()}.json`;a.click();URL.revokeObjectURL(a.href)};
  const importData=e=>{const file=e.target.files?.[0];if(!file)return;const r=new FileReader();r.onload=()=>{try{const x=migrateData(JSON.parse(r.result));setData(x);alert('Đã nhập dữ liệu. Hệ thống sẽ đồng bộ lên cloud.')}catch{alert('File backup không hợp lệ.')}};r.readAsText(file)};
  return <div className="stack"><header className="page-head"><div><span className="eyebrow">HỆ THỐNG</span><h1>Dữ liệu & cài đặt</h1><p>Supabase là dữ liệu chính; trình duyệt giữ một bản cache để mở nhanh.</p></div></header>
  <section className="panel setting-box cloud-box"><div><Cloud/><div><h3>Cloud Sync</h3><p>{user?.email||'Đã đăng nhập'} · {syncing?'Đang đồng bộ...':syncError?`Lỗi: ${syncError}`:'Đã kết nối Supabase'}</p></div></div><div className="setting-actions"><button className="secondary" disabled={syncing} onClick={()=>pullCloud({force:true})}><RefreshCw/> Tải từ cloud</button><button className="primary" disabled={syncing} onClick={()=>saveCloud(data)}><Cloud/> Lưu lên cloud</button><button className="secondary" onClick={onSignOut}><LogOut/> Đăng xuất</button></div></section>
  <section className="panel setting-box"><div>{theme==='dark'?<Moon/>:<Sun/>}<div><h3>Giao diện {theme==='dark'?'tối':'sáng'}</h3><p>Đổi qua lại bất kỳ lúc nào, lựa chọn được ghi nhớ trên thiết bị.</p></div></div><button className="secondary" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun/>:<Moon/>} Chuyển sang {theme==='dark'?'sáng':'tối'}</button></section>
  <section className="panel setting-box"><div><Download/><div><h3>Xuất bản sao lưu</h3><p>Tải toàn bộ dữ liệu thành một file JSON riêng tư.</p></div></div><button className="primary" onClick={exportData}><Download/> Xuất backup</button></section>
  <section className="panel setting-box"><div><Upload/><div><h3>Nhập bản sao lưu</h3><p>Nhập JSON rồi hệ thống sẽ tự đồng bộ lên Supabase.</p></div></div><input ref={input} type="file" accept="application/json" hidden onChange={importData}/><button className="secondary" onClick={()=>input.current.click()}><Upload/> Chọn file</button></section>
  <section className="panel setting-box danger-zone"><div><RotateCcw/><div><h3>Xóa toàn bộ dữ liệu</h3><p>Xóa dữ liệu trong app và đồng bộ trạng thái trống lên cloud. Nên xuất backup trước.</p></div></div><button className="danger-btn" onClick={()=>confirm('Xóa toàn bộ dữ liệu trên cloud và thiết bị?')&&setData(clone(emptyState))}><Trash2/> Xóa sạch</button></section></div>
}

const nav=[['home',Home,'Tổng quan'],['gpa',GraduationCap,'GPA'],['utility',Lightbulb,'Điện nước'],['debt',WalletCards,'Khoản phải trả'],['maintenance',Wrench,'Bảo trì'],['settings',Settings,'Cài đặt']];
function LoginScreen({onSession}){
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const login=async e=>{
    e.preventDefault();setBusy(true);setError('');
    const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(error)setError(error.message||'Đăng nhập thất bại');
    else if(data?.session)onSession?.(data.session);
    setBusy(false);
  };
  if(!supabaseConfigured)return <div className="auth-shell"><div className="auth-card"><div className="auth-logo">PT</div><h1>Thiếu cấu hình Supabase</h1><p>GitHub Actions chưa truyền VITE_SUPABASE_URL hoặc VITE_SUPABASE_PUBLISHABLE_KEY vào lúc build.</p></div></div>;
  return <div className="auth-shell"><form className="auth-card" onSubmit={login}><div className="auth-logo">PT</div><span className="eyebrow">PERSONAL HUB CLOUD</span><h1>Đăng nhập</h1><p>Dùng tài khoản bạn đã tạo trong Supabase để đồng bộ dữ liệu giữa điện thoại và laptop.</p><label className="field"><span>Email</span><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email"/></label><label className="field"><span>Mật khẩu</span><input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••"/></label>{error&&<div className="auth-error"><AlertTriangle/>{error}</div>}<button className="primary auth-submit" disabled={busy}>{busy?<RefreshCw className="spin"/>:<LockKeyhole/>}{busy?' Đang đăng nhập...':' Đăng nhập'}</button><small>Dữ liệu được bảo vệ bằng tài khoản Supabase + Row Level Security.</small></form></div>
}
function App(){
  const [session,setSession]=useState(null),[authLoading,setAuthLoading]=useState(true);
  const [page,setPage]=useState('home'),[open,setOpen]=useState(false),[theme,setThemeState]=useState(()=>localStorage.getItem(THEME_KEY)||'dark');
  const setTheme=t=>{setThemeState(t);localStorage.setItem(THEME_KEY,t)};
  useEffect(()=>{document.documentElement.dataset.theme=theme},[theme]);
  useEffect(()=>{
    if(!supabaseConfigured){setAuthLoading(false);return}
    supabase.auth.getSession().then(({data})=>{setSession(data.session||null);setAuthLoading(false)});
    const {data:sub}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);setAuthLoading(false)});
    return()=>sub.subscription.unsubscribe();
  },[]);
  if(authLoading)return <div className="auth-shell"><div className="auth-card auth-loading"><RefreshCw className="spin"/><h2>Đang mở Personal Hub...</h2></div></div>;
  if(!session)return <LoginScreen onSession={setSession}/>;
  return <AuthenticatedApp session={session} page={page} setPage={setPage} open={open} setOpen={setOpen} theme={theme} setTheme={setTheme}/>;
}
function AuthenticatedApp({session,page,setPage,open,setOpen,theme,setTheme}){
  const {data,setData,cloudReady,syncing,syncError,pullCloud,saveCloud}=useCloudStore(session.user);
  if(!cloudReady)return <div className="auth-shell"><div className="auth-card auth-loading"><Cloud className="pulse"/><h2>Đang tải dữ liệu cloud...</h2><p>Chỉ mất vài giây ở lần mở đầu tiên.</p></div></div>;
  const content=page==='home'?<Dashboard data={data} setPage={setPage}/>:page==='gpa'?<GPA data={data} setData={setData}/>:page==='utility'?<Utility data={data} setData={setData}/>:page==='debt'?<Debt data={data} setData={setData}/>:page==='maintenance'?<Maintenance data={data} setData={setData}/>:<SettingsPage data={data} setData={setData} theme={theme} setTheme={setTheme} user={session.user} syncing={syncing} syncError={syncError} pullCloud={pullCloud} saveCloud={saveCloud} onSignOut={()=>supabase.auth.signOut()}/>;
  return <div className="app"><aside className={open?'open':''}><div className="brand"><div className="logo">PT</div><div><b>PThanh</b><span>Personal Hub</span></div><button className="mobile-close icon" onClick={()=>setOpen(false)}><X/></button></div><nav>{nav.map(([p,I,t])=><button key={p} className={page===p?'active':''} onClick={()=>{setPage(p);setOpen(false)}}><I/><span>{t}</span></button>)}</nav><div className="side-tools"><button className="theme-mini" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun/>:<Moon/>}<span>{theme==='dark'?'Giao diện sáng':'Giao diện tối'}</span></button><div className="storage-note"><Cloud/><span>{syncing?'Đang đồng bộ...':syncError?'Cloud có lỗi':'Supabase Cloud'}<br/><b>{syncError?'Mở Cài đặt để thử lại':'Laptop ↔ Điện thoại'}</b></span></div></div></aside><main><div className="mobile-top"><button className="icon" onClick={()=>setOpen(true)}><Menu/></button><b>PThanh Hub</b><button className="icon" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun/>:<Moon/>}</button></div>{content}</main>{open&&<div className="scrim" onClick={()=>setOpen(false)}/>}</div>
}
createRoot(document.getElementById('root')).render(<App/>);
