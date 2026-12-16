const state={
    isBusy:false
}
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
const ils=document.getElementById("page-intermediate-loading-screen");
function startIntermediateLoadingScreen(){
    ils.style.display="block";
    document.getElementById("root").inert=true;
}
function stopIntermediateLoadingScreen(){
    ils.style.display="none";
    document.getElementById("root").inert=false;
}
function activateScripts(container) {
    const scripts = container.querySelectorAll("script");
    for (const oldScript of scripts) {
        const freshScript = document.createElement("script");
        for (const { name, value } of oldScript.attributes) {
            freshScript.setAttribute(name, value);
        }
        if (!oldScript.src) {
            freshScript.textContent = oldScript.textContent;
        }
        oldScript.replaceWith(freshScript);
    }
}
function showError(error){
    const escapeHTML = str =>
        String(str ?? "").replace(/[&<>"']/g, (ch) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        }[ch]));
    const messages = {
        ar: {
            title: "خطأ في التحميل",
            fallback: "خطأ في تحميل الموارد.",
            action: "يُرجى إعادة تحميل الصفحة.",
        },
        ja: {
            title: "読み込みエラー",
            fallback: "アセットの読み込みエラー。",
            action: "ページを再読み込みしてください。",
        },
        en: {
            title: "Error Loading",
            fallback: "Error loading assets.",
            action: "Please reload the page.",
        }
    };
    const lang = (navigator.language || "en").slice(0, 2).toLowerCase();
    const t = messages[lang] || messages.en;
    const detail = error.message || error.error?.stack || error.error?.message || error.event?.message;
    ils.querySelector(".screen-error").innerHTML = [
        `${t.title} — ${t.action}`,
        escapeHTML(detail) || t.fallback
    ].join("\n<hr>");
}
export default function initNavigation(hub){
    const emitter=hub.register("navigator","emitter",["i18n_handler"]);
    const listener=hub.register("navigator","listener",["i18n_handler"],async event=>{
        if (event.src=="i18n_handler") {
            const payload=event.payload;
            if (payload.type=="language_switch") {
                if (state.isBusy) return;
                state.isBusy=true;
                startIntermediateLoadingScreen();
                try{
                    const response=await fetch(payload.data.url);
                    if (!response.ok) throw new Error(`Failed to navigate to ${payload.data.url.pathname}: Status Code ${response.status}`);
                    const text=await response.text();
                    const parser = new DOMParser();
                    const parsedDoc = parser.parseFromString(text, "text/html");
                    const incomingHeader = parsedDoc.getElementById("header");
                    const adoptedHeader = document.adoptNode(incomingHeader);
                    document.getElementById("header").replaceWith(adoptedHeader);
                    const incomingHead = parsedDoc.querySelector("head");
                    const adoptedHead = document.adoptNode(incomingHead);
                    document.querySelector("head").replaceWith(adoptedHead);
                    stopIntermediateLoadingScreen();
                    state.isBusy=false;
                }catch(error){
                    showError(error);
                }   
            } 
        } 
    });
    document.addEventListener("click",async event=>{
        if(
            event.button !== 0||
            event.metaKey||
            event.shiftKey||
            event.altKey||
            !event.target
        ) return;
        const closestA=event.target.closest("a");
        if(!closestA) return;
        const url=getURL(closestA);
        if(!url) return;
        if (state.isBusy) return;
        state.isBusy=true;
        event.preventDefault();
        startIntermediateLoadingScreen();
        try{
            const response=await fetch(url);
            if (!response.ok) throw new Error(`Failed to navigate to ${url.pathname}: Status Code ${response.status}`);
            const text=await response.text();
            const parser = new DOMParser();
            const parsedDoc = parser.parseFromString(text, "text/html");
            const incomingMain = parsedDoc.getElementById("main");
            const adoptedMain = document.adoptNode(incomingMain);
            document.getElementById("main").replaceWith(adoptedMain);
            await hub.emit(emitter,{
                type:"navigation",
                data:{
                    url
                }
            });
            activateScripts(document.getElementById("main"));
            stopIntermediateLoadingScreen();
            state.isBusy=false;
        }catch(error){
            showError(error);
        }   
    })
}