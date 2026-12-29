try { if(navigator.audioSession) navigator.audioSession.type='playback'; } catch {}
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches)
    document.querySelector('#installTip').hidden=true;
const statusText=document.querySelector('#offlineStatus');
const failed=()=>statusText.textContent='Не удалось сохранить приложение офлайн. Проверьте сеть и обновите страницу.';
if('serviceWorker' in navigator && isSecureContext){
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(async reg=>{
        const worker=reg.installing;
        if(worker) worker.addEventListener('statechange',()=>{if(worker.state==='redundant')failed();});
        const ready=await navigator.serviceWorker.ready;
        if(ready.scope===reg.scope)statusText.textContent='Плеер готов к работе офлайн. Для радио нужен интернет.';
    }).catch(failed);
}else failed();
