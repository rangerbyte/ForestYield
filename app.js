/* Formulario, vista previa, informes guardados y firmas */
"use strict";
pdfjsLib.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.js";

const $ = id => document.getElementById(id);
const esc = s => String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const es = (n,d=2) => n.toLocaleString("es-ES",{maximumFractionDigits:d});

/* ---------- formulario ---------- */
const FILAS_ESP = [["esp","Especie"],["edad","Edad media (años)"],["espAct","Espesura actual (pies/ha)"],
  ["espTras","Espesura tras el aprov. (pies/ha)"],["diam","Diámetro medio tras el aprov."],["regen","Regeneración"]];
// [casilla, etiqueta, [[campo de texto, etiqueta, propuestas]]]
const RESTOS = [["trituracion","Trituración"],["extraccion","Extracción"],
  ["quema","Quema",[["desde","Desde",["Periodo establecido"]],["hasta","Hasta",["por el Servicio Territorial"]]]],
  ["otros","Otros",[["otrosTxt","Indicar cuáles"]]]];
const CONDIC = [["dph","Aprovechamiento en Zona de Dominio Público Hidráulico"],
  ["selvicola","Cumple las condiciones del modelo selvícola (referente selvícola)"],
  ["iof","Cumple las directrices de gestión del IOF o del PORF"],
  ["subvencion","Con cargo a subvenciones",[["subvencionTxt","Expte. Nº"]]],
  ["cultivo","Cambio de cultivo",[["cultivoTxt","Expte. Nº"]]],
  ["concentracion","Área sujeta a concentración parcelaria"],
  ["amenazadas","Afecta a especies amenazadas",[["amenazadasTxt","Indicar cuáles"]]],
  ["protegida","Afecta a un área protegida (Red Natura, Parques Naturales, etc.)",[["protegidaTxt","Especificar"]]],
  ["ultimos5","Algún aprovechamiento o tratamiento en los últimos 5 años",[["ultimos5Txt","Describir brevemente"]]],
  ["arbol","Afecta a un árbol singular",[["arbolTxt","Indicar cuál"]]],
  ["infra","Afecta a la ejecución de una infraestructura",[["infraTxt","Indicar cuál"]]],
  ["bio","Terreno de orientación bioenergética a efectos de la certificación"],
  ["pastoreo","Necesario acotado al pastoreo",[["pastoreoEpoca","Época"],["pastoreoDuracion","Duración"]]],
  ["revision","Requiere revisión técnica"],["mayor","Mayor cuantía"],["menor","Menor cuantía"]];
const FRASES = [
  "Se informa favorablemente el aprovechamiento, de conformidad con la propuesta de señalamiento y demarcación recogida en el presente informe, y no con la propuesta presentada por el interesado, circunstancia que se le comunica.",
  "No se emite ni se entrega Propuesta de Señalamiento/Demarcación.",
  "La corta por entresaca se realizará dejando un pie de cada tres.",
  "La quema se realizará en época de peligro bajo, en las fechas especificadas anualmente por el Servicio Territorial de Medio Ambiente."];

const casilla = ([k,et,textos]) => `<label class="casilla"><input type="checkbox" data-k="${k}"><span>${esc(et)}</span></label>` +
  (textos ? `<div class="sub rejilla" data-de="${k}" hidden>` + textos.map(([t,e,sug]) =>
    `<label>${esc(e)} <input type="text" data-k="${t}"${sug?` list="l-${t}"`:""}>${sug?`<datalist id="l-${t}">${sug.map(s=>`<option value="${esc(s)}">`).join("")}</datalist>`:""}</label>`).join("") + `</div>` : "");

