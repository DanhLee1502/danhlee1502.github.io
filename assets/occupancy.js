(() => {
  const base = new URL('.',document.currentScript.src);
  const start = Date.UTC(2020,0,1), day = 86400000;
  const iso = i => new Date(start+i*day).toISOString().slice(0,10);
  const first = 111; // April 21, 2020
  const sum = list => list.reduce((a,b)=>a+b,0);
  const data = document.createElement('script');
  data.src = new URL('occupancy-data.js',base);
  data.onload = () => {
    const states = window.occupancyData.map(([name,pop,c,d,h]) => {
      for(let i=1;i<c.length;i++) {
        c[i] += c[i-1]; d[i] += d[i-1];
      }
      return {name,pop,c,d,h};
    });
    const last = states[0].h.length-1;
    const observer = new IntersectionObserver(entries=>{
      for(const e of entries) if(e.isIntersecting) {
        observer.unobserve(e.target);
        mount(e.target,states,last);
      }
    },{rootMargin:'650px'});
    document.querySelectorAll('us-occupancy').forEach(el=>observer.observe(el));
  };
  document.head.append(data);

  function mount(host,states,last) {
    const shadow = host.attachShadow({mode:'open'});
    const $ = s => shadow.querySelector(s);
    const article = host.closest('article[lang]');
    let vi,selected=-1,date=last,series,coverage;
    const tr = (v,e) => vi?v:e;
    const fmt = (x,n=0) => x==null?'—':x.toLocaleString(vi?'vi-VN':'en-US',{minimumFractionDigits:n,maximumFractionDigits:n});
    const stamp = i => vi?iso(i).split('-').reverse().join('/'):iso(i);
    const style = document.createElement('link');
    style.rel='stylesheet'; style.href=new URL('occupancy.css',base);
    shadow.append(style);
    const dlg=document.createElement('dialog');
    dlg.open=true;
    dlg.setAttribute('aria-label','U.S. COVID-19 Hospital Occupancy');
    shadow.append(dlg);
    function build() {
      vi=(article?.lang || document.documentElement.lang)==='vi';
      dlg.classList.toggle('dark',document.documentElement.dataset.theme==='dark');
      dlg.innerHTML=`<main>
       <header><strong>U.S. COVID-19 Hospital Occupancy</strong><button class="expand"></button></header>
       <div class="filters">
        <select aria-label="${tr('Bang hoặc đặc khu','State or district')}"><option value="-1">${tr('Toàn nước Mỹ','All U.S. areas')}</option>
        ${states.map((s,i)=>`<option value="${i}">${s.name}</option>`).join('')}</select>
        <input type="date" min="${iso(first)}" max="${iso(last)}" aria-label="${tr('Tính đến ngày','Through date')}">
        <button class="reset">${tr('Đặt lại','Reset')} ↺</button>
       </div>
       <div class="metrics" aria-live="polite">${[tr('Tổng số ca','Total cases'),tr('Tử vong','Deaths'),tr('Tỷ lệ tử vong','Case fatality rate')].map(t=>`<div><span>${t}</span><b></b></div>`).join('')}</div>
       <div class="charts"><div class="left">
        ${[tr('Đang nằm viện / 100.000 dân','Hospitalized per 100,000'),tr('Số khu vực báo cáo','Reporting areas')].map((title,k)=>`
          <div class="pane ${k?'cover':'trend'}"><h3>${title}</h3><div class="read"></div>
          <div class="plot"><div class="scale" aria-hidden="true"></div><svg viewBox="0 0 1000 240" preserveAspectRatio="none" tabindex="0" role="slider" aria-label="${title}" aria-valuemin="${first}" aria-valuemax="${last}"></svg></div>
          <div class="axis"><span>04/2020</span><span>01/2021</span><span>01/2022</span><span>09/2022</span></div></div>`).join('')}
       </div>
       <div class="pane ranking"><h3>${tr('Top 10 theo tỷ lệ tử vong trên số ca','Top 10 by case fatality rate')}</h3><div class="rows"></div></div></div>
       <footer>${tr('Chọn thanh để lọc theo bang. Chọn điểm trên đường để xem số liệu lũy kế đến ngày đó.','Select a bar to filter by state. Select a point to see totals through that date.')}
       ${tr('Dữ liệu ca bệnh và tử vong đến 14/09/2022, nằm viện đến 15/09/2022. Tỷ lệ nằm viện chỉ tính dân số khu vực có báo cáo.','Cases and deaths through Sep 14, 2022, occupancy through Sep 15. Occupancy uses reporting populations only.')}
       <a href="${new URL('covid-powerbi.png',base)}" target="_blank" rel="noopener">${tr('Ảnh Power BI gốc','Original Power BI image')} ↗</a></footer>
       </main>`;
      $('select').onchange=e=>{selected=+e.target.value;render()};
      $('input').onchange=e=>{
        const i=(e.target.valueAsNumber-start)/day;
        if(Number.isFinite(i)) date=Math.max(first,Math.min(last,i));
        render();
      };
      $('.reset').onclick=()=>{selected=-1;date=last;render()};
      $('.expand').onclick=()=>{
        if(dlg.matches(':modal')) collapse();
        else {
          host.style.minHeight=host.offsetHeight+'px';
          dlg.close();dlg.showModal();expandLabel();
          $('.expand').focus({preventScroll:true});
        }
      };
      for(const svg of shadow.querySelectorAll('svg')){
        const index = e => {
          const r=svg.getBoundingClientRect();
          return Math.min(last,Math.max(first,Math.round(first+(last-first)*(e.clientX-r.left)/r.width)));
        };
        svg.onpointermove=e=>inspect(index(e));
        svg.onpointerleave=()=>inspect(date);
        svg.onclick=e=>{date=index(e);render()};
        svg.onkeydown=e=>{
          const i=({Home:first,End:last,ArrowLeft:date-1,ArrowRight:date+1,ArrowUp:date+1,ArrowDown:date-1,PageDown:date-30,PageUp:date+30})[e.key];
          if(i==null)return;
          e.preventDefault(); date=Math.min(last,Math.max(first,i));render();
        };
      }
      expandLabel();render();
    }
    function expandLabel(){
      $('.expand').textContent=dlg.matches(':modal')?tr('Đóng ×','Close ×'):tr('Mở rộng ⛶','Expand ⛶');
    }
    function collapse(){
      dlg.close();dlg.open=true;host.style.minHeight='';
      expandLabel();$('.expand').focus({preventScroll:true});
    }
    dlg.oncancel=e=>{e.preventDefault();collapse()};
    dlg.onclick=e=>{
      if(!dlg.matches(':modal'))return;
      if(e.target!==dlg)return;
      const r=dlg.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)collapse();
    };
    const x = i => (i-first)*1000/(last-first);
    function plot(selector,values) {
      const svg=$(selector+' svg');
      const peak=Math.max(1,...values.filter(v=>v!=null));
      const max=peak===1?1:Math.ceil(peak/5)*5;
      const y=v=>237-224*v/max;
      const scale=$(selector+' .scale');
      scale.innerHTML='<span>'+max+'</span><span>0</span>';
      let line='',area='',segment='',begin=null;
      for(let i=first;i<=last;i++){
        if(values[i]==null)continue;
        if(begin==null)begin=i;
        segment+=(i===begin?'M':'L')+x(i).toFixed(2)+' '+y(values[i]).toFixed(2);
        if(values[i+1]==null) {
          area+=segment+' L'+x(i)+' 240 L'+x(begin)+' 240Z';
          begin=null;
          line+=segment+' ';segment='';
        }
      }
      svg.innerHTML=`<path stroke="var(--edge)" d="M0 15H1000M0 89H1000M0 163H1000M0 237H1000"/>
        <path fill="var(--blue)" opacity=".23" d="${area}"/>
        <path stroke="var(--blue)" vector-effect="non-scaling-stroke" stroke-width="2" fill="none" d="${line}"/>
        <path stroke="var(--ink)" stroke-width="1.5" vector-effect="non-scaling-stroke" d="M${x(date)} 0V240"/>
        <path class="cursor" stroke="var(--sub)" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/> `;
      svg.setAttribute('aria-valuenow',date);
      svg.setAttribute('aria-valuetext',stamp(date)+' · '+fmt(values[date],selector==='.trend'?2:0));
    }
    function inspect(i){
      for(const [sel,val] of [['.trend',fmt(series[i],2)],['.cover',fmt(coverage[i])]]){
        $(sel+' .read').innerHTML='<span>'+stamp(i)+'</span><strong>'+val+'</strong>';
        $(sel+' .cursor').setAttribute('d','M'+x(i)+' 0V240');
      }
    }
    function render(){
      const set=selected<0?states:[states[selected]];
      $('select').value=selected;
      $('input').value=iso(date);
      const cases=sum(set.map(s=>s.c[date])),deaths=sum(set.map(s=>s.d[date]));
      const metrics=[fmt(cases),fmt(deaths),cases?fmt(100*deaths/cases,2)+'%':'—'];
      shadow.querySelectorAll('.metrics b').forEach((el,i)=>el.textContent=metrics[i]);
      coverage=[];series=[];
      for(let i=first;i<=last;i++){
        let pop=0,hosp=0,count=0;
        for(const s of set) if(s.h[i]!=null){pop+=s.pop;hosp+=s.h[i];count++}
        coverage[i]=count;
        series[i]=pop?hosp*100000/pop:null;
      }
      plot('.trend',series);plot('.cover',coverage);inspect(date);
      const top=states.map((s,i)=>({i,s,rate:s.c[date]>0?100*s.d[date]/s.c[date]:null}))
        .filter(t=>t.rate!=null).sort((a,b)=>b.rate-a.rate).slice(0,10);
      const focused=shadow.activeElement?.dataset.state;
      $('.rows').innerHTML=top.map(({i,s,rate})=>`<button data-state="${i}" aria-pressed="${selected===i}" title="${s.name} · ${fmt(s.c[date])} ${tr('ca','cases')} · ${fmt(s.d[date])} ${tr('tử vong','deaths')}"><span>${s.name}</span><i style="width:${100*rate/top[0].rate}%"></i><span>${fmt(rate,2)}%</span></button>`).join('');
      $('.rows').onclick=e=>{
        const btn=e.target.closest('button');if(!btn)return;
        const i=+btn.dataset.state;
        selected=selected===i?-1:i;render();
      };
      if(focused!=null) $('.rows [data-state="'+focused+'"]')?.focus({preventScroll:true});
    }
    build();
    new MutationObserver(()=>{
      if(!article && vi!==(document.documentElement.lang==='vi'))build();
      dlg.classList.toggle('dark',document.documentElement.dataset.theme==='dark');
    }).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});
  }
})();
