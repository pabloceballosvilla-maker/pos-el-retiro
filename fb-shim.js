/* Conecta el POS con Firebase (base de datos en la nube) cuando corre como app aparte. */
(()=>{
  let dbP=null,deferred=null;
  const byId=id=>document.getElementById(id);
  const listo=f=>document.readyState==='loading'?addEventListener('DOMContentLoaded',f):f();

  /* ---- instalar en la tablet ---- */
  async function instalar(){if(!deferred)return;deferred.prompt();try{await deferred.userChoice}catch{}deferred=null;byId('bInstHdr')?.classList.add('hide');byId('instalar')?.classList.add('hide')}
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;listo(()=>{
    for(const id of ['bInstHdr','instalar'])byId(id)?.classList.remove('hide');
    for(const id of ['bInstHdr','bInstalar']){const b=byId(id);if(b)b.onclick=instalar}
    const b=byId('bInstalar');if(b)b.textContent='Instalar en esta tablet'})});
  addEventListener('appinstalled',()=>{byId('bInstHdr')?.classList.add('hide');byId('instalar')?.classList.add('hide')});
  if('serviceWorker' in navigator){
    const habia=!!navigator.serviceWorker.controller;let recargado=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(habia&&!recargado){recargado=true;location.reload()}});
    addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{r.update().catch(()=>{});
      setInterval(()=>r.update().catch(()=>{}),30*60*1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})}).catch(()=>{}))}
  /* pide a Android que no borre los datos guardados de la app */
  addEventListener('load',()=>{try{navigator.storage?.persist?.()}catch{}});

  /* ---- acceso del equipo (una sola vez por tablet) ---- */
  function entrar(){return new Promise(res=>{const auth=firebase.auth();let ov=null,primera=true;
    const un=auth.onAuthStateChanged(u=>{if(u){un();ov?.remove();res(u);return}if(primera){primera=false;listo(form)}});
    function form(){ov=document.createElement('div');ov.id='fbLogin';
      ov.innerHTML='<style>#fbLogin{position:fixed;inset:0;z-index:60;background:#231f20;color:#f5efe4;display:grid;place-items:center;padding:16px;font-family:Inter,system-ui,sans-serif}#fbLogin form{width:min(420px,100%);display:grid;gap:12px}#fbLogin h2{font:400 34px Anton,Impact,sans-serif;margin:0;color:#c8982f}#fbLogin p{margin:0;color:#cfc4b4;line-height:1.4}#fbLogin input{font:inherit;font-size:17px;min-height:50px;padding:0 14px;border-radius:12px;border:1px solid #4a413a;background:#2f2a26;color:#f5efe4}#fbLogin button{font:inherit;font-weight:700;font-size:17px;min-height:52px;border-radius:12px;border:0;background:#c8982f;color:#231f20}#fbErr{color:#ff9b85;min-height:1.3em}</style>'+
        '<form><h2>Conectar esta tablet</h2><p>Escribe el correo y la clave del POS. Se pide una sola vez en cada equipo; después entra cada persona con su PIN.</p>'+
        '<input type="email" id="fbE" placeholder="Correo del POS" autocomplete="username" required><input type="password" id="fbP" placeholder="Clave" autocomplete="current-password" required><div id="fbErr"></div><button>Conectar</button></form>';
      document.body.appendChild(ov);
      ov.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=ov.querySelector('button');b.disabled=true;b.textContent='Conectando…';byId('fbErr').textContent='';
        try{await auth.signInWithEmailAndPassword(byId('fbE').value.trim(),byId('fbP').value)}
        catch(err){const c=err.code||'';byId('fbErr').textContent=c.includes('network')?'Sin internet. Conecta la tablet al Wi-Fi para el primer ingreso.':'Correo o clave incorrectos.';b.disabled=false;b.textContent='Conectar'}}}})}

  /* ---- importar productos y ajustes desde un archivo (solo administrador, una vez) ---- */
  window.POS_IMPORTAR=async file=>{const db=await dbP;if(!db)return 'Primero conecta la base de datos.';
    let s;try{s=JSON.parse(await file.text())}catch{return 'Ese archivo no es el de productos.'}
    const P=s.productos||{},ids=Object.keys(P);if(!ids.length)return 'El archivo no trae productos.';
    for(let i=0;i<ids.length;i+=400){const b=db.batch();for(const id of ids.slice(i,i+400))b.set(db.collection('productos').doc(id),P[id]);await b.commit()}
    if(s.config){const g=await db.doc('config/general').get();if(!g.exists)await db.doc('config/general').set(s.config)}
    return 'Listo: se cargaron '+ids.length+' productos.'};

  function conectar(){
    const c=window.FIREBASE_CONFIG;if(!c||!c.apiKey||!window.firebase)return Promise.resolve(null);
    return (async()=>{firebase.initializeApp(c);const db=firebase.firestore();
      try{await db.enablePersistence({synchronizeTabs:true})}catch{}
      await entrar();return db})()}

  window.claude={use:async n=>{
    if(n==='db')return dbP||(dbP=conectar());
    if(n==='desktop')return{window:{print:async()=>window.print()},install:{state:async()=>deferred?'available':'unavailable',request:instalar}};
    if(n==='downloads')return{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}};
    return null}};
  window.POS_SALIR_TABLET=()=>firebase.auth().signOut().then(()=>location.reload());
})();