$("dasocraticos").innerHTML =
  `<label>Superficie real afectada por el aprovechamiento (ha) <input type="text" data-k="superficie" inputmode="decimal"></label>
   <div class="esp"><span></span><b>Nº 1</b><b>Nº 2</b><b>Nº 3</b>` + FILAS_ESP.map(([k,et]) => `<span>${et}</span>` + [1,2,3].map(i =>
     k==="regen" ? `<select data-k="${k+i}" aria-label="${et}, especie ${i}"><option value="">–</option><option value="I">I</option><option value="PS">PS</option><option value="S">S</option></select>`
     : `<input type="text" data-k="${k+i}" aria-label="${et}, especie ${i}"${k==="esp"?"":' inputmode="decimal"'}>`).join("")).join("") +
  `</div><p class="nota">Regeneración: I insuficiente, PS parcial suficiente, S suficiente. Espesuras, diámetro y regeneración son solo para cortas.</p>`;
$("restos").innerHTML = RESTOS.map(casilla).join("");
$("condicionantes").innerHTML = CONDIC.map(casilla).join("") +
  `<label style="margin-top:8px">Época de exclusión de ejecución no ordinaria recomendada (justificar) <input type="text" data-k="exclusion"></label>`;

let inf = null;          // informe abierto: {id, nombre, pdf, st, datos, sitio, textos}
let salida = null, hayAvisos = [];
const form = $("form");

const leeLS = (k,def) => { try{ const v = JSON.parse(localStorage.getItem(k)); return v==null?def:v; }catch(e){ return def; } };
const ponLS = (k,v) => { try{ localStorage.setItem(k,JSON.stringify(v)); return true; }
  catch(e){ alert("El navegador no ha podido guardarlo: el almacenamiento está lleno o bloqueado."); return false; } };

function volcar(){
  form.querySelectorAll("[data-k]").forEach(el => {
    const v = inf.st[el.dataset.k];
    if(el.type==="checkbox") el.checked = !!v;
    else if(el.type==="radio") el.checked = v===el.value;
    else el.value = v||"";
  });
  dependientes();
}
function dependientes(){
  form.querySelectorAll("[data-de]").forEach(d => d.hidden = !inf.st[d.dataset.de]);
  const d = $("opciones").querySelector("[data-k=diferente]");
  if(d) d.closest("label").hidden = inf.st.opcion!=="I";
}
form.addEventListener("input", e => {
  const el = e.target, k = el.dataset.k; if(!k || !inf) return;
  inf.st[k] = el.type==="checkbox" ? el.checked : el.value;
  // lo que se oculta al desmarcar una casilla no debe quedar escrito en el PDF
  const caja = el.type==="checkbox" && !el.checked && form.querySelector(`[data-de="${k}"]`);
  if(caja) caja.querySelectorAll("[data-k]").forEach(i=>{ i.value = ""; inf.st[i.dataset.k] = ""; });
  if(k==="fdo" || k==="lugar") ponLS("aprov_prefs",{...leeLS("aprov_prefs",{}),[k]:el.value});
  dependientes(); cambio();
});

function pintarResumen(){
  const D = inf.datos, sup = D.recintos.reduce((s,r)=>s+r.sup,0);
  $("resumen").innerHTML = `<h2>Expediente ${esc(D.expediente||inf.nombre)}</h2>
    <p>${esc(D.solicitante)}</p>
    <p class="nota">${D.cuartel?`Cuartel ${esc(D.cuartel)}, comarca de ${esc(D.comarca)}. `:""}${D.recintos.length} recintos, ${es(sup)} ha solicitadas.</p>` +
    (D.actuaciones.length ? `<table><tr><th>Actuación solicitada</th><th class="n">Árboles</th><th class="n">m³</th></tr>` + D.actuaciones.map(a =>
      `<tr><td><i>${esc(a.especie)}</i> · ${esc(a.tipo)}<br><span class="nota">${esc(a.clase)}. ${a.filas.map(f=>`${esc(f.clase)} cm: ${es(f.n)}`).join("; ")}${sup>0&&/corta/i.test(a.tipo)?`. Media: ${es(a.n/sup,1)} pies/ha`:""}</span></td><td class="n">${es(a.n)}</td><td class="n">${es(a.m3)}</td></tr>`).join("") + `</table>` : "") +
    (D.recintos.length ? `<details><summary>Ver recintos</summary><table><tr><th>Municipio</th><th>Pol.</th><th>Parc.</th><th>Rec.</th><th class="n">ha</th></tr>` +
      D.recintos.map(r=>`<tr><td>${esc(r.municipio)}</td><td>${esc(r.pol)}</td><td>${esc(r.parc)}</td><td>${esc(r.rec)}</td><td class="n">${es(r.sup)}</td></tr>`).join("") + `</table></details>` : "");
}
function pintarOpciones(){
  $("opciones").innerHTML = ["I","II","III"].map(o => `<label class="casilla"><input type="radio" name="opcion" data-k="opcion" value="${o}"><span><b>${o}.</b> ${esc(inf.textos[o]||"")}</span></label>` +
    (o==="I" && inf.sitio.diferente ? `<label class="casilla sub"><input type="checkbox" data-k="diferente"><span>Se realiza propuesta de señalamiento diferente a lo solicitado</span></label>` : "")).join("");
  $("campoLugar").hidden = !inf.sitio.lugar;
}

