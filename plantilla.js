/* Todo lo que depende del impreso: leer la petición, localizar los huecos
   del agente y escribir en ellos. Coordenadas PDF: puntos, origen abajo. */
"use strict";

const Plantilla = (() => {

// El impreso lleva dos cuadros pegados como imagen. Sus huecos se miden en
// píxeles de esa imagen, así valen aunque el cuadro baje o cambie de hoja.
const CUADROS = {
  daso: {w:1724, h:399},
  cond: {w:1726, h:591}
};
const COL = [[1161,1357],[1357,1540],[1540,1724]];
const FILAS = [["esp",142],["edad",180],["espAct",217],["espTras",253],["diam",289],["regen",324]];

// casillas: [cuadro, x, y, ancho, alto]
const CASILLAS = {
  trituracion:["daso",520,345,20,15], extraccion:["daso",757,345,20,15],
  quema:["daso",960,345,20,15], otros:["daso",1154,345,20,15],
  dph:["cond",19,47,17,13], selvicola:["cond",19,116,17,13], iof:["cond",19,185,17,13],
  subvencion:["cond",19,228,17,13], cultivo:["cond",19,258,17,13],
  concentracion:["cond",19,297,17,13], amenazadas:["cond",19,341,17,13],
  protegida:["cond",19,410,17,13], ultimos5:["cond",19,479,17,13],
  arbol:["cond",854,47,17,13], infra:["cond",854,116,17,13], bio:["cond",854,187,17,13],
  pastoreo:["cond",854,243,17,13], revision:["cond",854,300,17,13],
  mayor:["cond",1177,300,17,13], menor:["cond",1397,300,17,13]
};
// textos: [cuadro, [[x inicial, x final, línea base], …renglones]]
const TEXTOS = {
  superficie:["daso",[[540,1150,142]]],
  otrosTxt:["daso",[[1182,1715,359]]],
  desde:["daso",[[662,1015,390]]], hasta:["daso",[[1142,1540,390]]],
  subvencionTxt:["cond",[[386,776,239]]], cultivoTxt:["cond",[[389,784,269]]],
  amenazadasTxt:["cond",[[440,1715,355],[43,1715,385]]],
  protegidaTxt:["cond",[[692,1715,424],[43,1715,454]]],
  ultimos5Txt:["cond",[[893,1715,493],[43,1715,523],[43,1715,551]]],
  arbolTxt:["cond",[[1210,1715,61],[878,1715,91]]],
  infraTxt:["cond",[[1362,1715,130],[878,1715,160]]],
  pastoreoEpoca:["cond",[[1197,1425,257]]], pastoreoDuracion:["cond",[[1514,1715,257]]],
  exclusion:["cond",[[648,1715,582]]]
};

// estadillo de señalamiento: columnas [x inicial, x final] y filas (línea de abajo)
const EST = {
  esp:[79.9,219.1], corta:[219.6,248.2], poda:[248.6,278.3], clase:[278.8,348.2], nPoda:[411.7,474], nCorta:[474.5,536.8],
  y0:842-358.4, paso:24.65, filas:["<10","10-19","20-29","30-39","40-49",">50"]
};

/* Reparte las líneas en hojas: en cada una solo cabe una fila por diámetro */
function hojasSenal(lineas){
  const hojas = [];
  for(const l of lineas||[]){
    const n = parseInt(l.n,10), f = EST.filas.indexOf(l.diam);
    if(!(n>0) || f<0) continue;
    const k = l.tipo==="Poda" ? "nPoda" : "nCorta", igual = r => r && !r[k] && r.esp===l.esp && r.clase===l.clase;
    let h = hojas.find(h=>igual(h[f])) || hojas.find(h=>!h[f]);
    if(!h) hojas.push(h = []);
    h[f] = h[f] || {esp:l.esp||"", clase:l.clase||""};
    h[f][k] = n;
  }
  return hojas;
}

// «EAM» siempre en mayúsculas; el resto del texto se deja como esté
const eamMayus = s => String(s||"").replace(/\beam(?=\b|\d)/gi,"EAM");

const mul = (a,b) => [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3],
  a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];

/* Imágenes y casillas dibujadas con líneas que hay en una hoja */
async function dibujos(page){
  const {OPS} = pdfjsLib, ops = await page.getOperatorList();
  let m = [1,0,0,1,0,0]; const pila = [], imgs = [], vert = [];
  ops.fnArray.forEach((f,i) => {
    const a = ops.argsArray[i];
    if(f===OPS.save) pila.push(m);
    else if(f===OPS.restore) m = pila.pop() || m;
    else if(f===OPS.transform) m = mul(m,a);
    else if(f===OPS.paintFormXObjectBegin){ pila.push(m); if(a[0]) m = mul(m,a[0]); }
    else if(f===OPS.paintFormXObjectEnd) m = pila.pop() || m;
    else if(f===OPS.paintImageXObject)
      imgs.push({pw:a[1], ph:a[2], x:m[4], y:Math.min(m[5],m[5]+m[3]), w:Math.abs(m[0]), h:Math.abs(m[3])});
    else if(f===OPS.constructPath){
      let p = 0; const c = a[1];
      for(const op of a[0]){
        if(op===OPS.rectangle){
          const [x,y,w,h] = c.slice(p,p+4); p += 4;
          const X = m[0]*x+m[4], Y = m[3]*y+m[5], W = m[0]*w, H = m[3]*h;
          if(Math.abs(W)<.6 && Math.abs(H)>9 && Math.abs(H)<14)
            vert.push({x:X, y:Math.min(Y,Y+H), h:Math.abs(H)});
        }
        else if(op===OPS.moveTo || op===OPS.lineTo) p += 2;
        else if(op===OPS.curveTo) p += 6;
        else if(op===OPS.curveTo2 || op===OPS.curveTo3) p += 4;
      }
    }
  });
  // una casilla son dos líneas verticales iguales separadas unos 8 pt
  const cajas = [];
  vert.sort((a,b)=>a.x-b.x).forEach(a => {
    const b = vert.find(v => v.x-a.x>6 && v.x-a.x<11 && Math.abs(v.y-a.y)<.5);
    if(b && !cajas.some(c=>Math.abs(c.x-a.x)<2 && Math.abs(c.y-a.y)<2))
      cajas.push({x:a.x, y:a.y, w:b.x-a.x, h:a.h});
  });
  return {imgs, cajas};
}

/* Renglones de texto de una hoja, de arriba abajo */
function renglones(items){
  const ls = [];
  for(const it of [...items].sort((a,b)=>b.y-a.y || a.x-b.x)){
    const l = ls.find(l=>Math.abs(l.y-it.y)<2.5);
    if(l) l.items.push(it); else ls.push({y:it.y, items:[it]});
  }
  for(const l of ls){
    l.items.sort((a,b)=>a.x-b.x);
    l.x = l.items[0].x;
    l.fin = Math.max(...l.items.map(i=>i.x+i.w));
    l.s = l.items.reduce((s,i,k) => {
      const ant = l.items[k-1];
      return s + (ant && i.x-(ant.x+ant.w)>1.5 ? " " : "") + i.s;
    }, "").replace(/\s+/g," ").trim();
  }
  return ls;
}

const numero = s => parseFloat(String(s).replace(/\./g,"").replace(",","."));

function leerDatos(hojas){
  const D = {expediente:"", solicitante:"", cuartel:"", comarca:"", recintos:[], actuaciones:[]};
  const txt = hojas.map(h=>h.lineas.filter(l=>l.y<700 && l.y>45).map(l=>l.s).join(" ")).join(" ").replace(/\s+/g," ");
  const m = (re,i=1) => ((txt.match(re)||[])[i]||"").trim();
  D.expediente = m(/Expediente N[ºo°]\s*([\w/-]+)/i);
  D.solicitante = m(/Solicitante:\s*(.+?)\s*Direcci[óo]n:/i);
  D.cuartel = m(/cuartel N[ºo°]\s*(\S+) de la comarca/i);
  D.comarca = m(/la comarca de (.+?), con/i);

  const grupos = [], cab = new Map(); let claseAnt = "";
  for(const h of hojas){
    const en = (l,a,b) => l.items.filter(i=>{const c=i.x+i.w/2; return c>=a && c<b;}).map(i=>i.s).join(" ").trim();
    for(const l of h.lineas){
      const sup = en(l,441,480), pol = en(l,348,379), parc = en(l,379,410);
      if(/^[\d.]+,\d+$/.test(sup) && /^\d+$/.test(pol) && /^\d+$/.test(parc))
        D.recintos.push({n:en(l,100,122), municipio:en(l,122,286), pol, parc, rec:en(l,410,441), sup:numero(sup)});
    }
    const items = h.lineas.flatMap(l=>l.items);
    const centro = i => i.x+i.w/2;
    const clases = items.filter(i=>centro(i)>402 && centro(i)<459 && /^([<>]\s?\d+|\d+-\d+)$/.test(i.s.trim())).sort((a,b)=>b.y-a.y);
    for(const c of clases){
      const cl = c.s.replace(/\s/g,"");
      if(cl===claseAnt) continue;            // fila partida entre dos hojas
      if(cl.startsWith("<") || !grupos.length) grupos.push([]);
      claseAnt = cl;
      const v = (a,b) => (items.find(i=>centro(i)>a && centro(i)<b && Math.abs(i.y-c.y)<4)||{s:"0"}).s;
      grupos[grupos.length-1].push({clase:cl, n:numero(v(459,501)), m3:numero(v(501,552))});
    }
    const nums = clases.length ? items.filter(i=>centro(i)>47 && centro(i)<94 && /^\d+$/.test(i.s.trim())) : [];
    for(const n of nums){
      if(cab.has(n.s.trim())) continue;
      const celda = (a,b) => items.filter(i => centro(i)>a && centro(i)<b && i.s.trim() && Math.abs(i.y-n.y)<45 &&
          nums.every(o=>Math.abs(o.y-i.y)>=Math.abs(n.y-i.y)) && !/^(especie|tipo de|obtenci[óo]n|clase de aprovechamiento)$/i.test(i.s.trim()))
        .sort((p,q)=>q.y-p.y||p.x-q.x).map(i=>i.s.trim()).join(" ").replace(/\s+/g," ");
      cab.set(n.s.trim(), {especie:celda(94,204), tipo:celda(204,261), clase:celda(261,402)});
    }
  }
  [...cab.values()].forEach((c,i) => {
    const filas = (grupos[i]||[]).filter(f=>f.n>0);
    D.actuaciones.push({...c, filas, n:filas.reduce((s,f)=>s+f.n,0), m3:filas.reduce((s,f)=>s+(f.m3||0),0)});
  });
  return D;
}

/* Lee la petición: datos que trae y sitio exacto de cada hueco del agente */
async function leer(bytes){
  const doc = await pdfjsLib.getDocument({data:bytes.slice(0), isEvalSupported:false}).promise;
  const hojas = [];
  for(let p=1; p<=doc.numPages; p++){
    const page = await doc.getPage(p);
    const items = (await page.getTextContent()).items.filter(i=>i.str && i.str.trim())
      .map(i=>({s:i.str, x:i.transform[4], y:i.transform[5], w:i.width}));
    hojas.push({lineas:renglones(items), ...await dibujos(page)});
  }
  const sitio = {daso:[], cond:[], opciones:[], diferente:null};
  hojas.forEach((h,p) => {
    for(const im of h.imgs) for(const k in CUADROS){
      const c = CUADROS[k];
      if(im.w>400 && Math.abs(im.pw/im.ph - c.w/c.h) < .06) sitio[k].push({p, ...im});
    }
    for(const c of h.cajas.sort((a,b)=>b.y-a.y)){
      const l = h.lineas.filter(l=>Math.abs(l.y-c.y)<14 && l.fin>c.x).sort((a,b)=>Math.abs(a.y-c.y)-Math.abs(b.y-c.y))[0];
      if(c.x<56) sitio.opciones.push({p, ...c}); else if(l) sitio.diferente = {p, ...c};
    }
    const busca = re => { const l = h.lineas.find(l=>re.test(l.s)); return l && {p, x:l.x, y:l.y, fin:l.fin}; };
    sitio.obs = sitio.obs || busca(/^OBSERVACIONES:/);
    sitio.fecha = sitio.fecha || busca(/^FECHA:/);
    sitio.lugar = sitio.lugar || busca(/^En\s?…+/);
    sitio.agente = sitio.agente || busca(/^EL AGENTE MEDIOAMBIENTAL/);
    sitio.fdo = sitio.fdo || busca(/^Fdo\.:/);
  });
  // texto de las opciones, tal como viene en este impreso
  const textos = {}; let act = null;
  for(const h of hojas) for(const l of h.lineas){
    if(l.y<45 || l.y>700) continue;
    const m = l.s.match(/^(I{1,3}):\s*(.*)/);
    if(m){ act = m[1]; textos[act] = m[2]; }
    else if(/^OBSERVACIONES|^\(/.test(l.s)) act = null;
    else if(act) textos[act] += " " + l.s;
  }
  await doc.destroy();
  const valido = sitio.daso.length && sitio.cond.length && sitio.opciones.length===3 && sitio.obs && sitio.fdo;
  return {datos:leerDatos(hojas), sitio, textos, valido:!!valido};
}

/* Escribe los datos del agente sobre el PDF original */
async function rellenar(bytes, sitio, st, firma, expediente){
  const {PDFDocument, StandardFonts, rgb, LineCapStyle} = PDFLib;
  const pdf = await PDFDocument.load(bytes);
  const senal = st.opcion==="I" && st.diferente && sitio.diferente ? hojasSenal(st.senal) : [];
  const base = pdf.getPageCount();
  if(senal.length){
    const est = await PDFDocument.load(Uint8Array.from(atob(ESTADILLO_PDF), c=>c.charCodeAt(0)));
    for(let i=0; i<senal.length; i++) pdf.addPage((await pdf.copyPages(est,[0]))[0]);
  }
  const hojas = pdf.getPages();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const tinta = rgb(13/255,27/255,140/255), avisos = [];

  const limpio = s => [...String(s||"").replace(/\t/g," ").replace(/\r/g,"").replace(/≥/g,">=").replace(/≤/g,"<=").normalize("NFC")]
    .filter(c => { if(c==="\n") return true; try{ font.encodeText(c); return true; }catch(e){ return false; } }).join("");
  const ancho = (s,t) => font.widthOfTextAtSize(s,t);
  const pon = (p,s,x,y,t) => s && hojas[p].drawText(s,{x,y,size:t,font,color:tinta});
  const centrado = (p,s,cx,y,t) => pon(p,s,cx-ancho(s,t)/2,y,t);
  const equis = (p,c) => {
    const r = Math.min(c.w,c.h)/2+.9, x = c.x+c.w/2, y = c.y+c.h/2;
    for(const d of [1,-1]) hojas[p].drawLine({start:{x:x-r,y:y-r*d}, end:{x:x+r,y:y+r*d}, thickness:1.1, color:tinta, lineCap:LineCapStyle.Round});
  };
  // reparte el texto en renglones de anchos dados; devuelve también lo que sobra
  const repartir = (s,anchos,t) => {
    const out = [], pal = s.split(/(\n)|[ ]+/).filter(Boolean); let i = 0;
    while(i<pal.length && out.length<anchos.length){
      let l = ""; const a = anchos[out.length], ini = i;
      while(i<pal.length && pal[i]!=="\n" && ancho(l+(l?" ":"")+pal[i],t)<=a) l += (l?" ":"")+pal[i++];
      if(pal[i]==="\n") i++;
      else if(i===ini && i<pal.length && ancho(pal[i],t)>Math.max(...anchos)){  // palabra más larga que el hueco
        let k = pal[i].length; while(k>1 && ancho(pal[i].slice(0,k),t)>a) k--;
        l = pal[i].slice(0,k); pal[i] = pal[i].slice(k);
      }
      out.push(l);
    }
    return {out, sobra:pal.slice(i).join(" ")};
  };

  const enCuadro = (k,fn) => sitio[k].forEach(im => {
    const c = CUADROS[k], ex = im.w/c.w, ey = im.h/c.h;
    const X = x => im.x+x*ex, Y = y => im.y+im.h-y*ey;
    fn(im.p, X, Y, y => Y(y)>38 && Y(y)<735);   // lo que cae fuera de la hoja no se escribe
  });

  for(const k in CASILLAS) if(st[k]){
    const [q,x,y,w,h] = CASILLAS[k];
    enCuadro(q,(p,X,Y,dentro) => dentro(y) && equis(p,{x:X(x), y:Y(y+h), w:X(x+w)-X(x), h:Y(y)-Y(y+h)}));
  }
  for(const k in TEXTOS){
    const s = limpio(st[k]).replace(/\n/g," ").trim(); if(!s) continue;
    const [q,rs] = TEXTOS[k];
    enCuadro(q,(p,X,Y,dentro) => {
      let t = 8, r; const an = rs.map(r=>X(r[1])-X(r[0]));
      for(;; t-=.25){ r = repartir(s,an,t); if(!r.sobra && !(rs.length===1 && ancho(s,t)>an[0]) || t<=5) break; }
      if(r.sobra && !avisos.includes(k)) avisos.push(k);
      r.out.forEach((l,i)=>dentro(rs[i][2]) && pon(p,l,X(rs[i][0]),Y(rs[i][2]),t));
    });
  }
  FILAS.forEach(([fk,y]) => COL.forEach(([a,b],i) => {
    const s = limpio(st[fk+(i+1)]).replace(/\n/g," ").trim(); if(!s) return;
    enCuadro("daso",(p,X,Y,dentro) => {
      let t = 8; const w = X(b)-X(a)-3;
      while(t>4.5 && ancho(s,t)>w) t -= .25;
      if(ancho(s,t)>w && !avisos.includes(fk+(i+1))) avisos.push(fk+(i+1));
      if(dentro(y)) centrado(p,s,X((a+b)/2),Y(y),t);
    });
  }));

  const n = {I:0,II:1,III:2}[st.opcion];
  if(n!=null) equis(sitio.opciones[n].p, sitio.opciones[n]);
  if(st.opcion==="I" && st.diferente && sitio.diferente) equis(sitio.diferente.p, sitio.diferente);

  const obs = limpio(st.observaciones).trim();
  if(obs){
    const o = sitio.obs, f = sitio.fecha || sitio.lugar || sitio.fdo, t0 = o.fin+6, der = 536;
    const tope = f.p===o.p ? f.y+(sitio.fecha?18:68) : 45;
    const zona1 = t => { const r=[{x:t0,y:o.y,w:der-t0}]; for(let y=o.y-t*1.3; y>tope; y-=t*1.3) r.push({x:58.5,y,w:der-58.5}); return r; };
    let t = 10, z, r;
    for(;; t-=.5){ z = zona1(t); r = repartir(obs, z.map(l=>l.w), t); if(!r.sobra || t<=8) break; }
    r.out.forEach((l,i)=>pon(o.p,l,z[i].x,z[i].y,t));
    if(r.sobra){                                // sigue debajo de la firma
      const p = sitio.fdo.p; let y = sitio.fdo.y-(firma?88:30); const ls = [];
      pon(p,"OBSERVACIONES (continuación):",58.5,y,t); y -= t*1.6;
      for(; y>50; y-=t*1.3) ls.push(y);
      const r2 = repartir(r.sobra, ls.map(()=>der-58.5), t);
      r2.out.forEach((l,i)=>pon(p,l,58.5,ls[i],t));
      if(r2.sobra) avisos.push("observaciones");
    }
  }

  const [anio,mes,dia] = (st.fecha||"").split("-");
  if(dia && sitio.fecha){                       // FECHA: ___/___/_____
    const f = sitio.fecha, c = 5.224, x = f.fin-13*c;
    centrado(f.p,dia,x+1.5*c,f.y+1,10); centrado(f.p,mes,x+5.5*c,f.y+1,10); centrado(f.p,anio,x+10.5*c,f.y+1,10);
  }else if(sitio.lugar){                        // modelo anterior: En … a … de … de 20…
    const f = sitio.lugar, M = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
    centrado(f.p,limpio(st.lugar).trim(),f.x+85,f.y+2,9);
    if(dia){
      centrado(f.p,String(+dia),f.x+166,f.y+2,9); centrado(f.p,M[mes-1],f.x+200,f.y+2,9);
      centrado(f.p,anio.slice(2),f.x+253,f.y+2,9);
    }
  }
  const fdo = eamMayus(limpio(st.fdo)).replace(/\n/g," ").trim();
  if(fdo){
    const f = sitio.fdo; let t = 10; while(t>6 && ancho(fdo,t)>225) t -= .5;
    pon(f.p,fdo,f.x+32,f.y+2,t);
  }
  const img = firma ? await pdf.embedPng(firma) : null;
  senal.forEach((h,i) => {
    const p = base+i;
    const celda = (s,[a,b],y,t) => {            // hasta tres renglones centrados en la celda
      s = limpio(s).replace(/\n/g," ").trim(); if(!s) return;
      let r; const w = b-a-4;
      for(;; t-=.25){ r = repartir(s,Array(Math.max(1,Math.floor(21/(t*1.1)))).fill(w),t); if((!r.sobra && s.split(" ").every(q=>ancho(q,t)<=w)) || t<=4.5) break; }
      if(r.sobra && !avisos.includes("senal")) avisos.push("senal");
      r.out.forEach((l,j)=>centrado(p,l,(a+b)/2,y+12.2-t*.36+((r.out.length-1)/2-j)*t*1.1,t));
    };
    pon(p,limpio(expediente).replace(/^37(?=\D)/,""),243,604.2,10);
    h.forEach((f,j) => {
      const y = EST.y0-j*EST.paso;
      celda(f.esp,EST.esp,y,9); celda(f.clase,EST.clase,y,7);
      if(f.nCorta){ celda("X",EST.corta,y,10); celda(String(f.nCorta),EST.nCorta,y,9); }
      if(f.nPoda){ celda("X",EST.poda,y,10); celda(String(f.nPoda),EST.nPoda,y,9); }
    });
    if(img){ const e = Math.min(140/img.width,66/img.height), w = img.width*e; hojas[p].drawImage(img,{x:339-w/2, y:158-img.height*e, width:w, height:img.height*e}); }
    if(fdo){ let t = 11; while(t>6 && ancho(fdo,t)>250) t -= .5; centrado(p,fdo,339,166,t); }
  });
  if(img){                                      // la firma va siempre debajo del Fdo.
    const f = sitio.fdo, e = Math.min(130/img.width,60/img.height), w = img.width*e, h = img.height*e;
    hojas[f.p].drawImage(img,{x:f.x+85-w/2, y:f.y-8-h, width:w, height:h});
  }
  return {bytes:await pdf.save(), avisos};
}

return {leer, rellenar, hojasSenal, eamMayus};
})();
