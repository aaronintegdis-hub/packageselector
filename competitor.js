(function(){
  function addNavButtonAndContent(){
    var nav = document.querySelector(".tab-navigation");
    if(!nav) return;
    if(!document.querySelector('[data-tab="monitoringTabContent"]')){
      var btn = document.createElement("button");
      btn.className = "tab-button";
      btn.setAttribute("data-tab","monitoringTabContent");
      btn.textContent = "Monitoring & Tests";
      nav.appendChild(btn);
      btn.addEventListener("click", function(){
        document.querySelectorAll(".tab-button").forEach(function(b){ b.classList.remove("active"); });
        btn.classList.add("active");
        var targetTab = btn.dataset.tab;
        document.querySelectorAll(".tab-content").forEach(function(c){ c.classList.toggle("active", c.id === targetTab); });
        updateMonitoringUI();
      });
    }
    if(!document.getElementById("monitoringTabContent")){
      var container = document.createElement("div");
      container.id = "monitoringTabContent";
      container.className = "tab-content";
      container.innerHTML = "\
        <div class=\"monitoring-container\">\
          <div class=\"monitor-card\">\
            <h3>Job Status</h3>\
            <div class=\"monitor-grid\">\
              <div class=\"monitor-item\"><strong>Lowe\'s Last Fetch</strong><span id=\"monLowesLastFetch\">Never</span></div>\
              <div class=\"monitor-item\"><strong>Home Depot Last Fetch</strong><span id=\"monHdLastFetch\">Never</span></div>\
              <div class=\"monitor-item\"><strong>Failures (24h)</strong><span id=\"monFailures\">0</span></div>\
              <div class=\"monitor-item\"><strong>Queue</strong><span id=\"monQueue\">Idle</span></div>\
            </div>\
            <div style=\"margin-top:10px; display:flex; gap:8px; flex-wrap:wrap; align-items:center;\">\
              <button class=\"irp-btn irp-btn-secondary\" id=\"monForceRefreshBtn\">Force Refresh Now</button>\
              <button class=\"irp-btn irp-btn-secondary\" id=\"monRunTestsBtn\">Run Tests</button>\
              <span id=\"monAlertBanner\" class=\"comp-badge badge-ok\">OK</span>\
            </div>\
          </div>\
          <div class=\"monitor-card\">\
            <h3>Recent Snapshots</h3>\
            <div class=\"monitor-grid\" id=\"monSnapshots\"></div>\
          </div>\
          <div class=\"monitor-card\">\
            <h3>Automated Test Results</h3>\
            <div class=\"test-results\" id=\"testResults\"></div>\
          </div>\
        </div>";
      var backend = document.getElementById("backendTabContent");
      (backend && backend.parentNode) ? backend.parentNode.insertBefore(container, backend.nextSibling) : document.body.appendChild(container);
    }
    if(!document.getElementById("competitorComparisonCard")){
      var summaryStep = document.getElementById("irpStep7");
      if(summaryStep){
        var compDiv = document.createElement("div");
        compDiv.className = "competitor-compare";
        compDiv.id = "competitorComparisonCard";
        compDiv.innerHTML = "\
          <h4>Market Comparison</h4>\
          <table class=\"comp-table\">\
            <thead><tr><th>Vendor</th><th>Material Equivalent</th><th>Delta vs Integrity</th><th>Status</th></tr></thead>\
            <tbody>\
              <tr id=\"compRowLowes\"><td>Lowe\'s</td><td id=\"compLowesTotal\">$--</td><td id=\"compLowesDelta\">--</td><td><span id=\"compLowesStatus\" class=\"comp-badge badge-warn\">Fetching...</span></td></tr>\
              <tr id=\"compRowHd\"><td>Home Depot</td><td id=\"compHdTotal\">$--</td><td id=\"compHdDelta\">--</td><td><span id=\"compHdStatus\" class=\"comp-badge badge-warn\">Fetching...</span></td></tr>\
            </tbody>\
          </table>\
          <div class=\"comp-updated\">\
            <span id=\"compLastUpdated\">Last updated: never</span>\
            <button type=\"button\" class=\"comp-refresh-btn\" id=\"compRefreshBtn\">Refresh competitor prices</button>\
          </div>";
        var estimateSummary = document.getElementById("irpEstimateSummary");
        if(estimateSummary && estimateSummary.parentNode){ estimateSummary.parentNode.insertBefore(compDiv, estimateSummary.nextSibling); }
      }
    }
  }

  var ABOVE_MARKET_THRESHOLD = 0.10;
  function SimpleJobQueue(){ this.queue=[]; this.running=false; this.statusText="Idle"; }
  SimpleJobQueue.prototype.push=function(name, fn){ this.queue.push({name: name, fn: fn}); this._runNext(); };
  SimpleJobQueue.prototype._runNext=async function(){ if(this.running) return; var job=this.queue.shift(); if(!job){ this.statusText="Idle"; updateMonitoringUI(); return; } this.running=true; this.statusText="Running: "+job.name; updateMonitoringUI(); try{ await job.fn(); } catch(e){ console.error("Job failed", job.name, e);} finally{ this.running=false; this._runNext(); } };

  function CompetitorConnector(opts){ this.name=opts.name; this.token=opts.token||""; this.rateLimit=opts.rateLimit||{requestsPerInterval:10, intervalMs:60000}; this.catalog=opts.catalog||{}; this._requestLog=[]; this.lastFetchAt=null; }
  CompetitorConnector.prototype.authenticate=function(token){ this.token=token; };
  CompetitorConnector.prototype._enforceRateLimit=function(){ var now=Date.now(); var windowStart=now-this.rateLimit.intervalMs; this._requestLog=this._requestLog.filter(function(ts){return ts>windowStart;}); if(this._requestLog.length>=this.rateLimit.requestsPerInterval) throw new Error(this.name+" rate limit exceeded"); this._requestLog.push(now); };
  CompetitorConnector.prototype.fetchPrices=async function(genericKeys){ if(!this.token) throw new Error(this.name+" auth missing"); await new Promise(function(res){ setTimeout(res, Math.random()*200+50); }); var results={}; for(var i=0;i<genericKeys.length;i++){ var key=genericKeys[i]; this._enforceRateLimit(); var item=this.catalog[key]; if(!item) continue; var priceJitter=(Math.random()-0.5)*0.02; results[key]=Object.assign({}, item, {price: +(item.price*(1+priceJitter)).toFixed(2)}); } this.lastFetchAt=Date.now(); return results; };

  var tierGenericMap={
    "Essentials":{ intDoor:"intDoor_basic", extDoor:"extDoor_basic", base:"base_mdf_3.25", case:"case_mdf_2.25", crown:null, hardware:"hardware_basic" },
    "Select":{ intDoor:"intDoor_mid", extDoor:"extDoor_mid", base:"base_poplar_4.25", case:"case_poplar_3.25", crown:"crown_poplar_3.25", hardware:"hardware_mid" },
    "Premium":{ intDoor:"intDoor_premium", extDoor:"extDoor_premium", base:"base_poplar_5.25", case:"case_poplar_4.25", crown:"crown_poplar_5.25", hardware:"hardware_designer" }
  };
  var lowesMockCatalog={ intDoor_basic:{price:92,unit:"each"}, intDoor_mid:{price:135,unit:"each"}, intDoor_premium:{price:200,unit:"each"}, extDoor_basic:{price:240,unit:"each"}, extDoor_mid:{price:520,unit:"each"}, extDoor_premium:{price:900,unit:"each"}, base_mdf_3.25:{price:22,unit:"pack",packSize:5,lengthFt:8}, case_mdf_2.25:{price:18,unit:"pack",packSize:6,lengthFt:7}, base_poplar_4.25:{price:3.20,unit:"LF"}, base_poplar_5.25:{price:3.80,unit:"LF"}, case_poplar_3.25:{price:2.50,unit:"LF"}, case_poplar_4.25:{price:3.20,unit:"LF"}, crown_poplar_3.25:{price:2.70,unit:"LF"}, crown_poplar_5.25:{price:4.10,unit:"LF"}, hardware_basic:{price:22,unit:"each"}, hardware_mid:{price:46,unit:"each"}, hardware_designer:{price:78,unit:"each"} };
  var hdMockCatalog={ intDoor_basic:{price:88,unit:"each"}, intDoor_mid:{price:132,unit:"each"}, intDoor_premium:{price:205,unit:"each"}, extDoor_basic:{price:260,unit:"each"}, extDoor_mid:{price:510,unit:"each"}, extDoor_premium:{price:940,unit:"each"}, base_mdf_3.25:{price:24,unit:"pack",packSize:5,lengthFt:8}, case_mdf_2.25:{price:20,unit:"pack",packSize:6,lengthFt:7}, base_poplar_4.25:{price:3.10,unit:"LF"}, base_poplar_5.25:{price:3.90,unit:"LF"}, case_poplar_3.25:{price:2.45,unit:"LF"}, case_poplar_4.25:{price:3.10,unit:"LF"}, crown_poplar_3.25:{price:2.65,unit:"LF"}, crown_poplar_5.25:{price:4.05,unit:"LF"}, hardware_basic:{price:21,unit:"each"}, hardware_mid:{price:47,unit:"each"}, hardware_designer:{price:80,unit:"each"} };

  var competitorService=(function(){
    var queue=new SimpleJobQueue();
    var state={ normalizedCatalog:{lowes:{},homedepot:{}}, lastFetch:{lowes:null, homedepot:null}, failures:[], snapshots:{lowes:[], homedepot:[]}, initialized:false };
    var connectors={ lowes:new CompetitorConnector({name:"Lowe\'s", token:"demo-token", rateLimit:{requestsPerInterval:8, intervalMs:60000}, catalog:lowesMockCatalog}), homedepot:new CompetitorConnector({name:"Home Depot", token:"demo-token", rateLimit:{requestsPerInterval:8, intervalMs:60000}, catalog:hdMockCatalog}) };
    function normalizeItem(item){ if(!item) return null; if(item.unit==="each") return {unit:"each", price:item.price}; if(item.unit==="LF") return {unit:"LF", price:item.price}; if(item.unit==="pack"){ var totalLF=(item.packSize||1)*(item.lengthFt||1); var p=totalLF? item.price/totalLF : item.price; return {unit:"LF", price:+p.toFixed(2)};} return {unit:item.unit, price:item.price}; }
    async function fetchAll(){ var keysNeeded=new Set(); Object.values(tierGenericMap).forEach(function(map){ Object.values(map).forEach(function(k){ if(k) keysNeeded.add(k); }); }); var keys=Array.from(keysNeeded); for(var v in connectors){ try{ var raw=await connectors[v].fetchPrices(keys); var norm={}; keys.forEach(function(k){ norm[k]=normalizeItem(raw[k]||null); }); state.normalizedCatalog[v]=norm; state.lastFetch[v]=Date.now(); state.snapshots[v].push({ts:state.lastFetch[v], catalog:norm}); if(state.snapshots[v].length>20) state.snapshots[v].shift(); } catch(e){ console.error("Fetch failed", v, e); state.failures.push({vendor:v, ts:Date.now(), error:String(e&&e.message?e.message:e)}); } }
      updateMonitoringUI(); }
    function schedule(){ setInterval(function(){ queue.push("fetchCompetitorPrices", fetchAll); }, 60000); }
    function computeTotalsForSelection(sel){ if(!sel||!sel.tier) return {lowes:null, homedepot:null}; var map=tierGenericMap[sel.tier]||tierGenericMap.Essentials; var numIntDoors=parseInt(sel.interiorDoors)||0; var numExtDoors=parseInt(sel.exteriorDoors)||0; var sqFt=parseFloat(sel.sqFt)||0; var numWindows=parseInt(sel.windows)||0; var mainLivingSqFt=parseFloat(sel.mainLivingSqFt)||(sqFt*0.35); var WASTE=0.10; var totalBaseLF=sqFt*1.0*(1+WASTE); var totalCasingLF=((numIntDoors*17)+(numExtDoors*20)+(numWindows*17))*(1+WASTE); var totalCrownLF= map.crown? Math.max(0,(4*Math.sqrt(mainLivingSqFt))*1.2)*(1+WASTE) : 0; function sum(v){ var cat=state.normalizedCatalog[v]||{}; function gp(key, unit){ var it=cat[key]; if(!it) return null; if(unit&&it.unit!==unit) return null; return it.price; } var total=0; var pInt=gp(map.intDoor,"each"); if(pInt!=null) total+=pInt*numIntDoors; var pExt=gp(map.extDoor,"each"); if(pExt!=null) total+=pExt*numExtDoors; var pBase=gp(map.base,"LF"); if(pBase!=null) total+=pBase*totalBaseLF; var pCase=gp(map.case,"LF"); if(pCase!=null) total+=pCase*totalCasingLF; if(map.crown){ var pCrown=gp(map.crown,"LF"); if(pCrown!=null) total+=pCrown*totalCrownLF; } var pHw=gp(map.hardware,"each"); if(pHw!=null) total+=pHw*(numIntDoors+numExtDoors); return total; } return {lowes:sum("lowes"), homedepot:sum("homedepot")}; }
    function init(){ if(state.initialized) return; state.initialized=true; schedule(); queue.push("initialFetch", fetchAll); }
    function getQueueStatus(){ return queue.statusText; }
    function getState(){ return state; }
    return { init:init, computeTotalsForSelection:computeTotalsForSelection, getQueueStatus:getQueueStatus, state:getState(), normalizeItem:normalizeItem, fetchNow:function(){ queue.push("manualFetch", fetchAll); } };
  })();

  function updateMonitoringUI(){ try{ var st=competitorService.state; var lf=st.lastFetch||{}; var fails=st.failures||[]; var lowesEl=document.getElementById("monLowesLastFetch"); if(lowesEl) lowesEl.textContent= lf.lowes? new Date(lf.lowes).toLocaleString() : "Never"; var hdEl=document.getElementById("monHdLastFetch"); if(hdEl) hdEl.textContent= lf.homedepot? new Date(lf.homedepot).toLocaleString() : "Never"; var monFail=document.getElementById("monFailures"); if(monFail) monFail.textContent= String(fails.filter(function(f){ return Date.now()-f.ts < 24*60*60*1000; }).length); var qEl=document.getElementById("monQueue"); if(qEl) qEl.textContent= competitorService.getQueueStatus(); var banner=document.getElementById("monAlertBanner"); if(banner){ var recentFail=fails.find(function(f){ return Date.now()-f.ts < 10*60*1000; }); var stale= (!lf.lowes || Date.now()-lf.lowes > 6*60*60*1000) || (!lf.homedepot || Date.now()-lf.homedepot > 6*60*60*1000); if(recentFail){ banner.className="comp-badge badge-error"; banner.textContent="ERROR"; } else if(stale){ banner.className="comp-badge badge-warn"; banner.textContent="STALE"; } else { banner.className="comp-badge badge-ok"; banner.textContent="OK"; } } var snapsEl=document.getElementById("monSnapshots"); if(snapsEl){ snapsEl.innerHTML=""; var items=[]; (st.snapshots.lowes||[]).slice(-3).forEach(function(s){ items.push({vendor:"Lowe\'s", ts:s.ts}); }); (st.snapshots.homedepot||[]).slice(-3).forEach(function(s){ items.push({vendor:"Home Depot", ts:s.ts}); }); items.sort(function(a,b){ return b.ts-a.ts; }); items.slice(0,6).forEach(function(item){ var d=document.createElement("div"); d.className="monitor-item"; d.innerHTML="<strong>"+item.vendor+"</strong><span>"+ new Date(item.ts).toLocaleString() +"</span>"; snapsEl.appendChild(d); }); } } catch(e){ console.warn("updateMonitoringUI failed", e);} }

  document.addEventListener("DOMContentLoaded", function(){ addNavButtonAndContent(); updateMonitoringUI();
    var matEl=document.getElementById("summaryMaterialPrice"); if(matEl){ var obs=new MutationObserver(function(){ try{ var pkg=document.getElementById("summaryPackage")?document.getElementById("summaryPackage").textContent:""; var m=pkg && pkg.match(/-\s*(Essentials|Select|Premium)/); var tier=m? m[1] : "Essentials"; var sel={ tier: tier, interiorDoors: parseInt((document.getElementById("irpInteriorDoors")||{}).value||"0"), exteriorDoors: parseInt((document.getElementById("irpExteriorDoors")||{}).value||"0"), sqFt: parseFloat((document.getElementById("irpSqFt")||{}).value||"0"), windows: parseInt((document.getElementById("irpWindows")||{}).value||"0"), mainLivingSqFt: parseFloat((document.getElementById("irpMainLivingSqFt")||{}).value||"0") }; var totals=competitorService.computeTotalsForSelection(sel); var mat=parseFloat((matEl.textContent||"").replace(/[^0-9.\-]/g,""))||0; var lowesTotalEl=document.getElementById("compLowesTotal"); var hdTotalEl=document.getElementById("compHdTotal"); if(lowesTotalEl) lowesTotalEl.textContent= totals.lowes!=null? "$"+ totals.lowes.toLocaleString("en-US",{minimumFractionDigits:2, maximumFractionDigits:2}) : "$--"; if(hdTotalEl) hdTotalEl.textContent= totals.homedepot!=null? "$"+ totals.homedepot.toLocaleString("en-US",{minimumFractionDigits:2, maximumFractionDigits:2}) : "$--"; var setDelta=function(vendorKey, compValue, deltaElId, statusElId){ var deltaEl=document.getElementById(deltaElId); var statusEl=document.getElementById(statusElId); if(!deltaEl||!statusEl) return; if(compValue==null){ deltaEl.textContent="--"; statusEl.className="comp-badge badge-warn"; statusEl.textContent="Stale"; return;} var delta=mat-compValue; var pct=compValue>0? delta/compValue:0; deltaEl.textContent=(delta>=0?"+":"") + "$" + Math.abs(delta).toLocaleString("en-US",{minimumFractionDigits:2, maximumFractionDigits:2}) + " ("+(pct*100).toFixed(1)+"%)"; deltaEl.className= delta>=0? "comp-delta-pos":"comp-delta-neg"; var last=competitorService.state.lastFetch||{}; var fails=competitorService.state.failures||[]; var lastTs=last[vendorKey]; var recentFail=fails.find(function(f){ return f.vendor===vendorKey && Date.now()-f.ts < 10*60*1000; }); if(!lastTs && recentFail){ statusEl.className="comp-badge badge-error"; statusEl.textContent="Error"; } else if(!lastTs || (Date.now()-lastTs) > 2*60*60*1000){ statusEl.className="comp-badge badge-warn"; statusEl.textContent="Stale"; } else { statusEl.className="comp-badge badge-ok"; statusEl.textContent="OK"; } };
        setDelta("lowes", totals.lowes, "compLowesDelta", "compLowesStatus"); setDelta("homedepot", totals.homedepot, "compHdDelta", "compHdStatus"); var luEl=document.getElementById("compLastUpdated"); if(luEl){ var last=competitorService.state.lastFetch||{}; var ts=Math.max(last.lowes||0, last.homedepot||0); luEl.textContent="Last updated: " + (ts? new Date(ts).toLocaleString() : "never"); } }catch(e){ console.warn("comp update failed", e);} }); obs.observe(matEl,{childList:true, characterData:true, subtree:true}); }
    document.getElementById("compRefreshBtn")?.addEventListener("click", function(){ competitorService.fetchNow(); setTimeout(function(){ updateMonitoringUI(); }, 600); });
    document.getElementById("monForceRefreshBtn")?.addEventListener("click", function(){ competitorService.fetchNow(); setTimeout(function(){ updateMonitoringUI(); }, 600); });
    document.getElementById("monRunTestsBtn")?.addEventListener("click", function(){ var out=document.getElementById("testResults"); if(!out) return; out.innerHTML=""; var log=function(ok,name,info){ var d=document.createElement("div"); d.className= ok? "pass":"fail"; d.textContent=(ok?"PASS: ":"FAIL: ")+name+(info?" - "+info:""); out.appendChild(d); }; try{ var r=competitorService.normalizeItem({price:20, unit:"pack", packSize:5, lengthFt:8}); log(r.unit==="LF" && Math.abs(r.price-0.5)<0.001, "normalize pack to LF"); }catch(e){ log(false,"normalize pack to LF", e.message);} try{ var c=new CompetitorConnector({ name:"Test", token:"t", rateLimit:{requestsPerInterval:1, intervalMs:1000}, catalog:{a:{price:1, unit:"each"}, b:{price:2, unit:"each"}}); c.fetchPrices(["a"]); c.fetchPrices(["b"]); log(false,"rate limiting throws"); } catch(e){ log(true,"rate limiting throws"); } try{ var norm={}; Object.keys(lowesMockCatalog).forEach(function(k){ norm[k]=competitorService.normalizeItem(lowesMockCatalog[k]); }); competitorService.state.normalizedCatalog.lowes=norm; var t=competitorService.computeTotalsForSelection({ tier:"Essentials", interiorDoors:10, exteriorDoors:2, sqFt:2000, windows:10, mainLivingSqFt:700 }); log(typeof t.lowes==="number" && t.lowes>0, "computeTotalsForSelection"); } catch(e){ log(false,"computeTotalsForSelection", e.message); } try{ competitorService.state.failures.push({ vendor:"lowes", ts:Date.now(), error:"x"}); updateMonitoringUI(); var b=document.getElementById("monAlertBanner"); log(b && b.className.indexOf("badge-error")>=0, "monitor banner shows error"); } catch(e){ log(false,"monitor banner shows error", e.message); } });
    competitorService.init();
    updateMonitoringUI();
  });
})();