/* ---------- abrir ---------- */
const hoy = () => { const d = new Date(); return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); };
function aviso(t){ $("msg").textContent = t||""; $("msg").hidden = !t; }

function estadoInicial(D){
  const p = leeLS("aprov_prefs",{}), st = {fecha:hoy(), fdo:p.fdo||"", lugar:p.lugar||""};
  [...new Set(D.actuaciones.map(a=>a.especie).filter(Boolean))].slice(0,3)
    .forEach((e,i)=>st["esp"+(i+1)] = e.replace(/^([A-Z])[a-zà-ú]+ (?!spp?\.)/,"$1. "));
  return st;
}
async function abrirArchivo(file){
  aviso("");
  if(!file) return;
  let bytes, L;
  try{ bytes = new Uint8Array(await file.arrayBuffer()); L = await Plantilla.leer(bytes); }
  catch(e){ console.error(e); return aviso("No se ha podido abrir «"+file.name+"». Comprueba que es un PDF y que no está protegido."); }
  if(!L.valido) return aviso("«"+file.name+"» no parece una petición de informe de aprovechamiento: no aparecen los cuadros reservados al agente.");
  const id = L.datos.expediente || file.name;
  let previo = null; try{ previo = await bd("get",id); }catch(e){}
  if(previo && !confirm("Ya tienes un informe empezado de "+id+". ¿Continuar con lo que rellenaste?\n\nSi cancelas, se empezará de nuevo y se perderá lo anterior.")) previo = null;
  mostrar({id, nombre:file.name, pdf:bytes, st:previo?previo.st:estadoInicial(L.datos), ...L});
}
function mostrar(i){
  inf = i; salida = null;
  pintarResumen(); pintarOpciones(); volcar(); pintarFirmas();
  $("inicio").hidden = true; $("editor").hidden = false; $("btnInicio").hidden = false;
  verPestana(false); $("paginas").innerHTML = ""; scrollTo(0,0);
  cambio(true);
}
$("btnInicio").onclick = async () => {
  clearTimeout(reloj); await guardar(); inf = null;
  $("inicio").hidden = false; $("editor").hidden = true; $("btnInicio").hidden = true; listar();
};
$("drop").onclick = () => $("file").click();
$("file").onchange = e => { const f = e.target.files[0]; e.target.value = ""; abrirArchivo(f); };
addEventListener("dragover", e => { e.preventDefault(); $("drop").classList.add("sobre"); });
addEventListener("dragleave", e => { if(!e.relatedTarget) $("drop").classList.remove("sobre"); });
addEventListener("drop", e => { e.preventDefault(); $("drop").classList.remove("sobre"); if(!inf) abrirArchivo(e.dataTransfer.files[0]); });
addEventListener("paste", e => { const f = [...e.clipboardData.files].find(f=>/pdf/.test(f.type)); if(f && !inf){ e.preventDefault(); abrirArchivo(f); } });

