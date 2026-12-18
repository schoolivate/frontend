const state={
    busyId:null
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
    ils.querySelector(".screen-error").innerHTML = "";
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
    const lang = document.documentElement.lang;
    const t = messages[lang] || messages.en;
    const detail = error.message || error.error?.stack || error.error?.message || error.event?.message;
    ils.querySelector(".screen-error").innerHTML = [
        `${t.title} — ${t.action}`,
        escapeHTML(detail) || t.fallback
    ].join("\n<hr>");
}
function isProtectedHeadNode(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return false;
    const tag = node.tagName.toLowerCase();
    if (tag === "script" || tag === "style") {
        return true;
    }
    if (tag === "link") {
        const relTokens = (node.getAttribute("rel") || "")
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);
        const protectedRels = new Set([
            "icon",
            "shortcut",
            "apple-touch-icon",
            "mask-icon",
            "stylesheet",
            "preload",
            "modulepreload",
            "prefetch",
            "preconnect",
            "dns-prefetch"
        ]);
        if (relTokens.some(rel => protectedRels.has(rel))) {
            return true;
        }
    }
    return false;
}
function getNodeKey(node, index) {
    if (node.nodeType === Node.TEXT_NODE) {
        return `#text:${index}`;
    }
    if (node.nodeType === Node.COMMENT_NODE) {
        return `#comment:${index}`;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
        return `#other:${index}`;
    }
    const tag = node.tagName.toLowerCase();
    if (node.id) {
        return `${tag}#${node.id}`;
    }
    if (node.hasAttribute("data-key")) {
        return `${tag}[data-key="${node.getAttribute("data-key")}"]`;
    }
    if (tag === "title") {
        return "title";
    }
    if (tag === "meta") {
        const name = node.getAttribute("name");
        const property = node.getAttribute("property");
        const httpEquiv = node.getAttribute("http-equiv");
        if (name) return `meta[name="${name}"]`;
        if (property) return `meta[property="${property}"]`;
        if (httpEquiv) return `meta[http-equiv="${httpEquiv}"]`;
        if (node.hasAttribute("charset")) return "meta[charset]";
    }
    if (tag === "link") {
        const rel = node.getAttribute("rel") || "";
        const hreflang = node.getAttribute("hreflang") || "";
        const media = node.getAttribute("media") || "";
        return `link[rel="${rel}"][hreflang="${hreflang}"][media="${media}"]`;
    }
    return `${tag}:${index}`;
}
function syncAttributes(targetEl, nextEl) {
    const nextAttrs = new Set();
    for (const { name, value } of nextEl.attributes) {
        nextAttrs.add(name);
        if (targetEl.getAttribute(name) !== value) {
            targetEl.setAttribute(name, value);
        }
    }
    for (const attr of Array.from(targetEl.attributes)) {
        if (!nextAttrs.has(attr.name)) {
            targetEl.removeAttribute(attr.name);
        }
    }
}
function diffElement(currentEl, nextEl) {
    if (!currentEl || !nextEl) return;
    if (currentEl.tagName !== nextEl.tagName) {
        const replacement = document.adoptNode(nextEl.cloneNode(true));
        currentEl.replaceWith(replacement);
        return;
    }
    syncAttributes(currentEl, nextEl);
    const existingByKey = new Map();
    Array.from(currentEl.childNodes).forEach((child, idx) => {
        const key = getNodeKey(child, idx);
        if (!existingByKey.has(key)) {
            existingByKey.set(key, []);
        }
        existingByKey.get(key).push(child);
    });
    const nextChildren = Array.from(nextEl.childNodes);
    const usedNodes = new Set();
    let cursor = currentEl.firstChild;
    nextChildren.forEach((nextChild, idx) => {
        const key = getNodeKey(nextChild, idx);
        const candidates = existingByKey.get(key) || [];
        let matched = candidates.find(candidate => !usedNodes.has(candidate));
        if (!matched) {
            matched = document.adoptNode(nextChild.cloneNode(true));
            usedNodes.add(matched);
            currentEl.insertBefore(matched, cursor);
            return;
        }
        usedNodes.add(matched);
        if (matched !== cursor) {
            currentEl.insertBefore(matched, cursor);
        }
        if (
            matched.nodeType === Node.TEXT_NODE ||
            matched.nodeType === Node.COMMENT_NODE
        ) {
            if (matched.nodeValue !== nextChild.nodeValue) {
                matched.nodeValue = nextChild.nodeValue;
            }
        } else if (matched.nodeType === Node.ELEMENT_NODE) {
            if (matched.tagName === nextChild.tagName) {
                diffElement(matched, nextChild);
            } else {
                const replacement = document.adoptNode(nextChild.cloneNode(true));
                matched.replaceWith(replacement);
                matched = replacement;
            }
        }
        cursor = matched.nextSibling;
    });
    for (const child of Array.from(currentEl.childNodes)) {
        if (!usedNodes.has(child)) {
            child.remove();
        }
    }
}
function diffHead(currentHead, nextHead) {
    if (!currentHead || !nextHead) return;
    const isProtected = isProtectedHeadNode;
    const currentMutableByKey = new Map();
    Array.from(currentHead.childNodes).forEach((child, idx) => {
        if (isProtected(child)) return;
        const key = getNodeKey(child, idx);
        currentMutableByKey.set(key, child);
    });
    const nextMutableKeys = new Set();
    Array.from(nextHead.childNodes).forEach((nextChild, idx) => {
        if (isProtected(nextChild)) return;
        const key = getNodeKey(nextChild, idx);
        nextMutableKeys.add(key);
        const existing = currentMutableByKey.get(key);
        if (!existing) {
            currentHead.appendChild(document.adoptNode(nextChild.cloneNode(true)));
            return;
        }
        if (
            existing.nodeType === Node.TEXT_NODE ||
            existing.nodeType === Node.COMMENT_NODE
        ) {
            if (existing.nodeValue !== nextChild.nodeValue) {
                existing.nodeValue = nextChild.nodeValue;
            }
            return;
        }
        if (existing.nodeType === Node.ELEMENT_NODE && nextChild.nodeType === Node.ELEMENT_NODE) {
            if (existing.tagName === nextChild.tagName) {
                syncAttributes(existing, nextChild);
                if (existing.tagName.toLowerCase() === "title") {
                    if (existing.textContent !== nextChild.textContent) {
                        existing.textContent = nextChild.textContent;
                    }
                }
            } else {
                existing.replaceWith(document.adoptNode(nextChild.cloneNode(true)));

            }
        }
    });
    Array.from(currentHead.childNodes).forEach((child, idx) => {
        if (isProtected(child)) return;
        const key = getNodeKey(child, idx);
        if (!nextMutableKeys.has(key)) {
            child.remove();
        }
    });
}
export default function initNavigation(hub){
    history.replaceState({}, "", location.href);
    const emitter=hub.register("navigator","emitter",["i18n_handler"]);
    const listener=hub.register("navigator","listener",["i18n_handler"],async event=>{
        if (event.src=="i18n_handler") {
            const payload=event.payload;
            if (payload.type=="language_switch") {
                const currentId=state.busyId=Math.random();
                startIntermediateLoadingScreen();
                try{
                    history.pushState({}, "", payload.data.url);
                    const response=await fetch(payload.data.url);
                    if (!response.ok) throw new Error(`Failed to navigate to ${payload.data.url.pathname}: Status Code ${response.status}`);
                    const text=await response.text();
                    const parser = new DOMParser();
                    const parsedDoc = parser.parseFromString(text, "text/html");
                    const incomingHeader = parsedDoc.getElementById("header");
                    const adoptedHeader = document.adoptNode(incomingHeader);
                    if (currentId!==state.busyId) return;
                    diffElement(document.getElementById("header"),adoptedHeader);
                    const incomingFooter = parsedDoc.getElementById("footer");
                    const adoptedFooter = document.adoptNode(incomingFooter);
                    diffElement(document.getElementById("footer"),adoptedFooter);
                    const incomingHead = parsedDoc.querySelector("head");
                    const adoptedHead = document.adoptNode(incomingHead);
                    diffHead(document.querySelector("head"),adoptedHead);
                    stopIntermediateLoadingScreen();
                    state.busyId=null;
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
        if (state.busyId) return;
        const currentId=state.busyId=Math.random();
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
            if (currentId!==state.busyId) return;
            history.pushState({}, "", url);
            diffElement(document.getElementById("main"),adoptedMain);
            const incomingHeader = parsedDoc.getElementById("header");
            const adoptedHeader = document.adoptNode(incomingHeader);
            diffElement(document.getElementById("header"),adoptedHeader);
            const incomingFooter = parsedDoc.getElementById("footer");
            const adoptedFooter = document.adoptNode(incomingFooter);
            diffElement(document.getElementById("footer"),adoptedFooter);
            const incomingHead = parsedDoc.querySelector("head");
            const adoptedHead = document.adoptNode(incomingHead);
            diffHead(document.querySelector("head"),adoptedHead);
            await hub.emit(emitter,{
                type:"navigation",
                data:{
                    url
                }
            });
            if (currentId!==state.busyId) return;
            activateScripts(document.getElementById("main"));
            stopIntermediateLoadingScreen();
            state.busyId=null;
        }catch(error){
            showError(error);
        }
    });
    window.addEventListener("popstate", async event => {
        const state = event.state;
        const currentId=state.busyId=Math.random();
        startIntermediateLoadingScreen();
        const url=window.location;
        try{
            const response=await fetch(url);
            if (!response.ok) throw new Error(`Failed to navigate to ${url.pathname}: Status Code ${response.status}`);
            const text=await response.text();
            const parser = new DOMParser();
            const parsedDoc = parser.parseFromString(text, "text/html");
            const incomingMain = parsedDoc.getElementById("main");
            const adoptedMain = document.adoptNode(incomingMain);
            if (currentId!==state.busyId) return;
            diffElement(document.getElementById("main"),adoptedMain);
            const incomingHeader = parsedDoc.getElementById("header");
            const adoptedHeader = document.adoptNode(incomingHeader);
            diffElement(document.getElementById("header"),adoptedHeader);
            const incomingFooter = parsedDoc.getElementById("footer");
            const adoptedFooter = document.adoptNode(incomingFooter);
            diffElement(document.getElementById("footer"),adoptedFooter);
            const incomingHead = parsedDoc.querySelector("head");
            const adoptedHead = document.adoptNode(incomingHead);
            diffHead(document.querySelector("head"),adoptedHead);
            await hub.emit(emitter,{
                type:"navigation",
                data:{
                    url
                }
            });
            if (currentId!==state.busyId) return;
            activateScripts(document.getElementById("main"));
            stopIntermediateLoadingScreen();
            state.busyId=null;
        }catch(error){
            showError(error);
        }
    });
}