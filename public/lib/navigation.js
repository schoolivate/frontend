function getURL(anchor) {
    const base = window.location.origin;
    if (!(anchor instanceof HTMLAnchorElement)) return null;
    if (anchor.hasAttribute("download")) return null;
    const target = anchor.getAttribute("target")?.trim();
    if (target && target.toLowerCase() !== "_self") return null;
    const rawHref = anchor.getAttribute("href")?.trim();
    if (!rawHref || rawHref.startsWith("#")) return null;
    let parsed;
    try {
        parsed = new URL(anchor.href, base);
    } catch {
        return null;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
    }
    const expectedOrigin = new URL(base).origin;
    if (parsed.origin !== expectedOrigin) {
        return null;
    }
    return parsed;
}
function startIntermediateLoadingScreen(){

}
function stopIntermediateLoadingScreen(){
    
}
export default function initNavigation(hub){
    const emitter=hub.register("navigator","emitter",["i18n_handler"]);
    const listener=hub.register("navigator","listener",["i18n_handler"],event=>{});
    document.addEventListener("click",event=>{
        if(
            event.button !== 0||
            event.metaKey||
            event.shiftKey||
            event.altKey||
            !event.target
        ) return;
        const closestA=event.target.closest("a");
        if(!closest) return;
        const url=getURL(closestA);
        if(!url) return;
        startIntermediateLoadingScreen();
        try{

        }catch(error){

        }
    })
}