/* ---------- informes guardados (IndexedDB, solo en este dispositivo) ---------- */
let base = null;
function bd(op,arg){
  base = base || new Promise((ok,no) => {
    const r = indexedDB.open("aprovechamientos",1);
    r.onupgradeneeded = () => r.result.createObjectStore("informes",{keyPath:"id"});
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  return base.then(db => new Promise((ok,no) => {
    const r = db.transaction("informes", op==="get"||op==="getAll" ? "readonly" : "readwrite").objectStore("informes")[op](...(arg===undefined?[]:[arg]));
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
}
async function guardar(){
  if(!inf) return;
  try{ await bd("put",{id:inf.id, nombre:inf.nombre, pdf:inf.pdf, st:inf.st, solicitante:inf.datos.solicitante, fecha:Date.now()}); }
  catch(e){ console.warn("No se ha guardado",e); }
}
async function listar(){
  let l = []; try{ l = await bd("getAll"); }catch(e){}
  $("panelGuardados").hidden = !l.length;
  $("guardados").innerHTML = "";
  l.sort((a,b)=>b.fecha-a.fecha).forEach(r => {
    const li = document.createElement("li");
    li.innerHTML = `<button class="abrir">${esc(r.id)}<small>${esc(r.solicitante)}</small><small>Modificado el ${new Date(r.fecha).toLocaleString("es-ES",{dateStyle:"short",timeStyle:"short"})}</small></button><button class="borrar" aria-label="Borrar ${esc(r.id)}">Borrar</button>`;
    li.querySelector(".abrir").onclick = async () => {
      try{ mostrar({id:r.id, nombre:r.nombre, pdf:r.pdf, st:r.st, ...await Plantilla.leer(r.pdf)}); }
      catch(e){ console.error(e); aviso("No se ha podido abrir el informe guardado."); }
    };
    li.querySelector(".borrar").onclick = async () => {
      if(confirm("¿Borrar el informe "+r.id+" de este dispositivo? No se puede deshacer.")){ await bd("delete",r.id); listar(); }
    };
    $("guardados").append(li);
  });
}

/* ---------- vista previa ---------- */
let reloj = 0, turno = 0;
function cambio(ya){
  salida = null; pendientes(); clearTimeout(reloj);
  reloj = setTimeout(async () => { guardar(); await generar(); pintar(); }, ya?0:450);
}
async function generar(){
  const i = inf, f = firmaElegida();
  const r = await Plantilla.rellenar(i.pdf, i.sitio, i.st, f && f.mime ? "data:"+f.mime+";base64,"+f.b64 : null);
  if(i!==inf) return null;
  salida = r.bytes; hayAvisos = r.avisos; pendientes();
  return salida;
}
async function pintar(){
  if(!salida) return;
  const t = ++turno, doc = await pdfjsLib.getDocument({data:salida.slice(0), isEvalSupported:false}).promise;
  const hojas = [];
  for(let p=1; p<=doc.numPages; p++){
    const page = await doc.getPage(p), vp = page.getViewport({scale:2}), c = document.createElement("canvas");
    c.width = vp.width; c.height = vp.height; c.setAttribute("aria-label","Hoja "+p);
    await page.render({canvasContext:c.getContext("2d"), viewport:vp}).promise;
    if(t!==turno){ doc.destroy(); return; }
    hojas.push(c);
  }
  doc.destroy();
  const v = $("vista"), y = v.scrollTop; $("paginas").replaceChildren(...hojas); v.scrollTop = y;
}
function pendientes(){
  const s = inf.st, f = [];
  if(!s.opcion) f.push("elegir la opción I, II o III");
  if(s.opcion==="III" && !(s.observaciones||"").trim()) f.push("motivar el informe desfavorable en observaciones");
  if(!s.fecha) f.push("la fecha");
  if(!(s.fdo||"").trim()) f.push("el nombre en Fdo.");
  if(!firmaElegida()) f.push("la firma");
  const t = []; if(f.length) t.push("Falta: "+f.join(", ")+".");
  if(hayAvisos.length) t.push("Hay textos que no caben en su hueco; acórtalos: "+hayAvisos.map(k=>{
    const el = form.querySelector(`[data-k="${k}"]`);
    return k==="observaciones" ? "Observaciones" : el.getAttribute("aria-label") || el.closest("label").textContent.trim();
  }).join("; ")+".");
  $("pendiente").textContent = t.join(" ") || "Informe completo";
  $("pendiente").className = t.length ? "" : "ok";
}
function verPestana(v){
  $("editor").classList.toggle("ver-vista",v);
  $("tabForm").setAttribute("aria-pressed",!v); $("tabVista").setAttribute("aria-pressed",v);
}
$("tabForm").onclick = () => verPestana(false);
$("tabVista").onclick = () => verPestana(true);

/* ---------- salida ---------- */
const nombreSalida = () => "informe_"+inf.id.replace(/\.pdf$/i,"").replace(/[^\w-]+/g,"_")+".pdf";
async function archivo(){
  const b = salida || await generar();
  return new File([b], nombreSalida(), {type:"application/pdf"});
}
$("btnDescargar").onclick = async () => {
  try{
    const f = await archivo(), a = document.createElement("a");
    a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }catch(e){ console.error(e); alert("No se ha podido crear el PDF: "+e.message); }
};
try{ $("btnCompartir").hidden = !(navigator.canShare && navigator.canShare({files:[new File(["x"],"x.pdf",{type:"application/pdf"})]})); }catch(e){}
$("btnCompartir").onclick = async () => {
  try{ const f = await archivo(); await navigator.share({files:[f], title:f.name}); }
  catch(e){ if(e.name!=="AbortError"){ console.error(e); alert("No se ha podido compartir. Usa «Descargar PDF»."); } }
};

/* ---------- frases ---------- */
function pintarFrases(){
  const mias = leeLS("aprov_frases",[]);
  $("frases").innerHTML = `<option value="">Insertar una frase…</option>` + FRASES.map(f=>`<option value="${esc(f)}">${esc(f)}</option>`).join("") +
    (mias.length ? `<optgroup label="Mis frases">${mias.map(f=>`<option value="${esc(f)}">${esc(f)}</option>`).join("")}</optgroup>` : "");
  $("fraseBorrar").hidden = true;
}
let ultimaFrase = "";
$("frases").onchange = e => {
  const f = e.target.value; if(!f) return;
  const t = $("observaciones"); t.value = (t.value.trim() ? t.value.trim()+"\n" : "") + f;
  t.dispatchEvent(new Event("input",{bubbles:true}));
  e.target.value = ""; ultimaFrase = f; $("fraseBorrar").hidden = !leeLS("aprov_frases",[]).includes(f);
};
$("fraseGuardar").onclick = () => {
  const f = $("observaciones").value.trim(), m = leeLS("aprov_frases",[]);
  if(f && !m.includes(f) && !FRASES.includes(f)) ponLS("aprov_frases",[...m,f]);
  pintarFrases();
};
$("fraseBorrar").onclick = () => { ponLS("aprov_frases",leeLS("aprov_frases",[]).filter(f=>f!==ultimaFrase)); pintarFrases(); };

/* ---------- firmas ----------
   Mismo almacén y formato que «Rellenar Informes»: si las dos aplicaciones
   se sirven desde el mismo dominio comparten las firmas guardadas. */
const firmas = () => leeLS("mis_firmas",[]);
const firmaElegida = () => inf && inf.st.firma!=="no" ? firmas().find(f=>f.id===(inf.st.firma||leeLS("aprov_prefs",{}).firma)) : null;
function pintarFirmas(){
  const l = firmas(), el = firmaElegida(); $("firmas").innerHTML = "";
  if(!l.length) $("firmas").innerHTML = `<p class="nota">Aún no hay ninguna firma. Se guardará solo en este navegador.</p>`;
  else [...l,{id:"no",name:"Sin firma"}].forEach(f => {
    const d = document.createElement("div"); d.className = "firma";
    d.innerHTML = `<label class="casilla"><input type="radio" name="firma" ${(el?el.id:"no")===f.id?"checked":""}><span>${f.b64?`<img alt="${esc(f.name)}" src="data:${esc(f.mime)};base64,${esc(f.b64)}">`:esc(f.name)}</span></label>${f.b64?`<button type="button">Borrar</button>`:""}`;
    d.querySelector("input").onchange = () => elegirFirma(f.id);
    if(f.b64) d.querySelector("button").onclick = () => {
      if(!confirm("¿Borrar esta firma del navegador?")) return;
      ponLS("mis_firmas",firmas().filter(x=>x.id!==f.id)); pintarFirmas(); cambio();
    };
    $("firmas").append(d);
  });
}
function elegirFirma(id){
  inf.st.firma = id; if(id!=="no") ponLS("aprov_prefs",{...leeLS("aprov_prefs",{}),firma:id});
  pintarFirmas(); cambio();
}
/* Deja el papel transparente y recorta los bordes: la firma no tapa el impreso */
function guardarFirma(cv){
  const g = cv.getContext("2d"), im = g.getImageData(0,0,cv.width,cv.height), d = im.data;
  let x0=cv.width, y0=cv.height, x1=-1, y1=-1;
  for(let i=0;i<d.length;i+=4){
    const lum = Math.min(d[i],d[i+1],d[i+2]);
    if(lum>225) d[i+3] = 0; else if(lum>170) d[i+3] = Math.min(d[i+3],(225-lum)*255/55);
    if(d[i+3]>40){ const x=(i/4)%cv.width, y=Math.floor(i/4/cv.width); x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y); }
  }
  if(x1<0){ alert("No se ve ninguna firma. Prueba otra vez."); return false; }
  g.putImageData(im,0,0);
  const w = x1-x0+1, h = y1-y0+1, e = Math.min(1,600/Math.max(w,h)), o = document.createElement("canvas");
  o.width = Math.max(1,w*e); o.height = Math.max(1,h*e);
  o.getContext("2d").drawImage(cv,x0,y0,w,h,0,0,o.width,o.height);
  const l = firmas(), f = {id:"f"+Date.now(), name:"Firma "+(l.length+1), mime:"image/png", b64:o.toDataURL("image/png").split(",")[1]};
  if(!ponLS("mis_firmas",[...l,f])) return false;
  elegirFirma(f.id); return true;
}
$("firmaImagen").onclick = () => $("firmaFile").click();
$("firmaFile").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if(!f) return;
  try{
    const b = await createImageBitmap(f), k = Math.min(1,1600/Math.max(b.width,b.height)), c = document.createElement("canvas");
    c.width = b.width*k; c.height = b.height*k; c.getContext("2d").drawImage(b,0,0,c.width,c.height); guardarFirma(c);
  }catch(err){ console.error(err); alert("No se ha podido leer esa imagen. Usa JPEG o PNG."); }
};
const lz = $("lienzo"), gz = lz.getContext("2d",{willReadFrequently:true}); let trazo = null;
const punto = e => { const r = lz.getBoundingClientRect(); return [(e.clientX-r.left)*lz.width/r.width,(e.clientY-r.top)*lz.height/r.height]; };
const limpiar = () => gz.clearRect(0,0,lz.width,lz.height);
lz.onpointerdown = e => { lz.setPointerCapture(e.pointerId); trazo = punto(e); };
lz.onpointermove = e => {
  if(!trazo) return; const p = punto(e);
  gz.strokeStyle = "#0d1b8c"; gz.lineWidth = 6; gz.lineCap = gz.lineJoin = "round";
  gz.beginPath(); gz.moveTo(...trazo); gz.lineTo(...p); gz.stroke(); trazo = p;
};
lz.onpointerup = lz.onpointercancel = () => trazo = null;
$("firmaDibujar").onclick = () => { limpiar(); $("dlgFirma").showModal(); };
$("lienzoLimpiar").onclick = limpiar;
$("lienzoCancelar").onclick = () => $("dlgFirma").close();
$("lienzoGuardar").onclick = () => { if(guardarFirma(lz)) $("dlgFirma").close(); };

pintarFrases(); listar();
if("serviceWorker" in navigator && /^http/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(()=>{});
